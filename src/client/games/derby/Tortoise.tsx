import React from 'react';
import type { DerbyRoll, DerbyTortoise } from '../../../shared/types/derby.js';
import { useI18n } from '../../i18n/useI18n.js';
import { T, TORTOISE_NAMES } from './text.js';

const INK = 'var(--color-ink)';

interface Look {
  color: string;
  /** The sign on the shell, on dice and on slips, for everybody who cannot tell the colours apart. */
  sign: React.ReactNode;
  /** Lines on the shell, within SHELL. */
  pattern: React.ReactNode;
}

/** Signs are drawn around (0, 0), about 20 units wide. */
const LOOKS: Record<DerbyTortoise, Look> = {
  coral: {
    color: '#e8604c',
    sign: <circle r="8.5" />,
    pattern: <path d="M34 50 L42 34 L60 24 M94 50 L86 34 L68 24 M42 34 L52 50 M86 34 L76 50" />,
  },
  mustard: {
    color: '#e3a63a',
    sign: <path d="M0 -10 L10.5 8 L-10.5 8 Z" />,
    pattern: <path d="M34 50 L40 32 M44 50 L48 26 M84 50 L80 26 M94 50 L88 32" />,
  },
  cobalt: {
    color: '#4d8fc4',
    sign: <path d="M0 -11 L9 0 L0 11 L-9 0 Z" />,
    pattern: <path d="M29 46 q6 -7 12 0 q6 -7 12 0 M75 46 q6 -7 12 0 q6 -7 12 0 M36 35 q6 -7 12 0 M80 35 q6 -7 12 0" />,
  },
  olive: {
    color: '#8ea350',
    sign: <path d="M-3.8 -10 H3.8 V-3.8 H10 V3.8 H3.8 V10 H-3.8 V3.8 H-10 V-3.8 H-3.8 Z" />,
    pattern: (
      <path d="M36 44 h0.1 M44 33 h0.1 M47 46 h0.1 M92 44 h0.1 M84 33 h0.1 M81 46 h0.1" strokeWidth="4.5" />
    ),
  },
  ivory: {
    color: '#efe5cc',
    sign: <path d="M0 -11.5 L3 -3.8 L11 -3.6 L4.7 1.6 L6.9 9.4 L0 4.9 L-6.9 9.4 L-4.7 1.6 L-11 -3.6 L-3 -3.8 Z" />,
    pattern: <path d="M30 42 Q46 38 50 24 M98 42 Q82 38 78 24" />,
  },
};

export const TORTOISE_COLORS = Object.fromEntries(
  Object.entries(LOOKS).map(([name, look]) => [name, look.color]),
) as Record<DerbyTortoise, string>;

/** The drawing measures 128 by 60; its feet stand on y = 0 and its middle is at x = 0. */
export const TORTOISE_WIDTH = 128;
/** How much higher the next one in a stack stands. */
export const TORTOISE_RISE = 43;

const SHELL = 'M24 52 C24 34 40 20 64 20 C88 20 104 34 104 52 Z';

/** A tortoise from the side, walking right. For use inside an SVG. */
export const TortoiseShape: React.FC<{ name: DerbyTortoise }> = ({ name }) => {
  const { color, sign, pattern } = LOOKS[name];
  return (
    <g transform="translate(-64 -75)" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <g fill={color}>
        <path d="M27 55 Q12 54 7 61 Q18 64 30 61 Z" />
        <path d="M50 58 q-4 9 -7 15 h12 q3 -8 6 -14 Z M80 58 q2 9 1 15 h12 q0 -9 -3 -15 Z" />
        <path d="M34 56 q-9 8 -10 18 q8 3 15 0 q2 -9 8 -15 Z" />
        <path d="M96 55 q8 8 7 19 q-8 3 -15 0 q0 -9 -6 -16 Z" />
        <path d="M96 58 C104 57 106 47 108 40 C108 29 124 27 126 38 C127 46 119 48 116 49 C115 58 108 64 98 63 Z" />
      </g>
      <path d="M30 56 Q64 68 98 56 L98 60 Q64 72 30 60 Z" fill={color} />
      <path d={SHELL} fill={color} />
      <g fill="none" strokeWidth="1.8">{pattern}</g>
      <path d="M20 51 Q64 60 108 51 Q111 56 106 59 Q64 68 22 59 Q17 56 20 51 Z" fill={color} />
      <path d="M36 55 V61 M50 57 V63.4 M64 57.6 V64 M78 57 V63.4 M92 55 V61" strokeWidth="1.8" />
      <circle cx="117.5" cy="36.5" r="2" fill={INK} stroke="none" />
      <path d="M125.5 42 Q121 43.5 118 42.5" fill="none" strokeWidth="1.8" />
      <g transform="translate(64 38)" fill={INK} stroke={color} strokeWidth="5" paintOrder="stroke">
        {sign}
      </g>
    </g>
  );
};

/** One tortoise on its own. */
export const Tortoise: React.FC<{ name: DerbyTortoise; className?: string }> = ({ name, className = 'h-8' }) => {
  const { pick } = useI18n();
  return (
    <svg viewBox="-66 -58 132 62" className={`shrink-0 ${className}`} role="img" aria-label={pick(TORTOISE_NAMES[name])}>
      <TortoiseShape name={name} />
    </svg>
  );
};

/** Colour and sign on a small round token, where there is no room for the animal. */
export const Token: React.FC<{ name: DerbyTortoise; className?: string }> = ({ name, className = 'h-5 w-5' }) => {
  const { pick } = useI18n();
  const { color, sign } = LOOKS[name];
  return (
    <svg viewBox="-18 -18 36 36" className={`shrink-0 ${className}`} role="img" aria-label={pick(TORTOISE_NAMES[name])}>
      <circle r="17" fill={color} />
      <g fill={INK} transform="scale(1.1)">{sign}</g>
    </svg>
  );
};

const PIPS: Record<DerbyRoll, ReadonlyArray<readonly [number, number]>> = {
  1: [[0, 0]],
  2: [[-9, -9], [9, 9]],
  3: [[-11, -11], [0, 0], [11, 11]],
};

/** A die in the tortoise's colour, around (0, 0) and 48 wide. Without a roll it shows the sign. */
export const DieShape: React.FC<{ name: DerbyTortoise; roll?: DerbyRoll }> = ({ name, roll }) => {
  const { color, sign } = LOOKS[name];
  return (
    <>
      <rect x="-24" y="-24" width="48" height="48" rx="10" fill={color} stroke={INK} strokeWidth="2.5" />
      <g fill={INK}>{roll ? PIPS[roll].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5.2" />) : sign}</g>
    </>
  );
};

/** A tortoise's die: its roll, or an empty outline while it has not been drawn. */
export const Die: React.FC<{ name: DerbyTortoise; roll?: DerbyRoll; className?: string }> = ({
  name,
  roll,
  className = 'h-7 w-7',
}) => {
  const { pick } = useI18n();
  return (
    <svg
      viewBox="-26 -26 52 52"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label={pick(roll ? T.dieShows(roll) : T.dieToCome)}
    >
      {roll ? (
        <DieShape name={name} roll={roll} />
      ) : (
        <rect
          x="-23"
          y="-23"
          width="46"
          height="46"
          rx="10"
          fill="none"
          stroke={TORTOISE_COLORS[name]}
          strokeWidth="3"
          strokeDasharray="7 6"
        />
      )}
    </svg>
  );
};
