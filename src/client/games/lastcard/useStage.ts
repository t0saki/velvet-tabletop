import { useEffect, useReducer, useRef, useState } from 'react';
import {
  lastcardCountOrder,
  lastcardCountTimeline,
  type LastcardEvent,
  type LastcardPublicState,
} from '../../../shared/types/lastcard.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { remainingMs } from '../../lib/clock.js';

/** How long the signs of an event stay on the table. */
const EVENT_MS = 1_900;
const TICK_MS = 80;

/**
 * What has happened within the last two seconds of the server's clock. A screen that connects
 * later or draws again for another reason does not play it a second time.
 */
export function useFreshEvents(events: LastcardEvent[]): LastcardEvent[] {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const left = (e: LastcardEvent) => remainingMs(e.at + EVENT_MS);
  const fresh = events.filter((e) => left(e) > 0);
  const next = fresh.length > 0 ? Math.min(...fresh.map(left)) : null;
  useEffect(() => {
    if (next === null) return;
    // Not too often: during a pause the time left does not get shorter
    const timer = setTimeout(refresh, Math.max(next + 20, 100));
    return () => clearTimeout(timer);
  });
  return fresh;
}

/** How many hands are open so far, following the server's clock on every screen. The winner's is from the start. */
function countedAt({ phase, result, phaseDeadline }: LastcardPublicState): number {
  if (!result) return 0;
  const players = Object.keys(result.points).length;
  if (phase !== 'deal_end' || !phaseDeadline) return players;
  const { leadMs, stepMs, suspenseMs, totalMs } = lastcardCountTimeline(players);
  const elapsed = totalMs - remainingMs(phaseDeadline) - leadMs;
  if (elapsed < 0) return Number(result.winnerId !== null);
  if (elapsed >= stepMs * (players - 1) + suspenseMs) return players;
  return Math.min(players - 1, Math.floor(elapsed / stepMs) + 1);
}

export interface CountStage {
  /** The hands that have been turned up so far. */
  open: ReadonlySet<string>;
  done: boolean;
}

export function useCount(pub: LastcardPublicState, audible: boolean): CountStage {
  const running = pub.phase === 'deal_end';
  const [counted, setCounted] = useState(() => countedAt(pub));
  useEffect(() => {
    const update = () => setCounted(countedAt(pub));
    update();
    if (!running) return;
    const timer = setInterval(update, TICK_MS);
    return () => clearInterval(timer);
  }, [pub, running]);

  const players = pub.seatOrder.length;
  const heard = useRef(counted);
  useEffect(() => {
    const before = heard.current;
    heard.current = counted;
    if (running && audible && counted > before) soundEngine.playSfx(counted === players ? 'gavelBang' : 'cardFlip');
  }, [counted, running, audible, players]);

  // The effect above runs after paint; never show an older count together with a newer deal
  const shown = running ? Math.min(counted, countedAt(pub)) : countedAt(pub);
  const order = pub.result ? lastcardCountOrder(pub.result) : [];
  return { open: new Set(order.slice(0, shown)), done: shown >= players };
}
