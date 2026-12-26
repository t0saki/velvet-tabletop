import React, { useEffect, useState } from 'react';
import { AVATARS } from '../../../shared/catalog.js';
import {
  DERBY_FINISH,
  DERBY_SPACES,
  DERBY_TORTOISES,
  diceLeftIn,
  type DerbyBoard,
  type DerbyBoardSide,
  type DerbyPublicState,
} from '../../../shared/types/derby.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { DieShape, TORTOISE_COLORS, TORTOISE_RISE, TORTOISE_WIDTH, TortoiseShape } from './Tortoise.js';
import { T, percent } from './text.js';
import { freeSpot, type Stage } from './useStage.js';

const LOWER_LANE = 8;

/** Two lanes and a bend: spaces 1 to 8 run right along the bottom, 9 to 16 back to the left above. */
export interface TrackLayout {
  width: number;
  height: number;
  /** Tortoise drawing units to track units. */
  scale: number;
  road: number;
  labelSize: number;
  laneY: [lower: number, upper: number];
  spots: Array<{ x: number; y: number; pitch: number }>;
}

export function layTrack({
  width,
  tortoise,
  labelSize,
  headroom,
}: {
  width: number;
  /** Width of a tortoise. */
  tortoise: number;
  labelSize: number;
  /** How many tortoises on top of each other fit above the upper lane. */
  headroom: number;
}): TrackLayout {
  const scale = tortoise / TORTOISE_WIDTH;
  const stackOf = (count: number) => (62 + (count - 1) * TORTOISE_RISE) * scale;
  const road = 44 * scale;
  const upper = stackOf(headroom);
  const lower = upper + stackOf(4.6) + road / 2 + labelSize * 0.6;
  const margin = width * 0.012;
  const pitches = [(width - 2 * margin) / LOWER_LANE, (width - 2 * margin) / (DERBY_FINISH - LOWER_LANE)];
  const spots = Array.from({ length: DERBY_FINISH + 1 }, (_, space) => {
    if (space <= LOWER_LANE) return { x: margin + (space - 0.5) * pitches[0], y: lower, pitch: pitches[0] };
    return { x: width - margin - (space - LOWER_LANE - 0.5) * pitches[1], y: upper, pitch: pitches[1] };
  });
  return { width, height: lower + road / 2 + labelSize * 1.5, scale, road, labelSize, laneY: [lower, upper], spots };
}

const walksLeft = (space: number) => space > LOWER_LANE;

export interface BoardChoice {
  legal: number[];
  space: number | null;
  side: DerbyBoardSide;
  onPick: (space: number) => void;
}

export const Track: React.FC<{
  layout: TrackLayout;
  pub: DerbyPublicState;
  stage: Stage;
  seatOf: SeatOf;
  /** Somebody is choosing where to put their board. */
  choice?: BoardChoice;
  /** Shown where no stack is in the way. */
  children?: React.ReactNode;
}> = ({ layout, pub, stage, seatOf, choice, children }) => {
  const { width, height, scale, laneY } = layout;
  const x = (value: number) => `${(100 * value) / width}%`;
  const y = (value: number) => `${(100 * value) / height}%`;
  const spot = freeSpot(pub);
  const spotX = layout.spots[Math.floor(spot.column)].x + layout.spots[1].pitch / 2;
  return (
    <div className="relative w-full" style={{ aspectRatio: `${width} / ${height}` }}>
      <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 h-full w-full">
        <Turf layout={layout} />
        <Road layout={layout} />
        {Object.entries(pub.boards).map(([id, board]) => (
          <Board key={id} layout={layout} board={board} avatar={seatOf(id)?.avatarId} />
        ))}
        {choice?.space && <Board layout={layout} board={{ space: choice.space, side: choice.side }} isGhost />}
      </svg>

      {DERBY_TORTOISES.map((name) => {
        const space = stage.track.findIndex((stack) => stack.includes(name));
        if (space < 0) return null;
        const level = stage.track[space].indexOf(name);
        const at = layout.spots[space];
        return (
          <svg
            key={name}
            viewBox="-66 -58 132 62"
            className="animate-card-deal absolute transition-[left,top] duration-300 ease-in-out"
            style={{
              width: x(132 * scale),
              left: x(at.x - 66 * scale),
              top: y(at.y - (58 + level * TORTOISE_RISE) * scale),
              zIndex: 1 + level,
            }}
            aria-hidden
          >
            <g transform={walksLeft(space) ? 'scale(-1 1)' : undefined}>
              <TortoiseShape name={name} />
            </g>
          </svg>
        );
      })}

      <LeaderSign layout={layout} pub={pub} stage={stage} />

      {children && (
        <div
          className="absolute z-10 flex -translate-1/2 items-center justify-center"
          style={{
            left: x(spotX),
            // Long names must not stick out of the track.
            maxWidth: x(2 * Math.min(spotX, width - spotX)),
            top: y(spot.isAbove ? (laneY[1] - 62 * scale) / 2 : (laneY[0] + laneY[1]) / 2),
          }}
        >
          {children}
        </div>
      )}

      {choice && <Spaces layout={layout} choice={choice} odds={pub.odds?.hit} />}
    </div>
  );
};

