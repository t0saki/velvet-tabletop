import { SILENCE_HIGHEST_CARD, topOf, type SilencePublicState } from '../../shared/types/silence.js';

/** What the waiting is measured from: the number on the pile and since when it lies there. */
export interface SilenceWait {
  top: number;
  since: number;
  /** Different for every wait, so that each one is felt anew. */
  beat: number;
}

/** What one seat may know: the public table, its own cards, and how fast people have been playing. */
export interface SilenceKnowledge {
  seatId: string;
  hand: readonly number[];
  table: Pick<SilencePublicState, 'handCounts' | 'pile' | 'candles' | 'stars' | 'level' | 'levels' | 'mayAskForStar'>;
  wait: SilenceWait;
  /** The wait that the last card ended. */
  waitBefore: SilenceWait | null;
  /** The highest card each player has shown in this level. What they still hold is higher. */
  shown: Readonly<Record<string, number>>;
  /** Every card that is out of play in this level. */
  gone: readonly number[];
  /** People have already turned the star down in this level. */
  starRefused: boolean;
  /** Milliseconds per number, learned from the people at the table. */
  pace: number;
  /** Makes one match feel different from the next. */
  mood: number;
}

/** The pace of a table that nobody has set a pace for yet. */
export const RESTING_PACE_MS = 600;
/** To see that a new number lies there. */
export const NOTICE_MS = 450;
/** When nobody can hold anything lower there is nothing to wait for. */
const SURE_MS = 250;
/** How far a feeling for time is off, as a share of the wait. */
const WOBBLE = 0.19;
/** Everybody counts a little faster or slower than the rest. */
const TEMPER = 0.07;
/** A finger that is this close to the card does not stop any more. */
const COMMITTED_MS = 150;

const STAR_AFTER_MS = 1_200;

/** The same input gives the same number from 0 to 1. */
function chance(...parts: Array<string | number>): number {
  let hash = 0x811c9dc5;
  for (const ch of parts.join('|')) hash = Math.imul(hash ^ ch.charCodeAt(0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39);
  return ((hash ^ (hash >>> 15)) >>> 0) / 0x1_0000_0000;
}

/** Around 0, rarely beyond 2. */
function wobble(...parts: Array<string | number>): number {
  const radius = Math.sqrt(-2 * Math.log(1 - chance(...parts, 'r')));
  return Math.max(-2.5, Math.min(2.5, radius * Math.cos(2 * Math.PI * chance(...parts, 'a'))));
}

/** Whether this seat can tell that nobody else holds a card between the pile and its own lowest one. */
export function isSurelyNext({ seatId, hand, table, wait, shown, gone }: SilenceKnowledge): boolean {
  const out = new Set(gone);
  return Object.entries(table.handCounts).every(([id, cards]) => {
    if (id === seatId || cards === 0) return true;
    for (let n = Math.max(wait.top, shown[id] ?? 0) + 1; n < hand[0]; n++) if (!out.has(n)) return false;
    return true;
  });
}

/** When this seat, going by nothing but its feeling for time, would tap its lowest card. */
function tapTime({ seatId, hand, pace, mood }: SilenceKnowledge, wait: SilenceWait): number {
  const temper = 1 + TEMPER * wobble(mood, seatId);
  const feeling = 1 + WOBBLE * wobble(mood, seatId, wait.beat);
  return wait.since + NOTICE_MS + pace * (hand[0] - wait.top) * temper * feeling;
}

/** Whether an AI player taps its lowest card now. It knows nothing about the cards of the others. */
export function feelsRight(know: SilenceKnowledge, now: number): boolean {
  const { hand, table, wait, waitBefore } = know;
  const mine = hand[0];
  if (mine === undefined) return false;
  if (mine > topOf(table.pile)) {
    return now >= (isSurelyNext(know) ? wait.since + NOTICE_MS + SURE_MS : tapTime(know, wait));
  }
  // Somebody was quicker by a blink, and this finger was already on its way.
  return waitBefore !== null && tapTime(know, waitBefore) <= wait.since + COMMITTED_MS;
}

/** AI players leave the star to the people, except when the next mistake would be the last. */
export function wantsStar({ table, wait, starRefused }: SilenceKnowledge, now: number): boolean {
  if (table.stars === 0 || !table.mayAskForStar || starRefused || table.candles > 1) return false;
  const counts = Object.values(table.handCounts).filter((cards) => cards > 0);
  const cards = counts.reduce((sum, n) => sum + n, 0);
  const crowding = cards / Math.max(1, SILENCE_HIGHEST_CARD - wait.top);
  return counts.length > 1 && crowding > 0.15 && now >= wait.since + STAR_AFTER_MS;
}
