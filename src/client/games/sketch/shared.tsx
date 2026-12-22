import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { isVoter, type SketchEntry, type SketchPrivateState, type SketchPublicState } from '../../../shared/types/sketch.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { remainingMs, serverNow } from '../../lib/clock.js';
import { Face } from '../../ui/Face.js';
import type { GameViewProps } from '../viewProps.js';
import { T } from './text.js';

export type SketchProps = GameViewProps<SketchPublicState, SketchPrivateState>;

/**
 * A phone screen that never scrolls: everything between the room header and the bottom edge,
 * or the keyboard while it is open.
 */
export const FullScreen: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const header = document.querySelector('header');
    const view = window.visualViewport;
    const measure = () => {
      const shift = view?.offsetTop ?? 0;
      const top = Math.max(header?.offsetHeight ?? 0, shift);
      setArea({ top, height: shift + (view?.height ?? window.innerHeight) - top });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header);
    view?.addEventListener('resize', measure);
    view?.addEventListener('scroll', measure);
    return () => {
      observer.disconnect();
      view?.removeEventListener('resize', measure);
      view?.removeEventListener('scroll', measure);
    };
  }, []);

  return (
    <div
      className="fixed inset-x-0 z-20 flex flex-col overflow-hidden px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      style={area ?? { top: 0, height: '100%', visibility: 'hidden' }}
    >
      {children}
    </div>
  );
};

const DOUBLE_TAP_MS = 400;

/**
 * The second half of a double tap lands on whatever has just replaced the button: it would take
 * back what was handed in, or skip a page. So a new screen ignores taps for a moment.
 */
export const TapGuard: React.FC<{ screen: string; children: React.ReactNode }> = ({ screen, children }) => {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, [screen]);
  return (
    <div
      onClickCapture={(e) => {
        if (e.timeStamp - shownAt.current < DOUBLE_TAP_MS) e.stopPropagation();
      }}
    >
      {children}
    </div>
  );
};

/** Longer than the server waits after zero: whoever still sees the round then is offline. */
const GIVE_UP_MS = 4_000;

/** While the time is up and the server still waits, try to hand in, again if it did not work. */
export function useAtDeadline(deadline: number | undefined, paused: boolean, handIn: () => void): void {
  const latest = useRef(handIn);
  latest.current = handIn;
  useEffect(() => {
    if (!deadline || paused) return;
    let next = 0;
    const timer = setInterval(() => {
      if (remainingMs(deadline) > 0 || Date.now() < next || serverNow() > deadline + GIVE_UP_MS) return;
      next = Date.now() + 1_000;
      latest.current();
    }, 100);
    return () => clearInterval(timer);
  }, [deadline, paused]);
}

/** Who is done and who is still at it. */
export const Progress: React.FC<{ seats: PlayerSeat[]; playerIds: string[]; doneIds: string[]; onlyVoters?: boolean }> = ({
  seats,
  playerIds,
  doneIds,
  onlyVoters,
}) => (
  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    {seats
      .filter((s) => playerIds.includes(s.id) && (isVoter(s) || !onlyVoters))
      .map((s) => {
        const done = doneIds.includes(s.id);
        return (
          <li
            key={s.id}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${done ? 'border-gold/40 bg-gold/10' : 'border-white/10 bg-black/25'}`}
          >
            <Face seat={s} className="h-7 w-7" />
            <span className="min-w-0 flex-1 truncate text-sm text-ivory">{s.name}</span>
            {done && <Check aria-hidden className="h-4 w-4 text-gold-soft" />}
          </li>
        );
      })}
  </ul>
);

/** A sentence or a drawing, as large as its place allows. */
export const Work: React.FC<{ entry: Pick<SketchEntry, 'text' | 'image'>; alt: string; className?: string; textClass?: string }> = ({
  entry,
  alt,
  className = '',
  textClass = 'text-xl',
}) => {
  const { pick } = useI18n();
  if (entry.image) {
    return <img src={entry.image} alt={alt} className={`aspect-[4/3] rounded-xl bg-white object-contain ${className}`} />;
  }
  return (
    <p className={`title-display text-balance break-words ${entry.text ? 'text-ivory' : 'text-slate-400'} ${textClass}`}>
      {entry.text ?? pick(T.noGuess)}
    </p>
  );
};
