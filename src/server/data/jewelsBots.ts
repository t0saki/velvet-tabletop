import {
  JEWELS_CARDS,
  JEWELS_COLORS,
  JEWELS_GUESTS,
  JEWELS_GUEST_POINTS,
  JEWELS_LEVELS,
  JEWELS_MAX_RESERVED,
  JEWELS_MAX_TOKENS,
  JEWELS_PAIR_FROM,
  JEWELS_TOKENS,
  canTakeGems,
  countTokens,
  guestIsPleased,
  quoteFor,
  surplusTokens,
  type JewelsAction,
  type JewelsCard,
  type JewelsColor,
  type JewelsGems,
  type JewelsGuestId,
  type JewelsPlayerPublic,
  type JewelsPublicState,
  type JewelsPurse,
  type JewelsToken,
} from '../../shared/types/jewels.js';
import { randomInt } from '../lib/random.js';

/** What one seat may know: the public table and the cards it has reserved itself. */
export interface JewelsKnowledge {
  seatId: string;
  table: JewelsPublicState;
  reserved: readonly number[];
}

type WithoutTurn<T> = T extends { turn: number } ? Omit<T, 'turn'> : never;
export type JewelsTurnMove = Exclude<WithoutTurn<JewelsAction>, { type: 'welcome' }>;

export interface JewelsCharacter {
  /** What a point is worth, compared with everything else. */
  points: number;
  /** What a lasting discount is worth early in the match. */
  engine: number;
  guests: number;
  /** How much a card loses for every turn it is still away. */
  patience: number;
  /** How gladly it takes away what a rival is about to buy. */
  deny: number;
}

/** One builds first, one hurries for points, one likes company. They win about equally often. */
export const JEWELS_CHARACTERS: readonly JewelsCharacter[] = [
  { points: 1.1, engine: 3, guests: 0.8, patience: 0.66, deny: 0.2 },
  { points: 1.9, engine: 2.6, guests: 0.4, patience: 0.6, deny: 0.4 },
  { points: 1.4, engine: 2.4, guests: 1.2, patience: 0.68, deny: 0.3 },
];

