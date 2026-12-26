import React, { useEffect, useRef, useState } from 'react';
import { Smile, X } from 'lucide-react';
import { REACTION_EMOJIS } from '../../shared/catalog.js';
import { useI18n } from '../i18n/useI18n.js';
import type { EmojiReaction } from '../../shared/types.js';

/** Long enough to send three in a row, short enough not to hide the scores for long. */
const CLOSE_AFTER_MS = 1_500;

/** Lives in the header; open, it covers a corner of the table until you stop sending. */
export const EmojiReactionBar: React.FC<{ onSend: (emoji: string) => void }> = ({ onSend }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      clearTimeout(closing.current);
    };
  }, [open]);

  const react = (emoji: string) => {
    onSend(emoji);
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setOpen(false), CLOSE_AFTER_MS);
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-label={t('reactions')}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-gold-soft"
      >
        {open ? <X className="h-4 w-4" /> : <Smile className="h-4 w-4" />}
      </button>
      {open && (
        <div className="absolute top-full right-0 mt-3 grid w-max grid-cols-4 gap-1 rounded-2xl border border-white/15 bg-panel p-1.5 shadow-2xl">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={emoji}
              onClick={() => react(emoji)}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-2xl active:scale-90"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const FloatingReactions: React.FC<{ reactions: EmojiReaction[] }> = ({ reactions }) => (
  <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-24 z-40 h-0">
    {reactions.map((r) => (
      <div
        key={r.id}
        className="animate-float-up absolute bottom-0 flex flex-col items-center"
        // Spread by sender so simultaneous reactions do not stack.
        style={{ left: `${8 + (((r.seatIndex + 1) * 37 + parseInt(r.id.slice(0, 2), 16)) % 80)}%` }}
      >
        <span className="text-4xl drop-shadow-lg">{r.emoji}</span>
        <span className="mt-1 rounded-full bg-black/70 px-2 py-0.5 text-2xs font-bold text-gold-soft">
          {r.playerName}
        </span>
      </div>
    ))}
  </div>
);
