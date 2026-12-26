export interface JewelsOptions {
  /** 0 means: decided by the number of players. */
  target: number;
  turnSeconds: number;
}

export type JewelsColor = 'ruby' | 'sapphire' | 'emerald' | 'pearl' | 'onyx';
/** Gold stands in for any colour. */
export type JewelsToken = JewelsColor | 'gold';
export type JewelsLevel = 1 | 2 | 3;
export type JewelsGems = Record<JewelsColor, number>;
export type JewelsPurse = Record<JewelsToken, number>;

export const JEWELS_COLORS: readonly JewelsColor[] = ['ruby', 'sapphire', 'emerald', 'pearl', 'onyx'];
export const JEWELS_TOKENS: readonly JewelsToken[] = [...JEWELS_COLORS, 'gold'];
export const JEWELS_LEVELS: readonly JewelsLevel[] = [1, 2, 3];

export const JEWELS_SHOP_WIDTH = 4;
export const JEWELS_MAX_TOKENS = 10;
export const JEWELS_MAX_RESERVED = 3;
export const JEWELS_GUEST_POINTS = 3;
/** Two of one colour may only be taken from a pile at least this high. */
export const JEWELS_PAIR_FROM = 4;
/** The match ends after this round even if nobody has reached the target. */
export const JEWELS_LAST_ROUND = 40;

export interface JewelsCard {
  id: number;
  level: JewelsLevel;
  /** Every card makes later purchases one gem of this colour cheaper. */
  color: JewelsColor;
  points: number;
  cost: JewelsGems;
}

/** Points, then the price: own colour first, then the other four in the order of JEWELS_COLORS. */
type CardPattern = readonly [points: number, price: readonly [number, number, number, number, number]];

/**
 * Each pattern is printed once per colour with the price moved along, so all colours are exactly
 * equally strong, both as a discount and in demand.
 *
 * What a price is worth: gems of one colour are slower to collect than a mixed handful, so a card
 * that asks for many of one colour gives more points for the same number of gems. The dear cards
 * are priced so that saving for them from the start and building up discounts first win equally
 * often; one gem more or less on them tips that balance.
 */
const PATTERNS: Record<JewelsLevel, readonly CardPattern[]> = {
  1: [
    [0, [0, 1, 1, 1, 1]],
    [0, [0, 0, 2, 1, 0]],
    [0, [1, 0, 0, 1, 2]],
    [0, [0, 3, 0, 0, 0]],
    [0, [0, 2, 0, 0, 2]],
    [0, [0, 1, 0, 2, 1]],
    [1, [0, 0, 0, 4, 0]],
    [1, [0, 0, 3, 0, 2]],
  ],
  2: [
    [1, [0, 2, 0, 2, 1]],
    [1, [0, 0, 3, 1, 2]],
    [2, [0, 0, 4, 0, 3]],
    [2, [0, 3, 0, 4, 0]],
    [2, [1, 5, 0, 0, 0]],
    [3, [2, 0, 0, 0, 6]],
  ],
  3: [
    [3, [0, 3, 3, 3, 3]],
    [4, [0, 0, 6, 0, 3]],
    [4, [3, 0, 0, 5, 3]],
    [5, [2, 2, 0, 0, 7]],
  ],
};

const rotated = (price: readonly number[], by: number): JewelsGems => {
  const at = (i: number) => price[(i - by + JEWELS_COLORS.length) % JEWELS_COLORS.length];
  return { ruby: at(0), sapphire: at(1), emerald: at(2), pearl: at(3), onyx: at(4) };
};

/** 40, 30 and 20 cards. A card's id is its place in this list. */
export const JEWELS_CARDS: readonly JewelsCard[] = JEWELS_LEVELS.flatMap((level) =>
  PATTERNS[level].flatMap(([points, price]) =>
    JEWELS_COLORS.map((color, i) => ({ level, color, points, cost: rotated(price, i) })),
  ),
).map((card, id) => ({ id, ...card }));