function characterOf(seatId: string): JewelsCharacter {
  let hash = 0;
  for (const ch of seatId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return JEWELS_CHARACTERS[hash % JEWELS_CHARACTERS.length];
}

/** Everything about a seat that a move can change. */
interface Position {
  tokens: JewelsPurse;
  discounts: JewelsGems;
  points: number;
  reserved: readonly number[];
  open: readonly number[];
  guests: readonly JewelsGuestId[];
}

interface Outlook {
  me: JewelsCharacter;
  target: number;
  /** 1 at the start, 0 when somebody is about to finish. */
  timeLeft: number;
  demand: JewelsGems;
  lastTurn: boolean;
  bestRival: number;
}

/** The best few cards within reach count, the first one most. */
const TARGET_WEIGHTS = [1, 0.6, 0.4];
/** What every reserved card costs until it is bought, or an AI would fill its hand and forget about it. */
const HAND_COST = 1;
/**
 * How much worse than the best a move may look and still be made, like a person who overlooks
 * something. Among casual players an AI then wins about its fair share with four or more at the
 * table, and somewhat more with two or three.
 */
const SLIP = 4;

const openCards = (table: JewelsPublicState) =>
  JEWELS_LEVELS.flatMap((level) => table.shop[level]).filter((id) => id !== null);

/** How often each colour is asked for on the table, 1 on average. */
function demandFor(cardIds: readonly number[]): JewelsGems {
  const sums = Object.fromEntries(
    JEWELS_COLORS.map((color) => [color, cardIds.reduce((sum, id) => sum + JEWELS_CARDS[id].cost[color], 1)]),
  ) as JewelsGems;
  const mean = JEWELS_COLORS.reduce((sum, color) => sum + sums[color], 0) / JEWELS_COLORS.length;
  for (const color of JEWELS_COLORS) sums[color] /= mean;
  return sums;
}

function turnsAway(card: JewelsCard, position: Position): number {
  const { lacking, short } = quoteFor(card, position);
  if (short === 0) return 0;
  const steepest = Math.max(...JEWELS_COLORS.map((color) => lacking.filter((c) => c === color).length));
  return Math.max(short / 2.7, Math.min(short, steepest) / 1.8);
}

function guestHope({ guests, discounts }: Position, outlook: Outlook): number {
  return guests.reduce((sum, id) => {
    const wish = JEWELS_GUESTS[id];
    const cardsAway = JEWELS_COLORS.reduce((n, c) => n + Math.max(0, (wish[c] ?? 0) - discounts[c]), 0);
    return sum + JEWELS_GUEST_POINTS * 0.65 ** cardsAway;
  }, 0) * outlook.me.guests;
}

function worthOf(card: JewelsCard, { discounts }: Position, { me, timeLeft, demand }: Outlook): number {
  const fresh = Math.max(0.3, 1 - discounts[card.color] * 0.14);
  return card.points * me.points + me.engine * timeLeft * demand[card.color] * fresh;
}

function valueOf(position: Position, outlook: Outlook): number {
  const { me, target, timeLeft, lastTurn, bestRival, demand } = outlook;
  const { points, discounts, tokens, reserved } = position;
  if (lastTurn) return points * 10 - JEWELS_COLORS.reduce((n, c) => n + discounts[c], 0);
  let value = points * me.points + (points >= target ? (points > bestRival ? 8 : -2) : 0);
  for (const color of JEWELS_COLORS) {
    for (let i = 0; i < discounts[color]; i++) {
      value += me.engine * timeLeft * demand[color] * Math.max(0.3, 1 - i * 0.14);
    }
  }
  const prospects = [...position.open, ...position.reserved]
    .map((id) => worthOf(JEWELS_CARDS[id], position, outlook) * me.patience ** (1 + turnsAway(JEWELS_CARDS[id], position)))
    .sort((a, b) => b - a);
  TARGET_WEIGHTS.forEach((weight, i) => (value += weight * (prospects[i] ?? 0)));
  return value + guestHope(position, outlook) + countTokens(tokens) * 0.04 + tokens.gold * 0.12 - reserved.length * HAND_COST;
}

/** The position after gaining tokens, giving back whatever is missed least. */
function withTokens(position: Position, gained: readonly JewelsToken[], outlook: Outlook) {
  const tokens = { ...position.tokens };
  for (const token of gained) tokens[token] += 1;
  const giveBack: JewelsToken[] = [];
  for (let n = surplusTokens(countTokens(position.tokens), gained.length); n > 0; n--) {
    const without = JEWELS_TOKENS.filter((token) => tokens[token] > 0).map((token) => ({
      token,
      value: valueOf({ ...position, tokens: { ...tokens, [token]: tokens[token] - 1 } }, outlook),
    }));
    const { token } = without.reduce((best, one) => (one.value > best.value ? one : best));
    tokens[token] -= 1;
    giveBack.push(token);
  }
  return { position: { ...position, tokens }, giveBack };
}

function gemChoices(bank: JewelsPurse): JewelsColor[][] {
  const there = JEWELS_COLORS.filter((color) => bank[color] > 0);
  const pairs = there.filter((color) => bank[color] >= JEWELS_PAIR_FROM).map((color) => [color, color]);
  if (there.length <= 3) return there.length > 0 ? [there, ...pairs] : [];
  const triples = there.flatMap((a, i) =>
    there.slice(i + 1).flatMap((b, j) => there.slice(i + j + 2).map((c) => [a, b, c])),
  );
  return [...triples, ...pairs];
}

interface Candidate {
  move: JewelsTurnMove;
  value: number;
}

function buys(position: Position, outlook: Outlook): Candidate[] {
  return [...position.open, ...position.reserved].flatMap((cardId) => {
    const card = JEWELS_CARDS[cardId];
    const { pay, short } = quoteFor(card, position);
    if (short > 0) return [];
    const tokens = { ...position.tokens };
    for (const token of JEWELS_TOKENS) tokens[token] -= pay[token];
    const discounts = { ...position.discounts, [card.color]: position.discounts[card.color] + 1 };
    const visitor = position.guests.find((id) => guestIsPleased(id, discounts));
    const after: Position = {
      tokens,
      discounts,
      points: position.points + card.points + (visitor ? JEWELS_GUEST_POINTS : 0),
      open: position.open.filter((id) => id !== cardId),
      reserved: position.reserved.filter((id) => id !== cardId),
      guests: position.guests.filter((id) => id !== visitor),
    };
    return [{ move: { type: 'buy', cardId }, value: valueOf(after, outlook) }];
  });
}

const takes = (position: Position, outlook: Outlook, bank: JewelsPurse): Candidate[] =>
  gemChoices(bank).map((gems) => {
    const after = withTokens(position, gems, outlook);
    const { length: swapped } = after.giveBack;
    return {
      move: { type: 'take', gems, giveBack: after.giveBack },
      value: valueOf(after.position, outlook) - swapped * 0.15,
    };
  });

/** Taking a card nobody else can have any more, with a gold on top. */
function reserves(position: Position, outlook: Outlook, table: JewelsPublicState, rivals: JewelsPlayerPublic[]): Candidate[] {
  if (position.reserved.length >= JEWELS_MAX_RESERVED) return [];
  const { position: paid, giveBack } = withTokens(position, table.bank.gold > 0 ? ['gold'] : [], outlook);
  return position.open.map((cardId) => {
    const after: Position = {
      ...paid,
      open: paid.open.filter((id) => id !== cardId),
      reserved: [...paid.reserved, cardId],
    };
    const { points } = JEWELS_CARDS[cardId];
    const wanted = rivals.some((rival) => quoteFor(JEWELS_CARDS[cardId], rival).short === 0);
    const wins = rivals.some(
      (rival) => rival.points + points >= table.target && quoteFor(JEWELS_CARDS[cardId], rival).short === 0,
    );
    const denied = outlook.lastTurn ? 0 : outlook.me.deny * (wins ? 4 : wanted ? points * 0.25 : 0);
    return { move: { type: 'reserve', cardId, giveBack }, value: valueOf(after, outlook) + denied };
  });
}

/** The move an AI player makes: every possible one is tried out, and the best position wins. */
export function chooseJewelsMove(
  { seatId, table, reserved }: JewelsKnowledge,
  character: JewelsCharacter = characterOf(seatId),
): JewelsTurnMove {
  const mine = table.players.find((p) => p.playerId === seatId)!;
  const rivals = table.players.filter((p) => p !== mine);
  const open = openCards(table);
  const position: Position = { ...mine, reserved, open, guests: table.guests };
  const bestRival = Math.max(...rivals.map((p) => p.points));
  const outlook: Outlook = {
    me: character,
    target: table.target,
    timeLeft: Math.max(0, 1 - Math.max(mine.points, bestRival) / table.target),
    demand: demandFor([...open, ...reserved]),
    lastTurn: table.lastRound,
    bestRival,
  };
  const candidates = [
    ...buys(position, outlook),
    ...takes(position, outlook, table.bank),
    ...reserves(position, outlook, table, rivals),
  ];
  if (candidates.length > 0) {
    const wobble = () => randomInt(SLIP * 1_000) / 1_000;
    return candidates
      .map(({ move, value }) => ({ move, value: value + wobble() }))
      .reduce((best, one) => (one.value > best.value ? one : best)).move;
  }
  const level = JEWELS_LEVELS.find((l) => table.deckLeft[l] > 0);
  return level && reserved.length < JEWELS_MAX_RESERVED
    ? { type: 'draw', level, giveBack: withTokens(position, table.bank.gold > 0 ? ['gold'] : [], outlook).giveBack }
    : { type: 'pass' };
}

/** All guests bring the same points, so take the one a rival is closest to. */
export function chooseGuest({ seatId, table }: JewelsKnowledge): JewelsGuestId {
  const rivals = table.players.filter((p) => p.playerId !== seatId);
  const nearest = (id: JewelsGuestId) => {
    const wish = JEWELS_GUESTS[id];
    return Math.min(
      ...rivals.map((p) => JEWELS_COLORS.reduce((n, c) => n + Math.max(0, (wish[c] ?? 0) - p.discounts[c]), 0)),
    );
  };
  return table.guestChoice.reduce((best, id) => (nearest(id) < nearest(best) ? id : best));
}

/**
 * Up to three different gems for somebody whose time ran out: first what the card they are saving
 * for still needs, then what the shop asks for most. Never more than they can keep.
 */
export function usefulGems(table: JewelsPublicState, playerId: string, goal: JewelsCard | null): JewelsColor[] {
  const mine = table.players.find((p) => p.playerId === playerId)!;
  const demand = demandFor(openCards(table));
  const lacking = goal ? quoteFor(goal, mine).lacking : [];
  const use = (color: JewelsColor) =>
    (lacking.includes(color) ? 10 : 0) + demand[color] - (mine.tokens[color] + mine.discounts[color]) * 0.3;
  const room = JEWELS_MAX_TOKENS - countTokens(mine.tokens);
  const gems = JEWELS_COLORS.filter((color) => table.bank[color] > 0)
    .sort((a, b) => use(b) - use(a))
    .slice(0, Math.min(3, room));
  return canTakeGems(table.bank, gems) ? gems : [];
}
