import React from 'react';
import { LASTCARD_COLORS, type LastcardColor } from '../../../shared/types/lastcard.js';
import { INKS } from './cards.js';

/**
 * How long a sign takes to come and go. A little longer than it is on screen (see useFreshEvents):
 * without motion it then simply stands there for as long.
 */
export const SIGN_MS = 2_000;

const KEYFRAMES = `
@keyframes lc-orbit { to { offset-distance: calc(var(--at) + 100%); } }
@keyframes lc-land {
  0% { opacity: 0; transform: translateY(-2.5rem) rotate(calc(var(--tilt) - 14deg)) scale(1.35); }
  70% { opacity: 1; transform: translateY(0) rotate(var(--tilt)) scale(0.97); }
  100% { transform: rotate(var(--tilt)); }
}
@keyframes lc-stamp {
  0% { opacity: 0; transform: rotate(-7deg) scale(2.1); }
  14% { opacity: 1; transform: rotate(-7deg) scale(0.94); }
  20%, 82% { opacity: 1; transform: rotate(-7deg) scale(1); }
  100% { opacity: 0; transform: rotate(-7deg) scale(1.04); }
}
@keyframes lc-mark {
  0% { opacity: 0; transform: scale(0.4); }
  16% { opacity: 1; transform: scale(1.18); }
  26%, 80% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: translateY(-0.5rem); }
}
@keyframes lc-cover {
  0%, 100% { opacity: 0; }
  8%, 88% { opacity: 1; }
}
@keyframes lc-arrow {
  0% { stroke-dashoffset: 1; opacity: 1; }
  35%, 75% { stroke-dashoffset: 0; opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 0; }
}
@keyframes lc-arrowhead {
  0%, 26% { opacity: 0; }
  34%, 75% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes lc-fly {
  0% { left: var(--from-x); top: var(--from-y); opacity: 0; transform: translate(-50%, -50%) scale(1.1); }
  15% { opacity: 1; }
  85% { opacity: 1; }
  100% { left: var(--to-x); top: var(--to-y); opacity: 0; transform: translate(-50%, -50%) scale(0.6); }
}
@keyframes lc-shake {
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-0.35rem); }
  40%, 80% { transform: translateX(0.35rem); }
}
@keyframes lc-alarm { 50% { filter: brightness(1.3); } }
`;

/** The movements of this game. Rendered once per view. */
export const LastcardMotion: React.FC = () => (
  <style href="lastcard-motion" precedence="default">
    {KEYFRAMES}
  </style>
);

/** The light over the table has the colour that has to be matched. */
export const ColorLight: React.FC<{ color: LastcardColor; className: string }> = ({ color, className }) => (
  <>
    {LASTCARD_COLORS.map((c) => (
      <span
        key={c}
        aria-hidden
        className={`pointer-events-none absolute transition-opacity duration-700 ${className} ${c === color ? 'opacity-100' : 'opacity-0'}`}
        style={{ background: `radial-gradient(closest-side, ${INKS[c].field}b3, ${INKS[c].deep}80 55%, transparent)` }}
      />
    ))}
  </>
);
