import { useEffect, useRef, useState } from 'react';
import { showTimeline, type OnewordPublicState } from '../../../shared/types/oneword.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

const TICK_MS = 80;

function placedAt({ phase, phaseDeadline, table }: OnewordPublicState): number {
  if (phase !== 'show' || !phaseDeadline) return table.length;
  const { leadMs, stepMs, totalMs } = showTimeline(table.length);
  const elapsed = totalMs - remainingMs(phaseDeadline) - leadMs;
  return Math.max(0, Math.min(table.length, Math.floor(elapsed / stepMs) + 1));
}

/**
 * How many clue cards are on the table by now. It follows the server's clock: all screens show
 * the same card at the same moment, and one that reconnects joins in the middle.
 */
export function usePlacedCards(pub: OnewordPublicState, audible: boolean): number {
  const [placed, setPlaced] = useState(() => placedAt(pub));
  const running = pub.phase === 'show';

  useEffect(() => {
    const update = () => setPlaced(placedAt(pub));
    update();
    if (!running) return;
    const timer = setInterval(update, TICK_MS);
    return () => clearInterval(timer);
  }, [pub, running]);

  const heard = useRef(placed);
  useEffect(() => {
    const isNew = placed > heard.current;
    heard.current = placed;
    if (running && audible && isNew) soundEngine.playSfx(pub.table[placed - 1]?.text ? 'cardSlide' : 'cardFlip');
  }, [placed, running, audible, pub.table]);

  // The effect above runs after paint; never show an older count together with a newer phase.
  return running ? placed : placedAt(pub);
}
