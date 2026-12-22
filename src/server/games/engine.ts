import type { LocalizedText } from '../../shared/types/common.js';
import type { GameId, Language, PlayerSeat } from '../../shared/types.js';

export const BOT_PACE_MS = [700, 1_350] as const;

/** What a state change makes the room do besides showing the new state. */
export interface StepEffects {
  voiceClip?: string;
  sfx?: string;
  scoreDeltas?: Record<string, number>;
  /** Ids of the words or cards that were just used up; see MatchContext.usedContent. */
  usedContent?: string[];
}

/** What a new match may want to know about the evening so far. */
export interface MatchContext {
  /** For content written by the game itself, such as what an AI player says. */
  language: Language;
  /** What this room has already seen in this game, oldest first. Prefer something new. */
  usedContent: readonly string[];
}

export interface GameStep<TState> extends StepEffects {
  state: TState;
}

export interface GameStepResult<TState> extends GameStep<TState> {
  /** The action was refused; `state` is unchanged and this is shown to the player. */
  error?: LocalizedText;
}

/**
 * A game is a pure state machine. The room owns the clock, the sockets and the scores.
 *
 * - States are plain JSON (they are saved to disk) and are never mutated in place.
 * - `applyAction` receives whatever a phone sent: `action.type` is a string, but every other
 *   field is unverified and must be checked before use.
 * - `projectPublic` goes to every screen in the room. Nothing secret may be derivable from it.
 */
export interface GameDefinition<
  TState = unknown,
  TOptions = Record<string, unknown>,
  TPublic = unknown,
  TPrivate = unknown,
  TAction = Record<string, unknown>,
> {
  id: GameId;
  minPlayers: number;
  maxPlayers: number;
  defaultOptions: TOptions;
  createInitialState(
    seats: PlayerSeat[],
    options: TOptions,
    context?: MatchContext,
  ): GameStep<TState>;
  applyAction(
    state: TState,
    actorId: string,
    action: TAction,
    seats: PlayerSeat[],
  ): GameStepResult<TState>;
  projectPublic(state: TState): TPublic;
  /** Only called for players who were dealt into this match. */
  projectPrivate(state: TState, playerId: string): TPrivate;
  computeBotAction(state: TState, botId: string, seats: PlayerSeat[]): TAction | null;
  /** How long AI players think in this state, as [min, max] ms. Default: BOT_PACE_MS. */
  botPaceMs?(state: TState): readonly [number, number];
  onTick?(state: TState, now: number, seats: PlayerSeat[]): GameStep<TState> | null;
  forceSkipCurrent(state: TState, seats: PlayerSeat[]): GameStep<TState>;
  /**
   * Move every absolute timestamp in the state by `deltaMs` after a pause.
   * Implement it when the state holds deadlines other than `phaseDeadline`.
   */
  shiftDeadlines?(state: TState, deltaMs: number): TState;
}

export function shiftGameDeadlines<TState>(
  def: Pick<GameDefinition<TState>, 'shiftDeadlines'>,
  state: TState,
  deltaMs: number,
): TState {
  if (def.shiftDeadlines) return def.shiftDeadlines(state, deltaMs);
  const { phaseDeadline } = state as { phaseDeadline?: number };
  if (typeof phaseDeadline !== 'number') return state;
  return { ...state, phaseDeadline: phaseDeadline + deltaMs };
}
