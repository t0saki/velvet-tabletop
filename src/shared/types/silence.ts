export type SilenceDifficulty = 'easy' | 'normal' | 'hard';

export interface SilenceOptions {
  difficulty: SilenceDifficulty;
}

export const SILENCE_HIGHEST_CARD = 100;

/** One breath together: in and out. */
export const SILENCE_BREATH_MS = 3_200;
/** From here on the screens breathe faster and say what happens next. */
export const SILENCE_RESTLESS_MS = 45_000;
/** The lowest card goes down by itself, at the price of a candle. */
export const SILENCE_STALL_MS = 90_000;

export type SilencePhase =
  /** Everybody looks at their cards and then holds a finger on the phone. */
  | 'focus'
  /** One breath together before play starts or goes on. */
  | 'breath'
  | 'play'
  /** A card came too early: the lower ones are laid aside for all to see. */
  | 'slip'
  | 'vote'
  /** The shooting star: everybody's lowest card is laid aside. */
  | 'star'
  | 'level_done'
  | 'game_over';

export interface SilenceCard {
  card: number;
  playerId: string;
}

/** Two cards of different people that came together well. */
export interface SilencePair {
  /** `numbers`: 29, then 30. `taps`: the lower one came a blink too late and was put in below the other. */
  by: 'numbers' | 'taps';
  low: SilenceCard;
  high: SilenceCard;
}

export interface SilenceSlip {
  /** The card that came too early, or the one that waited too long. */
  cause: SilenceCard;
  /** Nobody played for so long that the lowest card went down by itself. */
  stalled: boolean;
  /** What somebody still held below it, lowest first. */
  lower: SilenceCard[];
}

export interface SilenceVote {
  proposerId: string;
  agreedIds: string[];
  /** Who said no. Stays empty when the time ran out. */
  refusedId: string | null;
}

export type SilenceReward = 'star' | 'candle';

/** Two neighbouring cards from different people that went down in the right order. */
export interface SilenceCloseCall {
  level: number;
  low: SilenceCard;
  high: SilenceCard;
  ms: number;
}

export interface SilenceLongWait {
  level: number;
  broken: SilenceCard;
  ms: number;
}

/** Whose cards came too early most often. */
export interface SilenceHastiest {
  playerIds: string[];
  times: number;
}

export interface SilenceResult {
  won: boolean;
  levelsDone: number;
  /** The same for everybody. */
  points: number;
  /** What was still held when the last candle went out. */
  handsLeft: Record<string, number[]>;
  hastiest: SilenceHastiest | null;
}

export interface SilencePublicState {
  phase: SilencePhase;
  seatOrder: string[];
  /** Everybody holds as many cards as the number of the level. */
  level: number;
  levels: number;
  candles: number;
  stars: number;
  handCounts: Record<string, number>;
  holdingIds: string[];
  /** Their phones lie untouched, so AI plays for them until they tap something. */
  awayIds: string[];
  /** Goes up whenever play starts again; sent back with a move so that a late tap does no harm. */
  stretch: number;
  /** The cards played in this level, lowest first. */
  pile: SilenceCard[];
  /** What was special about the card that landed last, if anything. */
  pair: SilencePair | null;
  slip: SilenceSlip | null;
  vote: SilenceVote | null;
  /** After a refusal the next card has to land before anybody can ask again. */
  mayAskForStar: boolean;
  /** What the shooting star just laid aside, lowest first. */
  starCards: SilenceCard[];
  /** What finishing this level brings, if anything. */
  reward: SilenceReward | null;
  /** `play`: since when nothing has happened. */
  quietSince: number;
  closeCall: SilenceCloseCall | null;
  longestWait: SilenceLongWait | null;
  result: SilenceResult | null;
  phaseDeadline?: number;
}

export interface SilencePrivateState {
  playerId: string;
  /** Lowest first. */
  hand: number[];
}

/** The number the next card has to beat. */
export const topOf = (pile: readonly SilenceCard[]): number => pile.at(-1)?.card ?? 0;

/** What finishing a level brings: a star after 2, 5, 8 and 11, a candle after 3, 6 and 9. */
export function rewardFor(level: number, levels: number): SilenceReward | null {
  if (level >= levels) return null;
  if (level % 3 === 2) return 'star';
  return level % 3 === 0 ? 'candle' : null;
}

/** The staging of cards that turn up one after another, shared by the clock and every screen. */
export interface SilenceTimeline {
  leadMs: number;
  stepMs: number;
  totalMs: number;
}

export function silenceTimeline(cards: number): SilenceTimeline {
  const leadMs = 700;
  const stepMs = Math.round(Math.min(350, 2_000 / Math.max(1, cards)));
  return { leadMs, stepMs, totalMs: leadMs + stepMs * cards + 2_400 };
}
