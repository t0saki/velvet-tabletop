import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { remainingMs } from '../lib/clock.js';

/** Whole seconds until a server deadline, or null when there is none. Freezes while paused. */
export function useSecondsLeft(deadline: number | undefined): number | null {
  const [secs, setSecs] = useState<number | null>(null);
  useEffect(() => {
    if (!deadline) {
      setSecs(null);
      return;
    }
    const update = () => setSecs(Math.ceil(remainingMs(deadline) / 1000));
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [deadline]);
  return secs;
}

export const CountdownPill: React.FC<{
  deadline?: number;
  paused?: boolean;
  /** For the TV. */
  big?: boolean;
}> = ({
  deadline,
  paused,
  big,
}) => {
  const secs = useSecondsLeft(deadline);
  if (secs === null) return null;
  const look = paused
    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
    : secs <= 5
      ? 'animate-pulse border-rose-500/70 bg-rose-500/20 text-rose-200'
      : 'border-gold/40 bg-gold/10 text-gold-soft';
  return (
    <span
      role="timer"
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border font-bold tabular-nums ${big ? 'px-5 py-2 text-xl' : 'px-3 py-1 text-xs'} ${look}`}
    >
      <Clock className={big ? 'h-6 w-6' : 'h-3.5 w-3.5'} />
      {secs}s
    </span>
  );
};
