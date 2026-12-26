import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine.js';
import { useI18n } from '../i18n/useI18n.js';

/** Flips on its own after this long, for people who put the phone down face up. */
const AUTO_COVER_MS = 30_000;

/**
 * Hold to see, let go to hide: keeps the neighbours from reading a role or a hand.
 * It covers itself when the screen locks or after half a minute.
 *
 * The covered side looks the same for everybody. The contents, their height and `accentColor`
 * are only on the page while the card is open; `subtitle` is always visible, so it must never
 * depend on a secret.
 */
export const PrivacyPeekCard: React.FC<{
  title: string;
  subtitle?: string;
  accentColor?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, accentColor = '#d4af37', children }) => {
  const { t } = useI18n();
  const [holding, setHolding] = useState(false);
  const [keptOpen, setKeptOpen] = useState(false);
  const open = holding || keptOpen;
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open && !wasOpen.current) soundEngine.playSfx('cardFlip');
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    const cover = () => {
      setHolding(false);
      setKeptOpen(false);
    };
    const onHide = () => document.visibilityState === 'hidden' && cover();
    document.addEventListener('visibilitychange', onHide);
    const timer = keptOpen ? setTimeout(cover, AUTO_COVER_MS) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      clearTimeout(timer);
    };
  }, [keptOpen]);

  const hold = (on: boolean) => () => setHolding(on);

  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={0}
        aria-pressed={open}
        aria-label={t('holdToPeek')}
        onPointerDown={hold(true)}
        onPointerUp={hold(false)}
        onPointerLeave={hold(false)}
        onPointerCancel={hold(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') setHolding(true);
        }}
        onKeyUp={hold(false)}
        onBlur={hold(false)}
        className="perspective-1000 relative w-full cursor-pointer touch-none select-none"
        style={{ WebkitTouchCallout: 'none' }}
      >
        <div
          className={`preserve-3d grid w-full transition-transform duration-200 ${open ? 'rotate-y-180' : ''}`}
        >
          <div
            className="backface-hidden col-start-1 row-start-1 flex min-h-36 flex-col items-center justify-center rounded-2xl border border-gold/40 bg-panel p-4 text-center shadow-xl"
          >
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-gold bg-black/40 text-gold">
              <Lock className="h-5 w-5" />
            </div>
            <p className="text-base font-bold text-ivory">{t('holdToPeek')}</p>
            <p className="mt-1 text-xs text-slate-400">{subtitle || t('releaseToHide')}</p>
          </div>
          {open && (
            <div
              className="backface-hidden rotate-y-180 col-start-1 row-start-1 flex min-h-36 flex-col rounded-2xl border bg-panel-raised p-4 shadow-2xl"
              style={{ borderColor: accentColor }}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-bold" style={{ color: accentColor }}>
                  {title}
                </span>
                <Eye className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="my-auto py-2">{children}</div>
            </div>
          )}
        </div>
      </div>
      <div className="mt-1 flex justify-end">
        <button
          type="button"
          onClick={() => setKeptOpen(!keptOpen)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs text-slate-400 hover:bg-white/10"
        >
          {keptOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {keptOpen ? t('coverAgain') : t('keepOpen')}
        </button>
      </div>
    </div>
  );
};
