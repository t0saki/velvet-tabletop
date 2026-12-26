import React, { useLayoutEffect, useRef } from 'react';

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
