import type { PlayerSeat } from '../types.js';
import type { LocalizedText } from './common.js';

export type UndercoverRole = 'civilian' | 'undercover' | 'blank';
export type UndercoverSide = 'civilians' | 'undercover' | 'blank';

export type UndercoverPhase =
  | 'word_peek'
  | 'clue_round'
  | 'discussion'
  | 'vote_round'
  /** The ballots are opened one by one. */
  | 'vote_reveal'
  /** The role of the player who was voted out. */
  | 'elimination_reveal'
  | 'blank_guess'
  | 'guess_reveal'
  | 'game_over';

export interface UndercoverOptions {
  category: string;
  /** 0 means: decided by the number of players. */
  undercovers: number;
  blank: 'auto' | 'on' | 'off';
  clueSeconds: number;
  discussSeconds: number;
}

export interface UndercoverClue {
  round: number;
  /** Said in the extra round after a tie. */
  isPk: boolean;
  playerId: string;
  /** `spoken`: said out loud and not typed. `timeout`: the clock ran out. */
  kind: 'text' | 'spoken' | 'timeout';
  text: string;
}

export interface UndercoverBallots {
  round: number;
  isPk: boolean;
  votes: Record<string, string>;
  abstainedIds: string[];
  /** Null when the vote was tied or nobody voted. */
  eliminatedId: string | null;
  tiedIds: string[];
}

export interface UndercoverEliminated {
  playerId: string;
  role: UndercoverRole;
  round: number;
}

export interface UndercoverGuess {
  playerId: string;
  result: 'pending' | 'right' | 'wrong' | 'timeout';
  /** Shown only when it was right or the match is over: a wrong word still helps someone. */
  text?: string;
}

export interface UndercoverResult {
  winner: UndercoverSide;
  reason: 'all_found' | 'outnumbered' | 'last_round' | 'guessed';
  winnerIds: string[];
  points: Record<string, number>;
  roles: Record<string, UndercoverRole>;
  civilianWord: LocalizedText;
  undercoverWord: LocalizedText;
}

export interface UndercoverPublicState {
  phase: UndercoverPhase;
  phaseDeadline?: number;
  round: number;
  /** Whoever is still hiding after this round has won. */
  lastRound: number;
  categoryId: string;
  /** How many of each the match started with. */
  hidden: { undercover: number; blank: number };
  seatOrder: string[];
  aliveIds: string[];
  /** In the order they were voted out. */
  eliminated: UndercoverEliminated[];
  readyIds: string[];
  /** Who speaks in this clue round, in order. */
  speakerIds: string[];
  currentSpeakerId: string | null;
  clues: UndercoverClue[];
  readyToVoteIds: string[];
  /** The players in the extra round after a tie, or null. */
  pkIds: string[] | null;
  voterIds: string[];
  candidateIds: string[];
  votedIds: string[];
  ballots: UndercoverBallots[];
  guess: UndercoverGuess | null;
  result: UndercoverResult | null;
}

export interface UndercoverPrivateState {
  playerId: string;
  /** Null for the Blank. Everybody else is not told whether theirs is the odd one out. */
  word: LocalizedText | null;
  /** 'abstain', a player id, or null while undecided. */
  myVote: string | null;
  /** What this player, voted out as the Blank, wrote down. */
  myGuess: string | null;
}

/** Fits the clue table on the TV: about 20 Chinese characters or 40 letters. */
export const MAX_CLUE_WIDTH = 40;

export const clueWidth = (text: string): number =>
  [...text].reduce((sum, ch) => sum + ((ch.codePointAt(0) ?? 0) > 0x2e7f ? 2 : 1), 0);

/** Timing of the ballot reveal, shared so that every screen opens the same ballot at once. */
export function ballotTimeline(ballots: number) {
  const leadMs = 1_200;
  const stepMs = ballots > 6 ? 750 : 950;
  return { leadMs, stepMs, totalMs: leadMs + ballots * stepMs + 4_500 };
}

/** The role card stays covered for `flipMs`, then shows until `totalMs`. */
export const ELIMINATION = { flipMs: 2_500, totalMs: 8_000 };
export const GUESS_REVEAL = { flipMs: 2_000, totalMs: 6_500 };

/**
 * Whose taps count towards ending the discussion early: the living people. AI players have
 * nothing to discuss, so they only count when nobody else is left.
 */
export function discussionIds(aliveIds: readonly string[], seats: readonly PlayerSeat[]): string[] {
  const people = aliveIds.filter((id) => {
    const seat = seats.find((s) => s.id === id);
    return seat && !seat.isBot && !seat.botTakeover;
  });
  return people.length > 0 ? people : [...aliveIds];
}

export const majorityOf = (count: number): number => Math.floor(count / 2) + 1;
