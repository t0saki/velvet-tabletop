import type { PlayerSeat } from '../types.js';
import type { LocalizedText } from './common.js';

export interface SketchOptions {
  drawSeconds: number;
  guessSeconds: number;
}

export type SketchPhase = 'prompt' | 'draw' | 'guess' | 'exhibition' | 'vote' | 'game_over';

export const SENTENCE_MAX_LENGTH = 60;
/** What the vote is worth: the owner of the best album, the artist of the best drawing. */
export const AWARD_POINTS = { album: 1, drawing: 2 };
/** The largest picture the server takes; the phone compresses until it fits. */
export const DRAWING_MAX_BYTES = 450_000;

export interface SketchEntry {
  authorId: string;
  kind: 'prompt' | 'draw' | 'guess';
  /** Missing only when the last guesser of an album ran out of time. */
  text?: string;
  /** URL of the picture. */
  image?: string;
  /** Not the author's own work: time ran out, or the AI was playing the seat. */
  standIn?: 'timeout' | 'ai';
}

/** One sentence and everything it turned into. */
export interface SketchBook {
  ownerId: string;
  entries: SketchEntry[];
}

/** The album on stage. After the last entry comes one more frame: first and last side by side. */
export interface SketchShow {
  /** Counts every frame of the whole exhibition, so that a late tap can be recognised. */
  position: number;
  bookIndex: number;
  bookCount: number;
  frame: number;
  frameCount: number;
  ownerId: string;
  /** What has been shown of this album so far. */
  entries: SketchEntry[];
  autoPlay: boolean;
}

export interface SketchBallot {
  albumOwnerId: string | null;
  /** The picture's URL. */
  drawing: string | null;
}

export interface SketchResults {
  /** Votes per album owner and per picture; only those with at least one vote. */
  albumVotes: Record<string, number>;
  drawingVotes: Record<string, number>;
  bestAlbumOwnerIds: string[];
  bestDrawings: string[];
  points: Record<string, number>;
}

export interface SketchPublicState {
  phase: SketchPhase;
  /** The players of this match, in the order in which their albums are shown. */
  playerIds: string[];
  step: number;
  totalSteps: number;
  /** Who is done in this round, or has voted. */
  doneIds: string[];
  show?: SketchShow;
  /** All albums, once every one of them has been shown. */
  books?: SketchBook[];
  results?: SketchResults;
  /** After the match: the album the host put on the TV. */
  stageOwnerId?: string;
  phaseDeadline?: number;
}

export interface SketchPrivateState {
  playerId: string;
  promptChoices?: LocalizedText[];
  /** What this player has to draw or to guess from. Never says who made it. */
  given?: { text?: string; image?: string };
  /** What this player handed in this round. */
  submitted?: { text?: string; image?: string };
  /** The step of a drawing that came too late but would still be taken. */
  lateDrawingStep?: number;
  ballot?: SketchBallot;
}

export const kindOfStep = (step: number): SketchEntry['kind'] =>
  step === 0 ? 'prompt' : step % 2 === 1 ? 'draw' : 'guess';

/** Four players are one too few for five steps, so they draw their own sentence first. */
export const drawsOwnSentence = (players: number): boolean => players < 5;

/** AI players abstain: they have seen nothing. */
export const isVoter = (seat: PlayerSeat): boolean => !seat.isBot && !seat.botTakeover;

/** Who may be voted for: not yourself, and only pictures the artist really drew. */
export const canVoteForDrawing = (entry: SketchEntry, voterId: string): boolean =>
  entry.kind === 'draw' && !entry.standIn && entry.authorId !== voterId;
