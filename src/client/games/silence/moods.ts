import { useEffect, useState } from 'react';
import { SILENCE_RESTLESS_MS, type SilencePublicState } from '../../../shared/types/silence.js';
import { useSecondsLeft } from '../../components/CountdownPill.js';
import { serverNow } from '../../lib/clock.js';

/** Whether the table has been silent for so long that the lowest card will soon go down by itself. */
export function useRestless({ phase, quietSince }: SilencePublicState): boolean {
  return useSecondsLeft(phase === 'play' ? quietSince + SILENCE_RESTLESS_MS : undefined) === 0;
}

const DELIGHT_MS = 3_500;

/** Whether the last card made a pair with somebody else's, and landed only a moment ago. */
export function useDelight({ phase, pair, quietSince }: SilencePublicState): boolean {
  const until = phase === 'play' && pair ? quietSince + DELIGHT_MS : 0;
  const [isOver, setIsOver] = useState(true);
  useEffect(() => {
    const left = until - serverNow();
    setIsOver(left <= 0);
    if (left <= 0) return;
    const timer = setTimeout(() => setIsOver(true), left);
    return () => clearTimeout(timer);
  }, [until]);
  return until > 0 && !isOver;
}
