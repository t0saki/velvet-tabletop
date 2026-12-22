import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/useI18n.js';

const DOUBLE_TAP_MS = 350;

/**
 * A button for things that cannot be undone. The first tap arms it and shows what will happen,
 * the second one does it. It disarms by itself after a few seconds.
 */
export const ConfirmButton: React.FC<{
  onConfirm: () => void;
  /** Shown in place of the label once armed. */
  prompt?: string;
  className?: string;
  armedClassName?: string;
  disabled?: boolean;
  ariaLabel?: string;
  children: React.ReactNode;
}> = ({ onConfirm, prompt, className = '', armedClassName, disabled, ariaLabel, children }) => {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  const armedAt = useRef(0);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4_000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={armed ? undefined : ariaLabel}
      onClick={() => {
        if (!armed) {
          armedAt.current = performance.now();
          setArmed(true);
          return;
        }
        // The second half of an accidental double tap is not a confirmation.
        if (performance.now() - armedAt.current < DOUBLE_TAP_MS) return;
        onConfirm();
        setArmed(false);
      }}
      className={
        armed
          ? (armedClassName ?? `${className} !border-rose-400 !bg-rose-600 !text-white`)
          : className
      }
    >
      {armed ? (prompt ?? t('confirm')) : children}
    </button>
  );
};