/** Says who is ahead: the top one of the stack in front, which newcomers easily get wrong. */
const LeaderSign: React.FC<{ layout: TrackLayout; pub: DerbyPublicState; stage: Stage }> = ({ layout, pub, stage }) => {
  const { pick } = useI18n();
  const space = stage.track.findLastIndex((stack) => stack.length > 0);
  if (pub.phase === 'lineup' || space === DERBY_FINISH) return null;
  const { width, height, scale, labelSize, spots } = layout;
  const top = spots[space].y - (60 + (stage.track[space].length - 1) * TORTOISE_RISE) * scale;
  const size = labelSize * 0.88;
  return (
    <svg
      viewBox="-3 -2.2 6 2.2"
      className="absolute -translate-x-1/2 -translate-y-full overflow-visible transition-[left,top] duration-300 ease-in-out"
      style={{ width: `${(600 * size) / width}%`, left: `${(100 * spots[space].x) / width}%`, top: `${(100 * top) / height}%`, zIndex: 8 }}
      aria-hidden
    >
      <path d="M-1.45 -2.1 H1.45 Q1.75 -2.1 1.75 -1.8 V-0.75 Q1.75 -0.45 1.45 -0.45 H0.4 L0 0 L-0.4 -0.45 H-1.45 Q-1.75 -0.45 -1.75 -0.75 V-1.8 Q-1.75 -2.1 -1.45 -2.1 Z" fill="var(--color-gold-bright)" />
      <text y="-0.9" fontSize="1" fontWeight="800" textAnchor="middle" fill="var(--color-ink)">
        {pick(T.leads)}
      </text>
    </svg>
  );
};

const GRASS = '#8ea350';
/** Tufts of grass on the infield, in shares of its width and height, away from the lanes. */
const TUFTS = [[0.05, 0.4], [0.16, 0.7], [0.27, 0.45], [0.4, 0.74], [0.52, 0.42], [0.66, 0.7], [0.78, 0.46], [0.9, 0.68]] as const;

/** The grass between the lanes. */
const Turf: React.FC<{ layout: TrackLayout }> = React.memo(({ layout }) => {
  const { width, scale, road, laneY } = layout;
  const [lower, upper] = laneY;
  const [left, right] = [road * 0.54, width - road * 0.54];
  return (
    <g>
      <rect x={left} y={upper} width={right - left} height={lower - upper} rx={road * 0.6} fill={GRASS} fillOpacity="0.13" />
      <g stroke={GRASS} strokeOpacity="0.4" strokeWidth={2.6 * scale} strokeLinecap="round" fill="none">
        {TUFTS.map(([x, y]) => (
          <path key={x} transform={`translate(${left + x * (right - left)} ${upper + y * (lower - upper)}) scale(${scale})`} d="M-9 0 Q-9 -8 -14 -13 M0 0 V-17 M9 0 Q9 -8 14 -13" />
        ))}
      </g>
    </g>
  );
});

