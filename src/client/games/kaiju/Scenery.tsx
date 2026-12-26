import React from 'react';
import type { KaijuPlace } from '../../../shared/types/kaiju.js';

/** Left edge, width and height of every building, from the back row to the front. */
const BACK_ROW = [[6, 26, 62], [36, 20, 84], [62, 30, 56], [100, 22, 96], [128, 34, 66], [170, 24, 88], [200, 30, 60], [236, 20, 78], [262, 34, 54], [302, 30, 72]] as const;
const FRONT_ROW = [[-4, 32, 40], [32, 28, 52], [66, 40, 34], [112, 30, 58], [148, 36, 38], [190, 28, 50], [224, 40, 36], [270, 28, 56], [304, 40, 38]] as const;
const GROUND = 150;

const Building: React.FC<{ x: number; w: number; h: number; fill: string; lit: number }> = ({ x, w, h, fill, lit }) => {
  const columns = Math.floor((w - 4) / 7);
  const rows = Math.floor((h - 6) / 10);
  return (
    <g>
      <rect x={x} y={GROUND - h} width={w} height={h} fill={fill} stroke="#05070b" strokeWidth="1.5" />
      {Array.from({ length: columns * rows }, (_, i) =>
        (i * 7 + x) % lit === 0 ? (
          <rect key={i} x={x + 4 + (i % columns) * 7} y={GROUND - h + 6 + Math.floor(i / columns) * 10} width="3.5" height="5" fill="#e3b04b" />
        ) : null,
      )}
    </g>
  );
};

const City: React.FC = () => (
  <>
    {BACK_ROW.map(([x, w, h]) => (
      <Building key={x} x={x} w={w} h={h} fill="#1b2433" lit={6} />
    ))}
    <path d="M111 54 V34 M181 62 V46" stroke="#1b2433" strokeWidth="2.5" />
    {FRONT_ROW.map(([x, w, h]) => (
      <Building key={x} x={x} w={w} h={h} fill="#2a3547" lit={4} />
    ))}
  </>
);

const Harbour: React.FC = () => (
  <>
    <Building x={4} w={54} h={34} fill="#1b2433" lit={5} />
    <Building x={276} w={62} h={30} fill="#1b2433" lit={5} />
    <g stroke="#3a475c" strokeWidth="4" fill="none">
      <path d="M88 132 V48 L170 40 M88 48 L66 58 V132 M88 48 L88 34 L160 41 M150 42 V70" />
      <path d="M66 86 L88 66 M66 110 L88 90" strokeWidth="2.5" />
    </g>
    <rect x="140" y="70" width="20" height="13" fill="#b5693d" stroke="#05070b" strokeWidth="1.5" />
    <path d="M186 118 H300 L286 138 H200Z" fill="#7d2f3a" stroke="#05070b" strokeWidth="1.5" />
    <path d="M240 118 V94 H272 V118 M252 94 V82 H262 V94" fill="#2a3547" stroke="#05070b" strokeWidth="1.5" />
    <rect x="204" y="106" width="16" height="12" fill="#d9a63a" stroke="#05070b" strokeWidth="1.5" />
    <rect x="221" y="106" width="16" height="12" fill="#5f8fc9" stroke="#05070b" strokeWidth="1.5" />
    <rect x="0" y="134" width="340" height="16" fill="#16323a" />
    <path d="M10 141 h34 M70 145 h50 M150 141 h30 M206 146 h44 M284 141 h38" stroke="#4f8a8b" strokeWidth="2" />
  </>
);

/** A printed strip of the city at night. */
export const Skyline: React.FC<{ place: KaijuPlace; className: string }> = ({ place, className }) => (
  <svg viewBox="0 0 340 150" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
    {place === 'city' ? <City /> : <Harbour />}
  </svg>
);

/** The moon sinks from round to round; when it is down the sun comes up and the match is over. */
export const Moon: React.FC<{ progress: number; className: string }> = ({ progress, className }) => (
  <svg viewBox="0 0 40 40" className={className} style={{ transform: `translateY(${Math.round(progress * 100)}%)` }} aria-hidden>
    <circle cx="20" cy="20" r="18" fill="#e9d9a8" />
    <circle cx="14" cy="15" r="3.5" fill="#cdbb86" />
    <circle cx="25" cy="24" r="5" fill="#cdbb86" />
    <circle cx="24" cy="11" r="2" fill="#cdbb86" />
  </svg>
);