export type JewelsGuestId =
  | 'duchess'
  | 'admiral'
  | 'actress'
  | 'banker'
  | 'explorer'
  | 'pianist'
  | 'merchant'
  | 'princess'
  | 'collector'
  | 'envoy';

/** What a guest wants to see: this many cards of these colours. Every colour is asked for equally often. */
export const JEWELS_GUESTS: Record<JewelsGuestId, Partial<JewelsGems>> = {
  duchess: { ruby: 4, sapphire: 4 },
  admiral: { sapphire: 4, emerald: 4 },
  explorer: { emerald: 4, pearl: 4 },
  pianist: { pearl: 4, onyx: 4 },
  collector: { onyx: 4, ruby: 4 },
  actress: { ruby: 3, emerald: 2, pearl: 2 },
  banker: { sapphire: 3, pearl: 2, onyx: 2 },
  merchant: { emerald: 3, onyx: 2, ruby: 2 },
  princess: { pearl: 3, ruby: 2, sapphire: 2 },
  envoy: { onyx: 3, sapphire: 2, emerald: 2 },
};

export const JEWELS_GUEST_IDS = Object.keys(JEWELS_GUESTS) as JewelsGuestId[];

/**
 * `guest`: the current player chooses one of several guests. `visit`: everybody sees who came.
 * `last_call`: the current player has just reached the target. `closing`: the last move sinks in.
 */
export type JewelsPhase = 'turn' | 'guest' | 'visit' | 'last_call' | 'closing' | 'game_over';

export interface JewelsReservedPublic {
  level: JewelsLevel;
  /** Null when it was drawn unseen: only its owner knows it until the end. */
  cardId: number | null;
}

export interface JewelsPlayerPublic {
  playerId: string;
  tokens: JewelsPurse;
  cards: number[];
  reserved: JewelsReservedPublic[];
  guests: JewelsGuestId[];
  discounts: JewelsGems;
  points: number;
}

export interface JewelsMove {
  turn: number;
  playerId: string;
  kind: 'take' | 'reserve' | 'buy' | 'pass';
  /** Tokens that went from the bank to the player. */
  gained: JewelsToken[];
  /** Tokens that went to the bank: paid, or given back. */
  returned: JewelsToken[];
  /** The card bought or reserved. Null for a card drawn unseen. */
  cardId: number | null;
  /** The row or deck it came from. */
  level: JewelsLevel | null;
  /** Its place in the shop row, if it lay there. */
  slot: number | null;
  /** The guest who came after this move. */
  guestId: JewelsGuestId | null;
  /** The clock ran out and the move was made for them. */
  timedOut: boolean;
}

export interface JewelsRanking {
  playerId: string;
  place: number;
  score: number;
  cards: number;
  points: number;
}

export interface JewelsPublicState {
  phase: JewelsPhase;
  target: number;
  round: number;
  /** Goes up with every turn; sent back with a move so that a late tap cannot count twice. */
  turn: number;
  currentPlayerId: string | null;
  bank: JewelsPurse;
  /**
   * The open cards, one row per level. Once a deck has run out, cards of the next level fill its
   * row; null when there are none of these either.
   */
  shop: Record<JewelsLevel, (number | null)[]>;
  deckLeft: Record<JewelsLevel, number>;
  guests: JewelsGuestId[];
  /** Guests the current player may choose from. */
  guestChoice: JewelsGuestId[];
  /** In turn order; the first one started. */
  players: JewelsPlayerPublic[];
  /** Newest last. */
  moves: JewelsMove[];
  /** This round is the last one. */
  lastRound: boolean;
  /** Players whose turns are short because they missed the last one. */
  idleIds: string[];
  rankings: JewelsRanking[] | null;
  phaseDeadline?: number;
}

export interface JewelsGoal {
  cardId: number;
  /** Somebody else took it. */
  takenBy: string | null;
}

export interface JewelsPrivateState {
  playerId: string;
  reserved: number[];
  goal: JewelsGoal | null;
}