const Road: React.FC<{ layout: TrackLayout }> = React.memo(({ layout }) => {
  const { pick } = useI18n();
  const { width, scale, road, labelSize, laneY, spots } = layout;
  const [lower, upper] = laneY;
  const edge = road * 0.54;
  const bend = road * 1.4;
  const path = `M${edge} ${lower} H${width - edge - bend} Q${width - edge} ${lower} ${width - edge} ${lower - bend} V${upper + bend} Q${width - edge} ${upper} ${width - edge - bend} ${upper} H${edge}`;
  const label = { fontSize: labelSize, textAnchor: 'middle' as const, fill: 'var(--color-gold-soft)' };
  const finishX = (spots[DERBY_SPACES].x + spots[DERBY_FINISH].x) / 2;
  const square = road / 4;
  return (
    <g>
      <g fill="none" strokeLinecap="round">
        <path d={path} stroke="var(--color-gold)" strokeOpacity="0.6" strokeWidth={road + 2.5 * scale + 1} />
        <path d={path} stroke="#5b4630" strokeWidth={road} />
      </g>
      {spots.slice(1).map(({ x, y, pitch }, i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx={pitch * 0.4} ry={road * 0.33} fill="#94774f" fillOpacity={i + 1 === DERBY_FINISH ? 0 : 0.7} />
          {i + 1 <= DERBY_SPACES && (
            <text {...label} x={x} y={y + road / 2 + labelSize * 1.05} fillOpacity="0.85">
              {i + 1}
            </text>
          )}
        </g>
      ))}
      <text {...label} x={spots[DERBY_FINISH].x} y={upper + road / 2 + labelSize * 1.05} fontWeight="700">
        {pick(T.finish)}
      </text>
      <Checkers x={finishX - square} y={upper - road / 2} square={square} columns={2} rows={4} />
      <g transform={`translate(${finishX} ${upper - road / 2}) scale(${scale})`}>
        <path d="M0 0 V-92" stroke="var(--color-paper)" strokeWidth="4" strokeLinecap="round" />
        <g transform="skewY(-7)">
          <Checkers x={-52} y={-98} square={10} columns={5} rows={3} />
        </g>
      </g>
    </g>
  );
});

const Checkers: React.FC<{ x: number; y: number; square: number; columns: number; rows: number }> = ({
  x,
  y,
  square,
  columns,
  rows,
}) => (
  <>
    {Array.from({ length: columns * rows }, (_, i) => {
      const [column, row] = [i % columns, Math.floor(i / columns)];
      const fill = (column + row) % 2 ? 'var(--color-ink)' : 'var(--color-paper)';
      return <rect key={i} x={x + column * square} y={y + row * square} width={square} height={square} fill={fill} />;
    })}
  </>
);

