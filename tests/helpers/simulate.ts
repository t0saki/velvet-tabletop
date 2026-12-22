import { vi } from 'vitest';
import type { GameDefinition, GameStep } from '../../src/server/games/engine.js';
import { seedRandom } from '../../src/server/lib/random.js';
import type { PlayerSeat } from '../../src/shared/types.js';

export function makeSeats(count: number): PlayerSeat[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    seatIndex: i,
    name: `Player ${i + 1}`,
    avatarId: 'lion',
    isHost: i === 0,
    isBot: true,
    ready: true,
    connected: true,
    score: 0,
  }));
}

export interface SimulationResult<TState> {
  state: TState;
  scores: Record<string, number>;
  steps: number;
  /** Virtual time the match took. */
  ms: number;
}

/**
 * Plays a whole match with AI in every seat, on a virtual clock. The same seed gives the same
 * match. `onStep` sees every state and is the place for invariants.
 *
 * `absent` seats never act, as if the player had put the phone down: the clock must carry them.
 */
export function simulate<TState extends { phase: string }>(
  def: GameDefinition<TState, any, any, any, any>,
  {
    players,
    seed,
    options = {},
    absent = [],
    maxSteps = 20_000,
    onStep,
  }: {
    players: number;
    seed: number;
    options?: Record<string, unknown>;
    absent?: string[];
    maxSteps?: number;
    onStep?: (state: TState, step: GameStep<TState>) => void;
  },
): SimulationResult<TState> {
  const restore = seedRandom(seed);
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
  try {
    const seats = makeSeats(players);
    const scores: Record<string, number> = {};
    const start = Date.now();
    let steps = 0;
    let step: GameStep<TState> = def.createInitialState(seats, { ...def.defaultOptions, ...options });
    const take = (next: GameStep<TState>) => {
      step = next;
      steps += 1;
      for (const [id, d] of Object.entries(next.scoreDeltas ?? {})) scores[id] = (scores[id] ?? 0) + d;
      onStep?.(next.state, next);
    };
    take(step);
    let idle = 0;
    while (step.state.phase !== 'game_over') {
      if (steps > maxSteps) throw new Error(`no end after ${steps} steps, phase ${step.state.phase}`);
      vi.setSystemTime(Date.now() + 1_000);
      const ticked = def.onTick?.(step.state, Date.now(), seats);
      if (ticked) {
        take(ticked);
        idle = 0;
        continue;
      }
      let acted = false;
      for (const seat of seats) {
        if (absent.includes(seat.id)) continue;
        const action = def.computeBotAction(step.state, seat.id, seats);
        if (!action) continue;
        const next = def.applyAction(step.state, seat.id, action, seats);
        if (next.error) {
          throw new Error(`AI ${seat.id} made an illegal move in ${step.state.phase}: ${JSON.stringify(action)} (${next.error.en})`);
        }
        take(next);
        acted = true;
        break;
      }
      idle = acted ? 0 : idle + 1;
      if (idle > 1_200) throw new Error(`stuck in ${step.state.phase} for 20 minutes`);
    }
    return { state: step.state, scores, steps, ms: Date.now() - start };
  } finally {
    vi.useRealTimers();
    restore();
  }
}