export type JewelsAction =
  | { type: 'take'; turn: number; gems: JewelsColor[]; giveBack: JewelsToken[] }
  | { type: 'reserve'; turn: number; cardId: number; giveBack: JewelsToken[] }
  | { type: 'draw'; turn: number; level: JewelsLevel; giveBack: JewelsToken[] }
  | { type: 'buy'; turn: number; cardId: number }
  | { type: 'pass'; turn: number }
  | { type: 'welcome'; turn: number; guestId: JewelsGuestId }
  | { type: 'goal'; cardId: number | null }
  | { type: 'back' };

export const emptyPurse = (): JewelsPurse => ({ ruby: 0, sapphire: 0, emerald: 0, pearl: 0, onyx: 0, gold: 0 });

export const countTokens = (purse: JewelsPurse): number =>
  JEWELS_TOKENS.reduce((sum, token) => sum + purse[token], 0);

/** How many tokens have to go back after gaining some. */
export const surplusTokens = (held: number, gained: number): number =>
  Math.max(0, held + gained - JEWELS_MAX_TOKENS);

export function discountsOf(cardIds: readonly number[]): JewelsGems {
  const discounts: JewelsGems = { ruby: 0, sapphire: 0, emerald: 0, pearl: 0, onyx: 0 };
  for (const id of cardIds) discounts[JEWELS_CARDS[id].color] += 1;
  return discounts;
}

export interface JewelsQuote {
  /** What it takes from the player's tokens, as far as these go. */
  pay: JewelsPurse;
  /** Gems the player does not have; gold can stand in for them. */
  lacking: JewelsColor[];
  /** How many of those are left after all the gold. 0 means the card can be bought. */
  short: number;
}

/** What a card costs this player right now. Gold fills in only where gems are lacking. */
export function quoteFor(
  card: JewelsCard,
  { tokens, discounts }: Pick<JewelsPlayerPublic, 'tokens' | 'discounts'>,
): JewelsQuote {
  const pay = emptyPurse();
  const lacking: JewelsColor[] = [];
  for (const color of JEWELS_COLORS) {
    const price = Math.max(0, card.cost[color] - discounts[color]);
    pay[color] = Math.min(price, tokens[color]);
    for (let i = pay[color]; i < price; i++) lacking.push(color);
  }
  pay.gold = Math.min(tokens.gold, lacking.length);
  return { pay, lacking, short: lacking.length - pay.gold };
}

/** Whether these gems may be taken from the bank together: one each of up to three colours, or a pair. */
export function canTakeGems(bank: JewelsPurse, gems: readonly JewelsColor[]): boolean {
  if (gems.length === 2 && gems[0] === gems[1]) return bank[gems[0]] >= JEWELS_PAIR_FROM;
  return (
    gems.length >= 1 &&
    gems.length <= 3 &&
    new Set(gems).size === gems.length &&
    gems.every((gem) => bank[gem] > 0)
  );
}

export function guestIsPleased(guestId: JewelsGuestId, discounts: JewelsGems): boolean {
  const wish = JEWELS_GUESTS[guestId];
  return JEWELS_COLORS.every((color) => discounts[color] >= (wish[color] ?? 0));
}

/** Somebody who can neither take, reserve nor buy anything has to pass. */
export function mustPass(
  pub: Pick<JewelsPublicState, 'bank' | 'shop' | 'deckLeft'>,
  me: JewelsPlayerPublic,
  myReserved: readonly number[],
): boolean {
  if (JEWELS_COLORS.some((color) => pub.bank[color] > 0)) return false;
  const open = JEWELS_LEVELS.flatMap((level) => pub.shop[level]).filter((id) => id !== null);
  if (myReserved.length < JEWELS_MAX_RESERVED) {
    if (open.length > 0 || JEWELS_LEVELS.some((level) => pub.deckLeft[level] > 0)) return false;
  }
  return [...open, ...myReserved].every((id) => quoteFor(JEWELS_CARDS[id], me).short > 0);
}
