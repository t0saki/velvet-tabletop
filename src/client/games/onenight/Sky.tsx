import React from 'react';

const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);
/** Left, top and size, where neither cards nor names lie. */
const STARS = [
  [4, 36, 0.8],
  [18, 38, 1.1],
  [17, 62, 0.8],
  [83, 40, 0.9],
  [95, 36, 1.1],
  [90, 52, 0.7],
  [96, 63, 0.8],
] as const;

/** Behind the cards on the TV: a moon over the night, and a sun that has taken its place at dawn. */
export const Sky: React.FC<{ isDay: boolean }> = ({ isDay }) => {
  const layer = 'absolute inset-0 transition-opacity duration-[2000ms]';
  const body = 'absolute w-30 -translate-x-1/2 -translate-y-1/2 fill-none stroke-gold transition-all duration-[2500ms] ease-out';
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden rounded-[inherit]">
      <div className={`${layer} bg-linear-to-t from-gold/25 via-gold/5 to-transparent ${isDay ? '' : 'opacity-0'}`} />
      <div className={`${layer} ${isDay ? 'opacity-0' : ''}`}>
        {STARS.map(([left, top, rem]) => (
          <svg
            key={`${left} ${top}`}
            viewBox="-10 -10 20 20"
            className="absolute fill-gold-soft/70"
            style={{ left: `${left}%`, top: `${top}%`, width: `${rem}rem` }}
          >
            <path d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z" />
          </svg>
        ))}
      </div>
      <svg viewBox="-50 -50 100 100" className={`${body} left-[10%] ${isDay ? 'top-[125%] opacity-0' : 'top-[47.5%]'}`}>
        <path d="M14-34A36 36 0 1 0 34 14 30 30 0 0 1 14-34Z" className="fill-gold/15" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M-22-6q6-12 16-16M-24 8q3 12 14 19M-14 2q1 7 6 11" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <svg viewBox="-50 -50 100 100" className={`${body} left-[90%] ${isDay ? 'top-[47.5%]' : 'top-[125%] opacity-0'}`}>
        <circle r="21" className="fill-gold/25" strokeWidth="2.5" />
        {RAYS.map((turn, i) => (
          <path key={turn} d={i % 2 ? 'M0-29V-37' : 'M0-29V-45'} transform={`rotate(${turn})`} strokeWidth="2.5" strokeLinecap="round" />
        ))}
      </svg>
    </div>
  );
};
