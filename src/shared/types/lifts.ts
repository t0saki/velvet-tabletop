export const LIFTS_COUNT = 4;
export const LIFTS_HAND = 10;
const HIGHEST_CARD = 104;
/** With the open-ended match length, the match ends once somebody has this many fines... */
export const LIFTS_LIMIT = 66;
/** ...or after this many deals: small tables collect fines slowly. */
export const LIFTS_MAX_DEALS = 6;

export interface LiftsOptions {
  /** How many deals are played; 0 means until somebody has LIFTS_LIMIT fines, LIFTS_MAX_DEALS at most. */
  deals: number;
  turnSeconds: number;
  /** Play with exactly as many numbers as are dealt, so that every number is somewhere. */
  smallDeck: boolean;
}

export type LiftsPhase =
  | 'choose'
  /** The lowest card fits nowhere, and its player picks a lift to empty. */
  | 'pick_lift'
  /** The cards step into the lifts one after another. */
  | 'boarding'
  | 'deal_over'
  | 'game_over';

export interface LiftsPlayed {
  playerId: string;
  card: number;
  /** The clock ran out and the card was picked for them. */
  timedOut?: boolean;
}

export interface LiftsStep {
  playerId: string;
  card: number;
  lift: number;
  /** `empty`: the card was too low for every lift, and this is the one its player emptied. */
  kind: 'join' | 'overload' | 'empty';
  /** The guests whose fines the player pays. */
  paid: number[];
  /** When the card starts to move, counted from the start of the boarding. */
  atMs: number;
  timedOut?: boolean;
}

/** The most expensive lift anybody had to pay for. */
export interface LiftsRide {
  playerId: string;
  /** The card that was one too many. */
  card: number;
  paid: number[];
}

export interface LiftsRanking {
  playerId: string;
  place: number;
  fines: number;
  points: number;
}

export interface LiftsPublicState {
  phase: LiftsPhase;
  /** Counts the turns of the whole match from 1; sent back with a move so that a late tap is harmless. */
  round: number;
  /** The option; 0 means until somebody has LIFTS_LIMIT fines. */
  deals: number;
  seatOrder: string[];
  topCard: number;
  /** How many people fit into a lift. */
  liftRoom: number;
  /** During `boarding` as they were before it; the steps tell the rest. The last guest is the highest. */
  lifts: number[][];
  chosenIds: string[];
  /** This turn's cards, lowest first. Empty while people are choosing. */
  played: LiftsPlayed[];
  steps: LiftsStep[];
  boardingMs: number;
  /** Every number that has been on the table in this deal. */
  seen: number[];
  /** For each deal the fines per player, the current deal last. During `boarding` as before it. */
  fines: Array<Record<string, number>>;
  /** After a deal: who has not tapped "continue" yet. */
  pendingIds: string[];
  worstRide: LiftsRide | null;
  rankings: LiftsRanking[] | null;
  phaseDeadline?: number;
}

export interface LiftsPrivateState {
  playerId: string;
  /** Sorted, lowest first. */
  hand: number[];
  choice: number | null;
}

export const liftsDealOf = (round: number) => Math.ceil(round / LIFTS_HAND);
export const liftsTurnOf = (round: number) => ((round - 1) % LIFTS_HAND) + 1;

export const liftsTopCard = (players: number, smallDeck: boolean) =>
  smallDeck ? players * LIFTS_HAND + LIFTS_COUNT : HIGHEST_CARD;

/** With fewer people at the table the lifts are smaller, or they would hardly ever be full. */
export const liftsRoomFor = (players: number) => Math.min(5, Math.max(3, players));

export function liftsFine(card: number): number {
  if (card % 55 === 0) return 7;
  if (card % 11 === 0) return 5;
  if (card % 10 === 0) return 3;
  return card % 5 === 0 ? 2 : 1;
}

export const liftsFines = (cards: readonly number[]) => cards.reduce((sum, card) => sum + liftsFine(card), 0);

/** The lift whose last number is the highest one below the card, or null when all are higher. */
export function liftsTarget(lifts: readonly number[][], card: number): number | null {
  let best: number | null = null;
  let highest = 0;
  for (let i = 0; i < lifts.length; i++) {
    const last = lifts[i][lifts[i].length - 1];
    if (last < card && last > highest) [best, highest] = [i, last];
  }
  return best;
}

/** The lift with the fewest fines, for somebody whose card fits nowhere. */
export const liftsCheapest = (lifts: readonly number[][]) =>
  lifts.reduce((best, guests, i) => (liftsFines(guests) < liftsFines(lifts[best]) ? i : best), 0);

/** The lifts after these steps. */
export function liftsAfter(
  lifts: readonly number[][],
  steps: ReadonlyArray<Pick<LiftsStep, 'lift' | 'card' | 'kind'>>,
): number[][] {
  const next = lifts.map((guests) => [...guests]);
  for (const { lift, card, kind } of steps) next[lift] = kind === 'join' ? [...next[lift], card] : [card];
  return next;
}

export const liftsTotal = (fines: ReadonlyArray<Record<string, number>>, playerId: string) =>
  fines.reduce((sum, deal) => sum + deal[playerId], 0);

/** Players with the fewest fines first; equal ones stay in seat order. */
export const liftsStandings = (
  seatOrder: readonly string[],
  fines: ReadonlyArray<Record<string, number>>,
): string[] => [...seatOrder].sort((a, b) => liftsTotal(fines, a) - liftsTotal(fines, b));

/** How long the player of a card that is too low may think, including the time the cards take to turn. */
export const LIFTS_PICK_MS = 13_500;

/** Within a step that costs fines: when the lift shakes, and when the player pays. */
export const LIFTS_SHAKE_AT_MS = 650;
export const LIFTS_PAY_AT_MS = 1_350;

/** The cards turn over one after another, lowest first. */
export function liftsTurningUp(cards: number) {
  const firstMs = 500;
  const everyMs = Math.round(Math.min(220, 1_300 / cards));
  return { firstMs, everyMs, totalMs: firstMs + everyMs * cards + 400 };
}