/** The board of a player: a plank with arrows, or a puddle, and the face of its owner above. */
const Board: React.FC<{ layout: TrackLayout; board: DerbyBoard; avatar?: string; isGhost?: boolean }> = ({
  layout,
  board: { space, side },
  avatar,
  isGhost,
}) => {
  const { scale, spots } = layout;
  const { x, y } = spots[space];
  const picture = AVATARS.find((a) => a.id === avatar)?.image;
  const clip = `derby-face-${space}`;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={isGhost ? 0.8 : 1}>
      <g transform={walksLeft(space) ? 'scale(-1 1)' : undefined}>
        {side === 'spring' ? (
          <g strokeLinejoin="round" strokeLinecap="round">
            <path d="M-46 8 L44 -6 V6 L-46 14 Z" fill="var(--color-gold-bright)" stroke="var(--color-ink)" strokeWidth="2.5" />
            <path d="M-20 -14 l12 6 -12 6 M-2 -17 l12 6 -12 6 M16 -20 l12 6 -12 6" stroke="var(--color-gold-bright)" strokeWidth="4.5" fill="none" />
          </g>
        ) : (
          <g strokeLinejoin="round" strokeLinecap="round">
            <path
              d="M-46 4 Q-44 -9 -24 -7 Q-14 -15 2 -8 Q20 -14 30 -6 Q48 -6 46 5 Q38 15 14 12 Q-6 18 -22 12 Q-44 15 -46 4 Z"
              fill="#8a5a34"
              stroke="var(--color-ink)"
              strokeWidth="2.5"
            />
            <path d="M8 -21 l-12 6 12 6 M26 -21 l-12 6 12 6" stroke="#d9a878" strokeWidth="4.5" fill="none" />
            <path d="M-26 3 h12 M10 4 h16" stroke="#5d3a1f" strokeWidth="3.5" />
          </g>
        )}
      </g>
      {picture && (
        <g transform="translate(0 -54)">
          <clipPath id={clip}>
            <circle r="21" />
          </clipPath>
          <circle r="23.5" fill="var(--color-gold)" />
          <image href={picture} x="-21" y="-21" width="42" height="42" clipPath={`url(#${clip})`} preserveAspectRatio="xMidYMid slice" />
        </g>
      )}
    </g>
  );
};

/** The free spaces as buttons, each as wide as the space and as high as the lane. */
const Spaces: React.FC<{ layout: TrackLayout; choice: BoardChoice; odds?: number[] }> = ({ layout, choice, odds }) => {
  const { pick } = useI18n();
  const { width, height, road } = layout;
  const tap = 60;
  return (
    <>
      {choice.legal.map((space) => {
        const { x, y, pitch } = layout.spots[space];
        const isPicked = choice.space === space;
        return (
          <button
            key={space}
            type="button"
            aria-pressed={isPicked}
            aria-label={pick(T.space(space))}
            onClick={() => choice.onPick(space)}
            className="absolute z-20 flex items-end justify-center"
            style={{
              left: `${(100 * (x - pitch / 2)) / width}%`,
              width: `${(100 * pitch) / width}%`,
              top: `${(100 * (y + road / 2 - tap)) / height}%`,
              height: `${(100 * tap) / height}%`,
            }}
          >
            <span
              className={`flex h-9 w-[92%] items-start justify-center rounded-lg border-2 text-3xs font-bold ${
                isPicked ? 'border-gold-bright text-transparent' : 'border-dashed border-gold/60 bg-ink/40 text-gold-soft'
              }`}
            >
              {odds && <span className={odds[space] < 0.005 ? 'opacity-50' : ''}>{percent(odds[space])}</span>}
            </span>
          </button>
        );
      })}
    </>
  );
};

/** The die that is being drawn: it runs through those that are left before it stops. */
export const DrawnDie: React.FC<{ pub: DerbyPublicState; stage: Stage; className: string }> = ({ pub, stage, className }) => {
  const [turn, setTurn] = useState(0);
  const rolling = stage.die === 'rolling';
  useEffect(() => {
    if (!rolling) return;
    const timer = setInterval(() => setTurn((n) => n + 1), 110);
    return () => clearInterval(timer);
  }, [rolling]);
  if (stage.die === 'hidden' || !pub.move) return null;
  const { tortoise, roll } = pub.move;
  const left = diceLeftIn(pub.drawn);
  const name = rolling ? left[turn % left.length] : tortoise;
  return (
    <svg
      viewBox="-30 -30 60 60"
      className={`drop-shadow-2xl ${className} ${rolling ? '' : 'animate-dice-tumble'}`}
      style={{ color: TORTOISE_COLORS[name] }}
    >
      <g transform={rolling ? `rotate(${(turn % 4) * 14 - 21})` : undefined}>
        <DieShape name={name} roll={rolling ? undefined : roll} />
      </g>
    </svg>
  );
};
