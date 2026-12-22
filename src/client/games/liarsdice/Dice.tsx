import React, { useId } from 'react';
import { Clock } from 'lucide-react';
import { dieMatches, type DiceBid, type DieFace } from '../../../shared/types/liarsdice.js';
import { useI18n } from '../../i18n/useI18n.js';
import { T } from './text.js';

const PIPS: Record<DieFace, ReadonlyArray<readonly [number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

/** An ivory die. The single pip of a one is larger and red, as on Chinese dice. */
export const Die: React.FC<{ face: DieFace; className?: string }> = ({ face, className = 'h-8 w-8' }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" className={`shrink-0 ${className}`} role="img" aria-label={String(face)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="var(--color-paper)" />
          <stop offset="1" stopColor="#d9c9a3" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="94" height="94" rx="22" fill={`url(#${id})`} stroke="#8f7a4a" strokeWidth="2" />
      {PIPS[face].map(([x, y]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={face === 1 ? 17 : 9.5}
          fill={face === 1 ? '#a3182f' : '#2a1c0c'}
        />
      ))}
    </svg>
  );
};

const KEYFRAMES = `
@keyframes dice-cup-shake {
  0%, 100% { transform: translate(0, 0) rotate(0); }
  12% { transform: translate(-9%, -10%) rotate(-13deg); }
  28% { transform: translate(9%, -14%) rotate(12deg); }
  44% { transform: translate(-8%, -9%) rotate(-11deg); }
  60% { transform: translate(8%, -12%) rotate(10deg); }
  76% { transform: translate(-4%, -5%) rotate(-5deg); }
  90% { transform: translate(0, 2%) rotate(0); }
}`;

export const SHAKE_MS = 900;

/** The black leather cup from the cover. `label` sits on its front, such as the dice inside. */
export const DiceCup: React.FC<{ label?: React.ReactNode; shaking?: boolean; className?: string }> = ({
  label,
  shaking,
  className = 'h-20',
}) => {
  const id = useId();
  return (
    <span
      className={`relative inline-block aspect-[5/6] ${className}`}
      style={shaking ? { animation: `dice-cup-shake ${SHAKE_MS}ms ease-in-out both` } : undefined}
    >
      <style href="liarsdice-cup" precedence="default">
        {KEYFRAMES}
      </style>
      <svg viewBox="0 0 100 120" className="h-full w-full drop-shadow-lg" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" x2="1">
            <stop offset="0" stopColor="#08080a" />
            <stop offset="0.3" stopColor="#35343a" />
            <stop offset="0.6" stopColor="#17171a" />
            <stop offset="1" stopColor="#050506" />
          </linearGradient>
        </defs>
        <path d="M13 12 L6 106 Q50 122 94 106 L87 12 Z" fill={`url(#${id})`} />
        <ellipse cx="50" cy="12" rx="37" ry="8" fill="#26252a" stroke="var(--color-gold)" strokeWidth="1.2" />
        <g fill="none" stroke="var(--color-gold)">
          <path d="M12.3 22 Q50 34 87.7 22" strokeWidth="1.6" />
          <path d="M11.9 27 Q50 39 88.1 27" strokeWidth="0.8" strokeDasharray="2.5 2" />
          <path d="M7.2 91 Q50 107 92.8 91" strokeWidth="1.6" />
          <path d="M6.7 97 Q50 113 93.3 97" strokeWidth="0.8" strokeDasharray="2.5 2" />
          <path
            d="M7.4 90 q8 -9 15 3 q7 -9 14 2 q6 -9 13 1 q7 -10 13 -1 q7 -11 14 -2 q7 -12 14 -3"
            strokeWidth="1.1"
            opacity="0.8"
          />
        </g>
      </svg>
      {label !== undefined && (
        <span className="title-display absolute inset-x-0 top-[34%] text-center leading-none text-gold-soft">
          {label}
        </span>
      )}
    </span>
  );
};

/** Dice in a row. With a bid, the ones that count light up and the others step back. */
export const DiceRow: React.FC<{
  dice: readonly DieFace[];
  bid?: DiceBid;
  onesWild?: boolean;
  dieClass?: string;
  className?: string;
}> = ({ dice, bid, onesWild = false, dieClass = 'h-8 w-8', className = 'gap-1.5' }) => (
  <span className={`flex items-center justify-center ${className}`}>
    {[...dice]
      .sort((a, b) => a - b)
      .map((face, i) => {
        const look = !bid
          ? ''
          : dieMatches(face, bid.face, onesWild)
            ? 'rounded-[24%] ring-2 ring-gold-bright'
            : 'opacity-35';
        return <Die key={i} face={face} className={`${dieClass} ${look}`} />;
      })}
  </span>
);

/** Marks a bid in a list that the clock made. */
export const TimeoutMark: React.FC = () => {
  const { pick } = useI18n();
  return <Clock aria-label={pick(T.timedOut)} className="h-[1em] w-[1em] shrink-0 text-amber-200" />;
};
