export interface LiarsdiceOptions {
  /** 0 means: decided by the number of players. */
  dicePerPlayer: number;
  turnSeconds: number;
  wildOnes: boolean;
}

export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

export const DIE_FACES: readonly DieFace[] = [1, 2, 3, 4, 5, 6];

export interface DiceBid {
  count: number;
  face: DieFace;
}

export interface PlacedBid extends DiceBid {
  playerId: string;
  /** The clock ran out and the bid was made for them. */
  timedOut?: boolean;
}

export type LiarsdicePhase = 'shake' | 'bidding' | 'reveal' | 'verdict' | 'game_over';

export interface LiarsdiceReveal {
  callerId: string;
  /** The clock ran out and the call was made for them. */
  timedOut?: boolean;
  bid: PlacedBid;
  /** Cups are lifted in this order; the bidder comes last. */
  order: string[];
  dice: Record<string, DieFace[]>;
  matches: number;
}

export interface LiarsdiceVerdict {
  loserId: string;
  lost: number;
  eliminated: boolean;
}

export interface LiarsdiceRanking {
  playerId: string;
  place: number;
  points: number;
}

export interface LiarsdicePublicState {
  phase: LiarsdicePhase;
  round: number;
  seatOrder: string[];
  /** Big tables: a bid that is off by two or more costs two dice instead of one. */
  doubleLoss: boolean;
  /** From this round on, whoever loses is out at once. */
  suddenDeathFrom: number;
  diceLeft: Record<string, number>;
  totalDice: number;
  shakenIds: string[];
  /** Whose turn it is, or who starts once everybody has shaken. */
  currentPlayerId: string | null;
  /** Goes up with every turn; sent back with a move so that a late tap cannot count twice. */
  turn: number;
  bids: PlacedBid[];
  /** The option. */
  wildOnes: boolean;
  /** Whether ones still count as every face in this round. */
  onesWild: boolean;
  openingCount: number;
  reveal: LiarsdiceReveal | null;
  verdict: LiarsdiceVerdict | null;
  rankings: LiarsdiceRanking[] | null;
  phaseDeadline?: number;
}

export interface LiarsdicePrivateState {
  playerId: string;
  /** Empty until this player has shaken, and for players who are out. */
  dice: DieFace[];
}

/** Whether a die counts towards a bid on `face`. */
export function dieMatches(die: DieFace, face: DieFace, onesWild: boolean): boolean {
  return die === face || (onesWild && die === 1);
}

export function countMatches(dice: readonly DieFace[], face: DieFace, onesWild: boolean): number {
  return dice.filter((d) => dieMatches(d, face, onesWild)).length;
}

/** The first bid of a round is at least a sixth of all dice, so big tables do not start at one. */
export function openingCountFor(totalDice: number): number {
  return Math.max(1, Math.floor(totalDice / 6));
}

/** The smallest count that makes a legal bid on `face`. May exceed the dice on the table. */
export function minCountFor(face: DieFace, last: DiceBid | undefined, openingCount: number): number {
  if (!last) return openingCount;
  return face > last.face ? last.count : last.count + 1;
}

/**
 * The smallest legal bid, or null when nothing higher exists. While ones are wild it skips a bid
 * on ones: that changes the rules of the round and should only happen on purpose.
 */
export function smallestBid(
  last: DiceBid | undefined,
  { openingCount, totalDice, onesWild }: Pick<LiarsdicePublicState, 'openingCount' | 'totalDice' | 'onesWild'>,
): DiceBid | null {
  const options = DIE_FACES.filter((face) => !(onesWild && face === 1))
    .map((face) => ({ face, count: minCountFor(face, last, openingCount) }))
    .filter((bid) => bid.count <= totalDice)
    .sort((a, b) => a.count - b.count || a.face - b.face);
  return options[0] ?? null;
}

/** The staging of a reveal, shared so that the clock and every screen agree on it. */
export interface RevealTimeline {
  leadMs: number;
  stepMs: number;
  totalMs: number;
}

export function revealTimeline(cups: number): RevealTimeline {
  const leadMs = 1_600;
  const stepMs = Math.round(Math.min(1_100, Math.max(600, 6_000 / cups)));
  return { leadMs, stepMs, totalMs: leadMs + stepMs * cups + 1_200 };
}
