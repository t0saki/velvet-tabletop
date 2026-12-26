import {
  LASTCARD_COLORS,
  lastcardFace,
  lastcardFits,
  lastcardIsWild,
  lastcardMayJumpIn,
  lastcardPoints,
  type LastcardCard,
  type LastcardColor,
  type LastcardPrivateState,
  type LastcardPublicState,
} from '../../shared/types/lastcard.js';
import { randomInt } from '../lib/random.js';

/** What one seat may know: the public table and its own cards. */
export interface LastcardKnowledge {
  seatId: string;
  table: LastcardPublicState;
  hand: readonly LastcardCard[];
  drawn: LastcardPrivateState['drawn'];
}

interface PlayMove {
  type: 'play';
  card: LastcardCard;
  color?: LastcardColor;
  swapWith?: string;
  call?: boolean;
}
export type LastcardMove = PlayMove | { type: 'draw' | 'keep' | 'call' | 'catch' };

interface Character {
  /** Likes to make the others draw and miss turns. */
  spite: number;
  /** Holds on to wild cards. */
  thrift: number;
  /** How often it forgets to call its last card. */
  forgets: number;
}

const CHARACTERS: readonly Character[] = [
  { spite: 1, thrift: 1.6, forgets: 0.2 },
  { spite: 1.7, thrift: 1.1, forgets: 0.28 },
  { spite: 0.5, thrift: 2.2, forgets: 0.12 },
  { spite: 1.2, thrift: 1.8, forgets: 0.24 },
];

