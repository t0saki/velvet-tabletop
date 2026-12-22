import { useEffect, useRef, useState } from 'react';
import { countMatches, revealTimeline, type LiarsdicePublicState } from '../../../shared/types/liarsdice.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

const TICK_MS = 60;
/** Within one lifted cup the matching dice are counted one after the other. */
const COUNT_DELAY_MS = 180;
const COUNT_EVERY_MS = 90;

interface RevealStage {
  /** How many cups are up, in reveal order. */
  lifted: number;
  /** Matching dice counted so far. */
  counted: number;
}

function stageAt(pub: LiarsdicePublicState): RevealStage {
  const { reveal, onesWild } = pub;
  if (!reveal) return { lifted: 0, counted: 0 };
  const all = { lifted: reveal.order.length, counted: reveal.matches };
  if (pub.phase !== 'reveal' || !pub.phaseDeadline) return all;
  const { leadMs, stepMs, totalMs } = revealTimeline(reveal.order.length);
  const elapsed = totalMs - remainingMs(pub.phaseDeadline) - leadMs;
  if (elapsed < 0) return { lifted: 0, counted: 0 };
  const lifted = Math.min(all.lifted, Math.floor(elapsed / stepMs) + 1);
  const matches = reveal.order
    .slice(0, lifted)
    .map((id) => countMatches(reveal.dice[id], reveal.bid.face, onesWild));
  const current = matches.pop() ?? 0;
  const sinceLift = elapsed - (lifted - 1) * stepMs;
  const shown = Math.max(0, Math.floor((sinceLift - COUNT_DELAY_MS) / COUNT_EVERY_MS) + 1);
  return { lifted, counted: matches.reduce((a, b) => a + b, 0) + Math.min(current, shown) };
}

/**
 * Follows the server's clock, so every screen lifts the same cup at the same moment, a pause
 * holds it, and a screen that reconnects joins in the middle.
 */
export function useReveal(pub: LiarsdicePublicState, audible: boolean): RevealStage {
  const [stage, setStage] = useState(() => stageAt(pub));
  const running = pub.phase === 'reveal';

  useEffect(() => {
    const update = () => {
      const next = stageAt(pub);
      setStage((now) => (now.lifted === next.lifted && now.counted === next.counted ? now : next));
    };
    update();
    if (!running) return;
    const timer = setInterval(update, TICK_MS);
    return () => clearInterval(timer);
  }, [pub, running]);

  const heard = useRef(stage);
  useEffect(() => {
    const before = heard.current;
    heard.current = stage;
    if (!running || !audible) return;
    if (stage.lifted > before.lifted) soundEngine.playSfx('cardSlide');
    if (stage.counted > before.counted) soundEngine.playSfx('tick');
  }, [stage, running, audible]);

  // The effect above runs after paint; never show an older stage together with a newer phase.
  return running ? stage : stageAt(pub);
}
