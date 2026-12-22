import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';

/** A captain thinks for a long time; the key closes only once the phone has been left alone. */
const COVER_AFTER_MS = 60_000;

const TEXT = {
  hold: { zh: '按住看颜色', en: 'Hold to see' },
  autoCover: { zh: '一分钟没碰手机会自动盖上', en: 'Covers itself after a minute without a touch' },
};

export interface KeyCover {
  open: boolean;
  keptOpen: boolean;
  hold: (on: boolean) => void;
  keep: (on: boolean) => void;
}

export function useKeyCover(): KeyCover {
  const [holding, hold] = useState(false);
  const [keptOpen, keep] = useState(false);
  const open = holding || keptOpen;

  useEffect(() => {
    if (open) soundEngine.playSfx('cardFlip');
  }, [open]);

  useEffect(() => {
    const cover = () => {
      hold(false);
      keep(false);
    };
    const onHide = () => document.visibilityState === 'hidden' && cover();
    document.addEventListener('visibilitychange', onHide);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const restart = () => {
      clearTimeout(timer);
      if (keptOpen) timer = setTimeout(cover, COVER_AFTER_MS);
    };
    restart();
    document.addEventListener('pointerdown', restart);
    document.addEventListener('input', restart);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
      document.removeEventListener('pointerdown', restart);
      document.removeEventListener('input', restart);
    };
  }, [keptOpen]);

  return { open, keptOpen, hold, keep };
}

/** The buttons stay clear of the right edge, where the reactions button floats. */
export const KeyControls: React.FC<{ cover: KeyCover }> = ({ cover }) => {
  const { t, pick } = useI18n();
  const release = () => cover.hold(false);
  return (
    <div className="pr-14">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={cover.open}
          onPointerDown={() => cover.hold(true)}
          onPointerUp={release}
          onPointerLeave={release}
          onPointerCancel={release}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && cover.hold(true)}
          onKeyUp={release}
          onBlur={release}
          style={{ WebkitTouchCallout: 'none' }}
          className="btn-ghost flex min-h-11 touch-none items-center justify-center gap-1.5 px-1 text-sm whitespace-nowrap select-none"
        >
          <Eye className="h-4 w-4 text-gold" />
          {pick(TEXT.hold)}
        </button>
        <button
          type="button"
          onClick={() => cover.keep(!cover.keptOpen)}
          className="btn-ghost flex min-h-11 items-center justify-center gap-1.5 px-1 text-sm whitespace-nowrap"
        >
          {cover.keptOpen ? <EyeOff className="h-4 w-4 text-gold" /> : <Eye className="h-4 w-4 text-gold" />}
          {t(cover.keptOpen ? 'coverAgain' : 'keepOpen')}
        </button>
      </div>
      <p className="mt-1 text-2xs text-slate-400">{pick(TEXT.autoCover)}</p>
    </div>
  );
};