/** A number in [0, 1) that stays the same however often the clock asks. */
function roll(...what: Array<string | number>): number {
  let hash = 2166136261;
  for (const ch of what.join('/')) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

const characterOf = (seatId: string) => CHARACTERS[Math.floor(roll(seatId) * CHARACTERS.length)];

/** Chance that at least one AI player at a table without people notices a forgotten call. */
const TABLE_ALERTNESS = 0.7;
const CATCH_MS = { from: 1_700, spread: 1_600 };
const LATE_CALL_MS = { from: 600, spread: 1_000 };
const JUMP_MS = { from: 900, spread: 900 };
const JUMP_CHANCE = 0.7;
const THINK_MS = { from: 1_500, spread: 1_100 };
/** The others need time to notice a forgotten call before this player moves on. */
const THINK_WHILE_EXPOSED_MS = 3_600;
const THINK_WHILE_JUMPS_MS = 2_300;

const within = ({ from, spread }: { from: number; spread: number }, share: number) => from + spread * share;

/**
 * What an AI player does without thinking: calling, catching, throwing in the same card. `wait`
 * while there is nothing to do yet, null when it is time for the move itself. The delays depend
 * on the seat and the turn only and say nothing about the cards.
 */
export function lastcardReflex(know: LastcardKnowledge, elapsedMs: number): LastcardMove | 'wait' | null {
  const { seatId, table, hand } = know;
  const { turn, exposedId } = table;
  const luck = (what: string) => roll(seatId, turn, what);

  if (exposedId === seatId) {
    const remembers = luck('late') > 0.5;
    if (remembers && elapsedMs >= within(LATE_CALL_MS, luck('call'))) return { type: 'call' };
    // It cannot go out without calling, so on its own turn it has to remember in the end
    if (table.currentPlayerId === seatId && elapsedMs >= THINK_WHILE_EXPOSED_MS) return { type: 'call' };
    return 'wait';
  }
  if (exposedId) {
    const alertness = 1 - (1 - TABLE_ALERTNESS) ** (1 / Math.max(1, table.seatOrder.length - 1));
    if (luck('notice') < alertness && elapsedMs >= within(CATCH_MS, luck('catch'))) return { type: 'catch' };
  }
  if (table.currentPlayerId !== seatId) {
    const same = table.options.jumpIn && !table.deciding && hand.find((c) => lastcardMayJumpIn(c, table.top));
    if (same === undefined || same === false || luck('jump') > JUMP_CHANCE) return 'wait';
    if (elapsedMs < within(JUMP_MS, luck('speed'))) return 'wait';
    return withCall(know, { type: 'play', card: same, swapWith: bestSwap(know, hand.length - 1) });
  }
  const pause = Math.max(
    within(THINK_MS, luck('think')),
    exposedId ? THINK_WHILE_EXPOSED_MS : 0,
    table.options.jumpIn && !table.deciding ? THINK_WHILE_JUMPS_MS : 0,
  );
  return elapsedMs >= pause ? null : 'wait';
}

/** How close somebody is to going out, from 0 to 3. */
const danger = (cards: number) => (cards <= 1 ? 3 : cards === 2 ? 1.6 : cards === 3 ? 0.7 : 0);

function neighbour({ seatOrder, direction }: LastcardPublicState, seatId: string, step: 1 | -1): string {
  const n = seatOrder.length;
  return seatOrder[(seatOrder.indexOf(seatId) + step * direction + n) % n];
}

/** The colours a player drew or passed on and has not been seen to hold since. */
function missingColors({ events }: LastcardPublicState, playerId: string): Set<LastcardColor> {
  const missing = new Set<LastcardColor>();
  for (const e of events) {
    const couldNot = (e.type === 'draw' && !e.forced) || e.type === 'pass';
    if (couldNot && e.playerId === playerId) missing.add(e.color);
    if (e.type === 'play' && e.playerId === playerId) missing.delete(e.color);
  }
  return missing;
}

function bestSwap({ seatId, table }: LastcardKnowledge, cardsLeft: number): string | undefined {
  if (!table.options.swaps || cardsLeft === 0) return undefined;
  const others = table.seatOrder.filter((id) => id !== seatId);
  return others.reduce((best, id) => (table.counts[id] < table.counts[best] ? id : best));
}

function worth(know: LastcardKnowledge, me: Character, card: LastcardCard, color: LastcardColor): number {
  const { seatId, table } = know;
  const { counts, options } = table;
  const rest = know.hand.filter((c) => c !== card);
  const { rank, color: ownColor } = lastcardFace(card);
  const [next, previous] = [neighbour(table, seatId, 1), neighbour(table, seatId, -1)];
  const alarm = Math.max(...table.seatOrder.filter((id) => id !== seatId).map((id) => danger(counts[id])));

  let value = (lastcardPoints(card) / 50) * alarm;
  value += 0.5 * rest.filter((c) => lastcardFace(c).color === color).length;
  value += 0.25 * rest.filter((c) => !lastcardIsWild(c) && lastcardFace(c).rank === rank).length;
  // A wild card always fits, so it is worth most as the very last one
  if (ownColor === null) value -= me.thrift * (rest.length <= 2 ? 3 : 2.5 - alarm * 0.6);

  const harm = me.spite * (0.4 + danger(counts[next]) * 1.5);
  if (rank === 'plus4') value += harm * 1.3;
  else if (rank === 'plus2') value += harm;
  else if (rank === 'skip') value += harm * 0.8;
  else if (rank === 'reverse') value += me.spite * (danger(counts[next]) - danger(counts[previous]));
  else if (missingColors(table, next).has(color)) value += 0.6 + danger(counts[next]);

  if (options.swaps && rest.length > 0) {
    if (rank === 7) value += (rest.length - counts[bestSwap(know, rest.length)!]) * 0.9;
    if (rank === 0) value += (rest.length - counts[previous]) * 0.9;
  }
  return value + randomInt(1_000) / 1_500;
}

function withCall({ seatId, table, hand }: LastcardKnowledge, move: PlayMove): PlayMove {
  const calls = hand.length === 2 && roll(seatId, table.turn, 'forget') >= characterOf(seatId).forgets;
  return calls ? { ...move, call: true } : move;
}

/** The move an AI player makes on its turn. */
export function chooseLastcardMove(know: LastcardKnowledge): LastcardMove {
  const { table, hand, drawn } = know;
  const me = characterOf(know.seatId);
  const candidates = drawn === null ? hand : [drawn];
  const options = candidates
    .filter((card) => lastcardFits(card, table))
    .flatMap((card) => {
      const { color } = lastcardFace(card);
      return (color ? [color] : LASTCARD_COLORS).map((c) => ({ card, color: c, value: worth(know, me, card, c) }));
    });
  if (options.length === 0) return { type: drawn === null ? 'draw' : 'keep' };
  const best = options.reduce((a, b) => (b.value > a.value ? b : a));
  const swapWith = lastcardFace(best.card).rank === 7 ? bestSwap(know, hand.length - 1) : undefined;
  return withCall(know, { type: 'play', card: best.card, color: best.color, swapWith });
}
