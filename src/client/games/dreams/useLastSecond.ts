import { useEffect, useRef } from 'react';
import { useSecondsLeft } from '../../components/CountdownPill.js';

/** Runs `act` once when one second is left, so that work in progress is not lost to the clock. */
export function useLastSecond(deadline: number | undefined, act: () => void): void {
  const isLastSecond = (useSecondsLeft(deadline) ?? Infinity) <= 1;
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    if (isLastSecond) latest.current();
  }, [isLastSecond]);
}
