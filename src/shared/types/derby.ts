export interface DerbyOptions {
  /** 0 means: decided by the number of players. */
  turnSeconds: number;
  /** Show how likely each tortoise is to lead at the end of the leg. */
  showOdds: boolean;
}

export const DERBY_TORTOISES = ['coral', 'mustard', 'cobalt', 'olive', 'ivory'] as const;
export type DerbyTortoise = (typeof DERBY_TORTOISES)[number];

export type DerbyRoll = 1 | 2 | 3;
export const DERBY_ROLLS: readonly DerbyRoll[] = [1, 2, 3];

/** Spaces are numbered from 1. Whoever gets past the last one stands on DERBY_FINISH. */
export const DERBY_SPACES = 16;
export const DERBY_FINISH = DERBY_SPACES + 1;

/** What the slips of one tortoise pay if it leads at the end of the leg, in the order they go. */
export const DERBY_SLIPS: readonly number[] = [5, 3, 2, 2];
export const DERBY_SECOND_PAYS = 1;
export const DERBY_WRONG_COSTS = 1;
/** Bets on the whole race: what the first, second, third... correct one gets. The last value repeats. */
export const DERBY_RACE_PAYS: readonly number[] = [8, 5, 3, 2, 1];
export const DERBY_START_COINS = 3;
/** So many players move first; everybody after them starts with one coin more, because the best bets go early. */
export const DERBY_EARLY_PLAYERS = 2;
/** The turn of whoever let their last one run out, until they tap their phone. */
export const DERBY_AWAY_SECONDS = 6;

export type DerbyPile = 'winner' | 'last';
export const DERBY_PILES: readonly DerbyPile[] = ['winner', 'last'];

/** A springboard sends whoever lands on it one space on, mud one space back. */
export type DerbyBoardSide = 'spring' | 'mud';
export const DERBY_BOARD_SIDES: readonly DerbyBoardSide[] = ['spring', 'mud'];

export interface DerbyBoard {
  space: number;
  side: DerbyBoardSide;
}

export interface DerbySlip {
  tortoise: DerbyTortoise;
  value: number;
}

/** The tortoises on each space, lowest first. Index 0 stays empty, DERBY_FINISH is past the line. */
export type DerbyTrack = DerbyTortoise[][];

export interface DerbyDraw {
  tortoise: DerbyTortoise;
  roll: DerbyRoll;
}

export interface DerbyMove extends DerbyDraw {
  /** Who had the die drawn. */
  playerId: string;
  /** The clock ran out and the die was drawn for them. */
  timedOut?: boolean;
  /** Everybody who moves, lowest first: the tortoise itself and those on its back. */
  group: DerbyTortoise[];
  from: number;
  /** Where the die takes them. */
  landed: number;
  /** The board they land on, which pays its owner. */
  board: { playerId: string; side: DerbyBoardSide } | null;
  /** Where they end up. */
  to: number;
}

interface DerbyEventBase {
  turn: number;
  playerId: string;
}

/** What the players did, for the running commentary. A bet on the race shows only its pile. */
export type DerbyEvent = DerbyEventBase &
  (
    | ({ kind: 'draw'; timedOut?: boolean; board: DerbyMove['board'] } & DerbyDraw)
    | ({ kind: 'slip' } & DerbySlip)
    | ({ kind: 'board' } & DerbyBoard)
    | { kind: 'bet'; pile: DerbyPile }
  );

export interface DerbyOdds {
  /** Chance to lead at the end of this leg. */
  lead: Record<DerbyTortoise, number>;
  /** Chance to be second. */
  second: Record<DerbyTortoise, number>;
  /** By space: chance that somebody lands there before the leg ends. */
  hit: number[];
  /** Chance that somebody crosses the line in this leg, which ends the race. */
  finish: number;
}

export interface DerbyPayout {
  playerId: string;
  slips: Array<DerbySlip & { gain: number }>;
  gain: number;
  /** What they own afterwards. */
  coins: number;
}

