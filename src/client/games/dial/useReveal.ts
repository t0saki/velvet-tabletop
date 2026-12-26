import { useEffect, useReducer, useRef } from 'react';
import { dialRevealTimeline, type DialPublicState } from '../../../shared/types/dial.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

const FRAME_MS = 33;
const SWING_MS = 550;

export interface RevealStage {
  /** The hint makes room for the needles, from 0 to 1. */
  cleared: number;
  /** How far each needle has come, in the order of the round: 0 is still at rest, 1 in place. */
  swing: number[];
  /** How much of the window is still covered. */
  lid: number;
}

/** Comes in fast and settles after going a little too far. */
const swingAt = (t: number) => 1 - (1 - t) ** 2 * Math.cos(t * Math.PI * 1.5);
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const part = (elapsed: number, length: number) => Math.max(0, Math.min(1, elapsed / length));

function stageAt({ phase, phaseDeadline, history }: DialPublicState): RevealStage {
  const needles = history.at(-1)?.needles ?? [];
  if (phase === 'hint' || phase === 'guess') return { cleared: 0, swing: [], lid: 1 };
  if (phase !== 'reveal' || !phaseDeadline) return { cleared: 1, swing: needles.map(() => 1), lid: 0 };
  const { leadMs, stepMs, opensAtMs, openMs, totalMs } = dialRevealTimeline(needles.length);
  const elapsed = totalMs - remainingMs(phaseDeadline);
  return {
    cleared: easeInOut(part(elapsed, leadMs)),
    swing: needles.map((_, i) => swingAt(part(elapsed - leadMs - i * stepMs, SWING_MS))),
    lid: 1 - easeInOut(part(elapsed - opensAtMs, openMs)),
  };
}

/**
 * Follows the server's clock, so every screen swings the same needle at the same moment, a pause
 * holds it, and a screen that reconnects joins in the middle.
 */
export function useReveal(pub: DialPublicState, audible: boolean): RevealStage {
  const [, nextFrame] = useReducer((frame: number) => frame + 1, 0);
  const isRunning = pub.phase === 'reveal';
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(nextFrame, FRAME_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  const stage = stageAt(pub);
  const landed = stage.swing.filter((swing) => swing > 0).length;
  const isOpening = stage.lid < 1;
  const heard = useRef({ landed, isOpening });
  useEffect(() => {
    const before = heard.current;
    heard.current = { landed, isOpening };
    if (!isRunning || !audible) return;
    if (landed > before.landed) soundEngine.playSfx('cardSlide');
    if (isOpening && !before.isOpening) soundEngine.playSfx('revealDrum');
  }, [landed, isOpening, isRunning, audible]);

  return stage;
}
