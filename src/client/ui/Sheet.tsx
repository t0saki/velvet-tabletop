import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useI18n } from '../i18n/useI18n.js';

/** Bottom sheet on phones, centred dialog on large screens. */
export const Sheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** For long lists: uses the width of a TV or a laptop. */
  wide?: boolean;
}> = ({ open, onClose, title, children, footer, wide = false }) => {
  const { t } = useI18n();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`animate-sheet-in flex max-h-[88dvh] w-full flex-col rounded-t-3xl border border-gold/30 bg-panel shadow-2xl outline-none sm:rounded-3xl ${
          wide ? 'max-w-lg sm:max-w-3xl xl:max-w-6xl' : 'max-w-lg'
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <h2 className="title-display text-lg text-gold-soft">{title}</h2>
          <button
            type="button"
            aria-label={t('close')}
            onClick={onClose}
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-slate-300 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="safe-bottom min-h-0 flex-1 overflow-y-auto px-5">{children}</div>
        {footer && <div className="safe-bottom border-t border-white/10 px-5 pt-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
};