export interface DerbyLegResult {
  /** First to last. */
  order: DerbyTortoise[];
  /** Only players with slips, lowest gain first. */
  payouts: DerbyPayout[];
  raceOver: boolean;
}

/** One bet on the race, turned over in the finale. */
export interface DerbyReveal {
  playerId: string;
  pile: DerbyPile;
  tortoise: DerbyTortoise;
  gain: number;
  /** What the player owns afterwards. */
  coins: number;
}

export interface DerbyRanking {
  playerId: string;
  place: number;
  coins: number;
  points: number;
}

export type DerbyPhase = 'lineup' | 'turn' | 'moving' | 'leg_end' | 'finale' | 'game_over';

/**
 * During 'moving', 'leg_end' and 'finale' the track and the coins are still those from before:
 * `move`, `legResult` and `finale` say what happens to them while the phase is shown.
 */
export interface DerbyPublicState {
  phase: DerbyPhase;
  leg: number;
  /** Goes up with every turn; sent back with a move so that a late tap cannot count twice. */
  turn: number;
  seatOrder: string[];
  /** Whose turn it is, or who has just moved. */
  currentPlayerId: string;
  /** Missed their last turn, and get only a short one until they tap their phone. */
  awayIds: string[];
  track: DerbyTrack;
  /** The first rolls, in the order the tortoises took their places. */
  lineup: DerbyDraw[];
  /** Drawn in this leg. */
  drawn: DerbyDraw[];
  boards: Record<string, DerbyBoard>;
  slipsLeft: Record<DerbyTortoise, number[]>;
  slips: Record<string, DerbySlip[]>;
  coins: Record<string, number>;
  /** Who has bet on the winner and on the last of the race, in the order they did. */
  piles: Record<DerbyPile, string[]>;
  move: DerbyMove | null;
  log: DerbyEvent[];
  /** Null when the hint is switched off. */
  odds: DerbyOdds | null;
  legResult: DerbyLegResult | null;
  finale: DerbyReveal[] | null;
  rankings: DerbyRanking[] | null;
  phaseDeadline?: number;
}

export interface DerbyPrivateState {
  playerId: string;
  /** Tortoises this player can still bet on for the whole race. */
  cards: DerbyTortoise[];
  bets: Array<{ pile: DerbyPile; tortoise: DerbyTortoise }>;
}

/** Tortoises whose die is still to come in this leg. */
export const diceLeftIn = (drawn: readonly DerbyDraw[]): DerbyTortoise[] =>
  DERBY_TORTOISES.filter((t) => !drawn.some((d) => d.tortoise === t));

export const racePayFor = (correctBefore: number): number =>
  DERBY_RACE_PAYS[Math.min(correctBefore, DERBY_RACE_PAYS.length - 1)];

/** First to last. In a stack the higher one is ahead. */
export const tortoiseOrder = (track: DerbyTrack): DerbyTortoise[] => track.flat().reverse();

/** Whether this player may put a board there: free, not next to somebody else's, not the first space. */
export function canPlaceBoard(
  { track, boards }: Pick<DerbyPublicState, 'track' | 'boards'>,
  playerId: string,
  space: number,
): boolean {
  if (!Number.isInteger(space) || space < 2 || space > DERBY_SPACES || track[space].length > 0) return false;
  return Object.entries(boards).every(([id, b]) => id === playerId || Math.abs(b.space - space) > 1);
}

/** What a slip gives for a finishing order of the leg. */
export function slipGain(slip: DerbySlip, order: readonly DerbyTortoise[]): number {
  if (order[0] === slip.tortoise) return slip.value;
  return order[1] === slip.tortoise ? DERBY_SECOND_PAYS : -DERBY_WRONG_COSTS;
}

export function resolveMove(
  track: DerbyTrack,
  boards: Readonly<Record<string, DerbyBoard>>,
  { tortoise, roll }: DerbyDraw,
): Omit<DerbyMove, 'playerId'> {
  const from = track.findIndex((stack) => stack.includes(tortoise));
  const landed = Math.min(DERBY_FINISH, from + roll);
  const hit = Object.entries(boards).find(([, b]) => b.space === landed);
  const board = hit ? { playerId: hit[0], side: hit[1].side } : null;
  const to = landed + (board ? (board.side === 'spring' ? 1 : -1) : 0);
  return { tortoise, roll, group: track[from].slice(track[from].indexOf(tortoise)), from, landed, board, to };
}

