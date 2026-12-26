import { useEffect, useReducer, useRef } from 'react';
import type { IslesPublicState } from '../../../shared/types/isles.js';

const TICK_MS = 60;

/**
 * What a staged phase shows at this moment. It is read from the server's clock, so every screen
 * shows the same, a pause holds it, and a screen that reconnects joins in the middle.
 */
export function useMoment<T>(
  pub: IslesPublicState,
  staged: IslesPublicState['phase'],
  read: (pub: IslesPublicState) => T,
  same: (a: T, b: T) => boolean = Object.is,
): T {
  const [, show] = useReducer((n: number) => n + 1, 0);
  const now = read(pub);
  const shown = useRef(now);
  shown.current = now;
  useEffect(() => {
    if (pub.phase !== staged) return;
    const timer = setInterval(() => {
      if (!same(read(pub), shown.current)) show();
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [pub, staged, read, same]);
  return now;
}
