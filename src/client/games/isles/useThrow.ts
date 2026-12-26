import { ISLES_THROW, throwMs, type IslesPublicState } from '../../../shared/types/isles.js';
import { remainingMs } from '../../lib/clock.js';
import { useMoment } from './useMoment.js';

export interface ThrowView {
  /** 'tumble': nobody knows yet. 'light': the producing hexes light up. 'fly': the resources travel. */
  stage: 'tumble' | 'light' | 'fly' | null;
  /** What the dice show at this moment; null before the first throw. */
  dice: [number, number] | null;
}

const spin = (tick: number, offset: number) => ((tick * 7 + offset * 3) % 6) + 1;

function readThrow(pub: IslesPublicState): ThrowView {
  const dice = pub.throw?.dice ?? null;
  if (pub.phase !== 'rolled' || !pub.throw || !pub.phaseDeadline) return { stage: null, dice };
  const elapsed = throwMs(pub.throw) - remainingMs(pub.phaseDeadline);
  if (elapsed < ISLES_THROW.tumbleMs) {
    const tick = Math.floor(Math.max(0, elapsed) / 90);
    return { stage: 'tumble', dice: [spin(tick, 1), spin(tick, 2)] };
  }
  return { stage: elapsed < ISLES_THROW.tumbleMs + ISLES_THROW.lightMs ? 'light' : 'fly', dice };
}

const same = (a: ThrowView, b: ThrowView) => a.stage === b.stage && a.dice?.join() === b.dice?.join();

export const useThrow = (pub: IslesPublicState): ThrowView => useMoment(pub, 'rolled', readThrow, same);