/** Puts a group on a space: on top of whoever is there, or under them. */
export function placeGroup(
  track: DerbyTrack,
  group: readonly DerbyTortoise[],
  space: number,
  under = false,
): DerbyTrack {
  return track.map((stack, i) => {
    const others = stack.filter((t) => !group.includes(t));
    if (i !== space) return others;
    return under ? [...group, ...others] : [...others, ...group];
  });
}

export const applyMove = (track: DerbyTrack, move: Omit<DerbyMove, 'playerId'>): DerbyTrack =>
  placeGroup(track, move.group, move.to, move.board?.side === 'mud');

/* ------------------------------------------------- staging, shared by the clock and every screen */

export const DERBY_LINEUP = { leadMs: 1_200, stepMs: 750, totalMs: 1_200 + 5 * 750 + 1_500 } as const;

export const DERBY_MOTION = {
  /** The die is seen after this long... */
  rollMs: 700,
  /** ...and the tortoises set off after this long. */
  dieMs: 1_250,
  stepMs: 420,
  boardMs: 800,
  settleMs: 650,
  /** Extra time when somebody crosses the line. */
  finishMs: 1_800,
} as const;

export interface DerbyStep {
  atMs: number;
  space: number;
  under?: boolean;
}

/** Where the moving group stands from which moment on. */
export function moveSteps(move: DerbyMove): DerbyStep[] {
  const { dieMs, stepMs, boardMs } = DERBY_MOTION;
  const steps: DerbyStep[] = Array.from({ length: move.landed - move.from }, (_, i) => ({
    atMs: dieMs + i * stepMs,
    space: move.from + i + 1,
  }));
  if (move.board) {
    steps.push({ atMs: steps.at(-1)!.atMs + boardMs, space: move.to, under: move.board.side === 'mud' });
  }
  return steps;
}

export function moveMs(move: DerbyMove): number {
  const { stepMs, settleMs, finishMs } = DERBY_MOTION;
  return moveSteps(move).at(-1)!.atMs + stepMs + settleMs + (move.to === DERBY_FINISH ? finishMs : 0);
}

export interface DerbyBeat {
  leadMs: number;
  stepMs: number;
  totalMs: number;
}

/** The leg end: the first two first, then one player after the other. */
export function legTimeline({ payouts }: Pick<DerbyLegResult, 'payouts'>): DerbyBeat {
  const n = payouts.length;
  const leadMs = 1_600;
  const stepMs = n > 0 ? Math.min(700, 3_000 / n) : 0;
  return { leadMs, stepMs, totalMs: leadMs + stepMs * n + 1_900 };
}

/** From `atMs` on: the pile that is looked at, and how many bets have been opened in all. */
export interface DerbyFinaleStep {
  atMs: number;
  pile: DerbyPile;
  opened: number;
}

/** The finale: each pile is announced, then its bets are opened one by one, with time to read the last. */
export function finaleTimeline(finale: readonly DerbyReveal[]): { steps: DerbyFinaleStep[]; totalMs: number } {
  const stepMs = Math.max(400, Math.min(1_300, 12_000 / Math.max(1, finale.length)));
  const pileMs = 1_700;
  const steps: DerbyFinaleStep[] = [];
  let atMs = 0;
  finale.forEach(({ pile }, i) => {
    const isNewPile = i === 0 || finale[i - 1].pile !== pile;
    if (isNewPile) {
      if (i > 0) atMs += pileMs;
      steps.push({ atMs, pile, opened: i });
    }
    atMs += isNewPile ? pileMs : stepMs;
    steps.push({ atMs, pile, opened: i + 1 });
  });
  return { steps, totalMs: atMs + 2_400 };
}
