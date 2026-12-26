export interface LastcardOptions {
  deals: number;
  /** A +2 may be answered with a +2 and a +4 with a +4; whoever cannot takes the sum. */
  stacking: boolean;
  /** Anyone holding exactly the card on the pile may throw it in out of turn. */
  jumpIn: boolean;
  /** A 7 swaps hands with somebody, a 0 passes all hands on. */
  swaps: boolean;
}

export const LASTCARD_COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type LastcardColor = (typeof LASTCARD_COLORS)[number];
export type LastcardPlus = 'plus2' | 'plus4';
export type LastcardSign = 'skip' | 'reverse' | 'wild' | LastcardPlus;

export interface LastcardFace {
  /** Wild cards have none. */
  color: LastcardColor | null;
  rank: number | LastcardSign;
}

/** Position in the deck; bigger tables play with two decks, and the second one simply counts on. */
export type LastcardCard = number;

const COLOR_SIGNS = ['skip', 'reverse', 'plus2'] as const;

const ONE_DECK: readonly LastcardFace[] = [
  ...LASTCARD_COLORS.flatMap((color) =>
    [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, ...COLOR_SIGNS, ...COLOR_SIGNS].map(
      (rank): LastcardFace => ({ color, rank }),
    ),
  ),
  ...(['wild', 'wild', 'wild', 'wild', 'plus4', 'plus4', 'plus4', 'plus4'] as const).map(
    (rank): LastcardFace => ({ color: null, rank }),
  ),
];
export const LASTCARD_DECK_SIZE = ONE_DECK.length;

export const lastcardFace = (card: LastcardCard): LastcardFace => ONE_DECK[card % LASTCARD_DECK_SIZE];

export const lastcardIsWild = (card: LastcardCard) => lastcardFace(card).color === null;

/** What a card costs when it is still in the hand at the end of a deal. */
export function lastcardPoints(card: LastcardCard): number {
  const { color, rank } = lastcardFace(card);
  if (color === null) return 50;
  return typeof rank === 'number' ? rank : 20;
}

export const lastcardHandPoints = (hand: readonly LastcardCard[]) =>
  hand.reduce((sum, card) => sum + lastcardPoints(card), 0);

const isSame = (a: LastcardFace, b: LastcardFace) => a.color === b.color && a.rank === b.rank;

/** Cards waiting for somebody to take them. */
export interface LastcardDebt {
  sign: LastcardPlus;
  amount: number;
}

type Table = Pick<LastcardPublicState, 'top' | 'color' | 'debt'>;

/** Whether a card may be played on the pile by the player whose turn it is. */
export function lastcardFits(card: LastcardCard, { top, color, debt }: Table): boolean {
  const face = lastcardFace(card);
  if (debt) return face.rank === debt.sign;
  return face.color === null || face.color === color || face.rank === lastcardFace(top).rank;
}

/** Whether a card may be thrown in out of turn. */
export const lastcardMayJumpIn = (card: LastcardCard, top: LastcardCard) =>
  !lastcardIsWild(card) && isSame(lastcardFace(card), lastcardFace(top));

/** By colour, then by rank, wild cards last. */
export const lastcardSorted = (hand: readonly LastcardCard[]): LastcardCard[] =>
  [...hand].sort((a, b) => (a % LASTCARD_DECK_SIZE) - (b % LASTCARD_DECK_SIZE) || a - b);

/** What just happened, for the animations and for the line of text on every screen. */
export type LastcardEvent = { id: number; at: number } & (
  | {
      type: 'play';
      playerId: string;
      card: LastcardCard;
      color: LastcardColor;
      jumpedIn?: true;
      /** Loses the turn. */
      skippedId?: string;
      /** Had to draw at once. */
      hit?: { playerId: string; count: number };
      swappedWith?: string;
      passedHands?: true;
    }
  | {
      type: 'draw';
      playerId: string;
      count: number;
      /** The colour that could not be matched, or was not. */
      color: LastcardColor;
      /** The sum of +2 or +4 cards, not a draw of their own. */
      forced?: true;
      timedOut?: true;
    }
  | { type: 'keep'; playerId: string; timedOut?: true }
  | { type: 'call'; playerId: string }
  | { type: 'catch'; playerId: string; victimId: string; count: number }
  | { type: 'pass'; playerId: string; color: LastcardColor; timedOut?: true }
  /** The deal has gone on for too long: nobody draws any more. */
  | { type: 'closed' }
);

export type LastcardPhase = 'deal' | 'play' | 'deal_end' | 'game_over';

export interface LastcardResult {
  /** Null when nobody could play any more after the pile was closed. */
  winnerId: string | null;
  hands: Record<string, LastcardCard[]>;
  points: Record<string, number>;
}

export interface LastcardRanking {
  playerId: string;
  place: number;
  /** Penalty points over all deals; the fewest win. */
  total: number;
  /** Party points. */
  points: number;
}

export interface LastcardPublicState {
  phase: LastcardPhase;
  options: LastcardOptions;
  deal: number;
  seatOrder: string[];
  /** 1 follows the seat order. */
  direction: 1 | -1;
  currentPlayerId: string | null;
  /** Goes up with every move; sent back with a move so that a late tap cannot count twice. */
  turn: number;
  top: LastcardCard;
  /** The colour to match; differs from the card on top after a wild card. */
  color: LastcardColor;
  /** The cards under the top one, newest last. */
  pile: LastcardCard[];
  drawPile: number;
  counts: Record<string, number>;
  debt: LastcardDebt | null;
  /** The player whose turn it is drew a card that fits and may play it. */
  deciding: boolean;
  /** Is down to one card and has not said so: can be caught until the next player moves. */
  exposedId: string | null;
  /** The deal has gone on for too long: nobody draws any more, and who cannot play passes. */
  closed: boolean;
  /** Players whose clock ran out on their last turn; they get less time. */
  idleIds: string[];
  events: LastcardEvent[];
  /** Penalty points so far. */
  totals: Record<string, number>;
  result: LastcardResult | null;
  readyIds: string[];
  rankings: LastcardRanking[] | null;
  /** The most cards anybody had to take at once in this match. */
  worstHit: { playerId: string; count: number } | null;
  /** How often each player caught somebody. */
  catches: Record<string, number>;
  phaseDeadline?: number;
}

export interface LastcardPrivateState {
  playerId: string;
  hand: LastcardCard[];
  /** The card just drawn, while its player decides whether to play it. */
  drawn: LastcardCard | null;
}

/** The staging of a count, shared so that the clock and every screen agree on it. */
export function lastcardCountTimeline(players: number) {
  const leadMs = 1_600;
  const stepMs = Math.round(Math.min(900, Math.max(450, 4_000 / players)));
  /** The worst hand keeps the table waiting a little longer. */
  const suspenseMs = players > 2 ? 900 : 0;
  const countedMs = leadMs + stepMs * players + suspenseMs;
  // Then there is time to look at everything
  return { leadMs, stepMs, suspenseMs, countedMs, totalMs: countedMs + 12_000 };
}

/** The hands are counted in this order: the winner first, then from the fewest points to the most. */
export const lastcardCountOrder = ({ winnerId, points }: LastcardResult): string[] =>
  Object.keys(points).sort(
    (a, b) => Number(b === winnerId) - Number(a === winnerId) || points[a] - points[b],
  );

/** Whoever got the most points in a deal starts the next one. */
export function lastcardNextStarter({ points }: LastcardResult, seatOrder: readonly string[]): string {
  const most = Math.max(...Object.values(points));
  return seatOrder.find((id) => points[id] === most)!;
}
