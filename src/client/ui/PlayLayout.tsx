import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine.js';
import { CountdownPill } from '../components/CountdownPill.js';
import { useI18n } from '../i18n/useI18n.js';

/**
 * A phone during a match: the table scrolls, and what this player has to do right now stays
 * within reach of the thumb, together with the clock that is running.
 *
 * The dock is visible to anyone sitting next to the player. Never let its text, colour or
 * number of buttons depend on a secret; put those inside a PrivacyPeekCard.
 */
export const PhonePlay: React.FC<{
  /** One line: what to do, or who the table is waiting for. */
  prompt: React.ReactNode;
  /** It is this player's move: highlights the dock and gives a short buzz when it starts. */
  myTurn?: boolean;
  deadline?: number;
  paused?: boolean;
  /** Buttons for the current decision. Leave out when there is nothing to decide. */
  controls?: React.ReactNode;
  children: React.ReactNode;
}> = ({ prompt, myTurn = false, deadline, paused = false, controls, children }) => {
  const { t } = useI18n();
  const dock = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const el = dock.current;
    if (!el) return;
    const measure = () => root.style.setProperty('--dock-h', `${el.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--dock-h');
    };
  }, []);

  useEffect(() => {
    if (myTurn && !paused) soundEngine.haptic(40);
  }, [myTurn, paused]);

  return (
    <>
      <div
        className="mx-auto max-w-2xl space-y-3 px-3 pt-3"
        style={{ paddingBottom: 'calc(var(--dock-h, 6rem) + 1rem)' }}
      >
        {children}
      </div>
      <div
        ref={dock}
        className={`safe-bottom fixed inset-x-0 bottom-0 z-30 border-t bg-ink/95 px-3 pt-2.5 backdrop-blur-md ${
          myTurn ? 'border-gold shadow-[0_-12px_32px_-12px_rgb(212_175_55/0.45)]' : 'border-white/10'
        }`}
      >
        <div className="mx-auto max-w-2xl">
          <div className="flex min-h-9 items-center justify-between gap-3" aria-live="polite">
            <div
              className={`min-w-0 flex-1 text-sm font-bold ${myTurn ? 'text-gold-soft' : 'text-slate-300'}`}
            >
              {paused ? t('pausedBanner') : prompt}
            </div>
            <CountdownPill deadline={deadline} paused={paused} />
          </div>
          {controls && (
            <div className={`mt-2 ${paused ? 'opacity-40' : ''}`} inert={paused}>
              {controls}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

/**
 * The TV during a match: exactly one screen, nothing to scroll. The root font size already
 * follows the screen (1rem is 24px at 1920x1080), so lay this out in rem and let the middle flex.
 */
export const TvPlay: React.FC<{
  title: React.ReactNode;
  /** What is happening now, readable from the sofa. */
  headline: React.ReactNode;
  deadline?: number;
  paused?: boolean;
  children: React.ReactNode;
}> = ({ title, headline, deadline, paused, children }) => (
  <div className="flex h-full min-h-0 flex-col gap-4 px-8 pt-4 pb-6">
    <div className="flex items-center gap-6">
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-bold text-gold">{title}</div>
        <div className="title-display text-3xl leading-tight text-ivory" aria-live="polite">
          {headline}
        </div>
      </div>
      <CountdownPill deadline={deadline} paused={paused} big />
    </div>
    <div className="min-h-0 flex-1">{children}</div>
  </div>
);
