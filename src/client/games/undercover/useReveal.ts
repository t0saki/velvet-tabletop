import { useEffect, useReducer, useRef } from 'react';
import {
  ELIMINATION,
  GUESS_REVEAL,
  ballotTimeline,
  type UndercoverPublicState,
} from '../../../shared/types/undercover.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

export interface Reveal {
  /** How many ballots of the latest vote are open. */
  opened: number;
  /** All ballots are open: the outcome may be announced. */
  counted: boolean;
  /** The role card, or the answer to the Blank's guess, is face up. */
  flipped: boolean;
}

function revealAt(pub: UndercoverPublicState): Reveal {
  const left = pub.phaseDeadline ? remainingMs(pub.phaseDeadline) : 0;
  const ballots = Object.keys(pub.ballots.at(-1)?.votes ?? {}).length;
  if (pub.phase === 'vote_reveal') {
    const { leadMs, stepMs, totalMs } = ballotTimeline(ballots);
    const elapsed = totalMs - left - leadMs;
    return {
      opened: Math.max(0, Math.min(ballots, Math.floor(elapsed / stepMs) + 1)),
      counted: elapsed >= ballots * stepMs,
      flipped: false,
    };
  }
  const flip = { elimination_reveal: ELIMINATION, guess_reveal: GUESS_REVEAL }[pub.phase as string];
  return { opened: ballots, counted: true, flipped: !flip || flip.totalMs - left >= flip.flipMs };
}

/**
 * Read from the server's clock, never from a timer of our own: every screen opens the same ballot
 * at the same moment, and a repaint, a pause or a reload cannot start it over.
 */
export function useReveal(pub: UndercoverPublicState, audible: boolean): Reveal {
  const [, repaint] = useReducer((n: number) => n + 1, 0);
  const running = ['vote_reveal', 'elimination_reveal', 'guess_reveal'].includes(pub.phase);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(repaint, 100);
    return () => clearInterval(timer);
  }, [running]);

  const reveal = revealAt(pub);
  const { opened, flipped } = reveal;
  const heard = useRef({ opened, flipped });
  useEffect(() => {
    const before = heard.current;
    heard.current = { opened, flipped };
    if (!running || !audible) return;
    if (opened > before.opened) soundEngine.playSfx('chipClink');
    if (flipped && !before.flipped) soundEngine.playSfx('cardFlip');
  }, [running, audible, opened, flipped]);

  return reveal;
}
