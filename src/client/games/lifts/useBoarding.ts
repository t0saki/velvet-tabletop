import { useEffect, useRef, useState } from 'react';
import {
  LIFTS_PAY_AT_MS,
  LIFTS_PICK_MS,
  LIFTS_SHAKE_AT_MS,
  liftsAfter,
  liftsFines,
  liftsTotal,
  liftsTurningUp,
  type LiftsPublicState,
  type LiftsStep,
} from '../../../shared/types/lifts.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

const TICK_MS = 50;

/** Where the show is: a card walks in, and if it is one too many the lift shakes and its player pays. */
interface Moment {
  round: number;
  /** How many of this turn's cards lie face up, lowest first. */
  turnedUp: number;
  /** The step in progress or just finished; -1 before the first. */
  step: number;
  stage: 'walk' | 'shake' | 'pay';
}

function momentAt(pub: LiftsPublicState): Moment {
  const { phase, round, played, steps, phaseDeadline } = pub;
  if (phase !== 'pick_lift' && phase !== 'boarding') return { round, turnedUp: 0, step: -1, stage: 'walk' };
  const elapsed = (phase === 'boarding' ? pub.boardingMs : LIFTS_PICK_MS) - remainingMs(phaseDeadline ?? 0);
  // After a choice of lift the cards already lie face up
  const { firstMs, everyMs } = liftsTurningUp(played.length);
  const turnedUp =
    steps[0]?.kind === 'empty'
      ? played.length
      : Math.min(played.length, Math.max(0, Math.floor((elapsed - firstMs) / everyMs) + 1));
  const step = steps.filter((s) => s.atMs <= elapsed).length - 1;
  if (step < 0 || steps[step].kind === 'join') return { round, turnedUp, step, stage: 'walk' };
  const since = elapsed - steps[step].atMs;
  const stage = since < LIFTS_SHAKE_AT_MS ? 'walk' : since < LIFTS_PAY_AT_MS ? 'shake' : 'pay';
  return { round, turnedUp, step, stage };
}

export interface Boarding extends Moment {
  /** The step in progress or just finished. */
  current: LiftsStep | null;
  /** The lifts as they are at this moment. */
  lifts: number[][];
  /** Who is squeezing into which lift without a place in it. */
  squeezing: LiftsStep | null;
  /** What the player of a finished step paid, 0 for nothing. Missing while the card still waits. */
  paid: Record<string, number>;
  totalOf: (playerId: string) => number;
}

/**
 * Follows the server's clock, so every screen shows the same card at the same moment, a pause
 * holds it, and a screen that reconnects joins in the middle.
 */
export function useBoarding(pub: LiftsPublicState, audible: boolean): Boarding {
  const [stored, setMoment] = useState(() => momentAt(pub));
  const running = pub.phase === 'boarding' || pub.phase === 'pick_lift';

  useEffect(() => {
    const update = () => {
      const next = momentAt(pub);
      setMoment((now) =>
        now.round === next.round && now.turnedUp === next.turnedUp && now.step === next.step && now.stage === next.stage
          ? now
          : next,
      );
    };
    update();
    if (!running) return;
    const timer = setInterval(update, TICK_MS);
    return () => clearInterval(timer);
  }, [pub, running]);

  const heard = useRef(stored);
  useEffect(() => {
    const before = heard.current;
    heard.current = stored;
    if (!running || !audible) return;
    if (stored.turnedUp > before.turnedUp) soundEngine.playSfx('cardFlip');
    if (stored.step > before.step) soundEngine.playSfx('cardSlide');
    if (stored.stage === before.stage) return;
    if (stored.stage === 'shake') {
      soundEngine.playSfx('gavelBang');
      soundEngine.playSfx('chipClink');
    }
    if (stored.stage === 'pay') soundEngine.playSfx('cashRegister');
  }, [stored, running, audible]);

  // The effects run after paint; never show an older moment together with a newer turn.
  return stagedAt(pub, running && stored.round === pub.round ? stored : momentAt(pub));
}

function stagedAt(pub: LiftsPublicState, moment: Moment): Boarding {
  const { step, stage } = moment;
  const current = pub.steps[step] ?? null;
  const squeezing = current && current.kind !== 'join' && stage !== 'pay' ? current : null;
  const done = pub.steps.slice(0, squeezing ? step : step + 1);
  const paid = Object.fromEntries(done.map((s) => [s.playerId, liftsFines(s.paid)]));
  return {
    ...moment,
    current,
    lifts: liftsAfter(pub.lifts, done),
    squeezing,
    paid,
    totalOf: (id) => liftsTotal(pub.fines, id) + (paid[id] ?? 0),
  };
}
