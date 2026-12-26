import React from 'react';
import { DIAL_BANDS } from '../../../shared/types/dial.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { Face } from '../../ui/Face.js';
import { RIM, WINDOW, pointAt, sectorPath, spreadOut, turnTo } from './geometry.js';

/** The colours of the printed dial. Every band also carries its number. */
const CORAL = '#f0805a';
const BANDS: Record<number, { fill: string; text: string }> = {
  1: { fill: '#b9cfc6', text: '#12171c' },
  2: { fill: '#2f6f6b', text: '#fbf8f1' },
  3: { fill: '#e0a63c', text: '#12171c' },
  4: { fill: CORAL, text: '#12171c' },
};
const LID = '#17474a';
const LID_RIBS = 14;
/** Every 5, without the two ends: there the base line is the tick. */
const TICKS = Array.from({ length: 19 }, (_, i) => (i + 1) * 5);

export interface DialNeedleView {
  id: string;
  /** Where it points now. */
  value: number;
  /** Where it will come to rest, so that faces do not move about while others arrive. */
  restsAt?: number;
  seat?: PlayerSeat;
  /** `own`: this phone's. `table`: the one that counts for everybody. */
  look?: 'own' | 'table';
  /** Nobody has touched it yet. */
  isIdle?: boolean;
  /** Has not come in yet, but keeps its place among the faces. */
  isAway?: boolean;
}

interface DialProps {
  /** The radius of the hub, in hundredths of the dial's. */
  hub: number;
  /** Shows the bands around it, as far as the lid lets them be seen. */
  mark?: number;
  /** How much of the window is covered, from 1 to 0. It opens from the end that is farther from the mark. */
  lid?: number;
  needles?: DialNeedleView[];
  /** The size of the faces outside the rim. Leave out to have none. */
  faceSize?: number;
  /** Needles glide to a new place by themselves. Not for a reveal, which moves them frame by frame. */
  glides?: boolean;
  className?: string;
  /** Stands in the hub, which is its @container. */
  children?: React.ReactNode;
}

const onScale = (value: number) => Math.max(0, Math.min(100, value));

const Bands: React.FC<{ mark: number; hub: number }> = ({ mark, hub }) => (
  <>
    {[...DIAL_BANDS].reverse().map(({ reach, points }) => (
      <path
        key={points}
        d={sectorPath(onScale(mark - reach), onScale(mark + reach), hub, WINDOW)}
        fill={BANDS[points].fill}
        className="stroke-ink"
        strokeWidth={0.6}
      />
    ))}
  </>
);

/** Drawn over the needles, so that one pointing right at a number does not hide it. */
const BandNumbers: React.FC<{ mark: number }> = ({ mark }) => {
  const labels = DIAL_BANDS.flatMap(({ reach, points }, i) => {
    if (i === 0) return [{ at: mark, points, size: 11 }];
    const middle = (reach + DIAL_BANDS[i - 1].reach) / 2;
    return [mark - middle, mark + middle].filter((at) => at > 1.5 && at < 98.5).map((at) => ({ at, points, size: 8 }));
  });
  return labels.map(({ at, points, size }) => {
    const { x, y } = pointAt(at, WINDOW - 7);
    return (
      <text
        key={at}
        x={x}
        y={y}
        transform={`rotate(${turnTo(at)} ${x} ${y})`}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={size}
        fontWeight={900}
        fill={BANDS[points].text}
        stroke={BANDS[points].fill}
        strokeWidth={2.4}
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        {points}
      </text>
    );
  });
};

/** A fan that folds up towards one end. */
const Lid: React.FC<{ covered: number; foldsRight: boolean; hub: number }> = ({ covered, foldsRight, hub }) => {
  const [from, to] = foldsRight ? [100 * (1 - covered), 100] : [0, 100 * covered];
  const edge = foldsRight ? from : to;
  return (
    <>
      <path d={sectorPath(from, to, hub, WINDOW)} fill={LID} />
      {Array.from({ length: LID_RIBS - 1 }, (_, i) => {
        const at = from + ((to - from) * (i + 1)) / LID_RIBS;
        const [a, b] = [pointAt(at, hub), pointAt(at, WINDOW)];
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-gold/35" strokeWidth={0.5} />;
      })}
      {covered < 1 && (
        <line
          x1={pointAt(edge, hub).x}
          y1={pointAt(edge, hub).y}
          x2={pointAt(edge, WINDOW).x}
          y2={pointAt(edge, WINDOW).y}
          className="stroke-gold-bright"
          strokeWidth={1.4}
        />
      )}
    </>
  );
};

/** The higher layer lies on top: nobody loses their own needle behind the others. */
const NEEDLE_LOOK = {
  other: { width: 1.5, fill: 'var(--color-ink)', edge: 'stroke-paper', layer: 0 },
  table: { width: 3.4, fill: 'var(--color-gold-bright)', edge: 'stroke-ink', layer: 1 },
  own: { width: 2, fill: CORAL, edge: 'stroke-ink', layer: 2 },
};
const layerOf = (needle: DialNeedleView) => NEEDLE_LOOK[needle.look ?? 'other'].layer;

/** Up to this many needles can be drawn wide; more would run together into one blot. */
const WIDE_UP_TO = 5;

const Needle: React.FC<{ needle: DialNeedleView; hub: number; glides: boolean; crowded: boolean }> = ({ needle, hub, glides, crowded }) => {
  const { width: full, fill, edge } = NEEDLE_LOOK[needle.look ?? 'other'];
  const width = crowded ? full * 0.65 : full;
  return (
    <g
      style={{ transform: `rotate(${turnTo(needle.value)}deg)` }}
      className={`${glides && needle.look !== 'own' ? 'transition-transform duration-300' : ''} ${needle.isIdle ? 'opacity-55' : ''}`}
    >
      <path
        d={`M${-width} ${-hub + 1}L0 ${-RIM + 1}L${width} ${-hub + 1}Z`}
        fill={fill}
        className={edge}
        strokeWidth={1.1}
        strokeLinejoin="round"
        paintOrder="stroke"
      />
      {needle.isIdle &&
        [-1, 1].map((side) => <path key={side} d={`M${side * 9} -72v12l${side * 9} -6Z`} className="animate-pulse fill-gold-soft" />)}
    </g>
  );
};

/** The picture's size around the hub, in hundredths of the radius. */
export function dialFrame(faceSize: number): { side: number; below: number; height: number } {
  const side = RIM + (faceSize ? faceSize + 5 : 2);
  const below = faceSize ? faceSize / 2 + 1 : 2;
  return { side, below, height: side + below };
}

/** Where each face stands: beside its needle, but never on top of another face. */
function facePlaces(needles: DialNeedleView[], faceSize: number, faceRadius: number): Map<string, number> {
  const seated = needles.filter((needle) => needle.seat);
  const resting = seated.map((needle) => needle.restsAt ?? needle.value);
  const gap = ((faceSize * 1.04) / faceRadius / Math.PI) * 100;
  return new Map(spreadOut(resting, gap).map((place, i) => [seated[i].id, place - resting[i] + seated[i].value]));
}

/**
 * The half-round dial, drawn like a printed instrument: a ring with ticks, a window that is
 * covered by a fan, and needles from the hub to the rim.
 */
export const Dial: React.FC<DialProps> = ({
  hub,
  mark,
  lid = 0,
  needles = [],
  faceSize = 0,
  glides = false,
  className = '',
  children,
}) => {
  const { side, below, height } = dialFrame(faceSize);
  const faceRadius = RIM + 4 + faceSize / 2;
  const present = needles.filter((needle) => !needle.isAway);
  const placeOf = faceSize ? facePlaces(needles, faceSize, faceRadius) : new Map<string, number>();
  const hubBox = { width: hub * 1.62, height: hub * 0.56 };

  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${2 * side} / ${height}` }}>
      <svg viewBox={`${-side} ${-side} ${2 * side} ${height}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <path d={sectorPath(0, 100, hub, RIM)} className="fill-paper" />
        {mark !== undefined && <Bands mark={mark} hub={hub} />}
        {lid > 0 && <Lid covered={lid} foldsRight={(mark ?? 0) >= 50} hub={hub} />}
        <path d={sectorPath(0, 100, WINDOW, RIM)} className="fill-paper stroke-ink" strokeWidth={0.8} />
        {TICKS.map((at) => {
          const isLong = at % 25 === 0;
          const [a, b] = [pointAt(at, isLong ? WINDOW + 3 : WINDOW + 7), pointAt(at, RIM - 2.5)];
          return (
            <line key={at} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-ink" strokeWidth={isLong ? 2.2 : 1.1} strokeLinecap="round" />
          );
        })}
        <path d={`M${-RIM} 0A${RIM} ${RIM} 0 0 1 ${RIM} 0Z`} fill="none" className="stroke-gold" strokeWidth={1.2} />
        {!glides &&
          present.map(({ id, value }) => {
            const place = placeOf.get(id);
            if (place === undefined) return null;
            const [a, b] = [pointAt(value, RIM), pointAt(place, RIM + 5)];
            return <line key={id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-gold-soft" strokeWidth={0.9} />;
          })}
        {[...present]
          .sort((a, b) => layerOf(a) - layerOf(b))
          .map((needle) => (
            <Needle key={needle.id} needle={needle} hub={hub} glides={glides} crowded={present.length > WIDE_UP_TO} />
          ))}
        {mark !== undefined && lid === 0 && <BandNumbers mark={mark} />}
        <path d={`M${-hub} 0A${hub} ${hub} 0 0 1 ${hub} 0Z`} className="fill-ink stroke-gold" strokeWidth={1.2} />
      </svg>
      {present.map((needle) => {
        const place = placeOf.get(needle.id);
        if (place === undefined) return null;
        const { x, y } = pointAt(place, faceRadius);
        return (
          <span
            key={needle.id}
            className={`absolute -translate-1/2 ${glides && needle.look !== 'own' ? 'transition-[left,top] duration-300' : ''}`}
            style={{
              left: `${((x + side) / (2 * side)) * 100}%`,
              top: `${((y + side) / height) * 100}%`,
              width: `${(faceSize / (2 * side)) * 100}%`,
            }}
          >
            <Face
              seat={needle.seat}
              className="aspect-square w-full"
              ring={needle.look === 'own' ? 'border-2' : undefined}
              ringColor={needle.look === 'own' ? CORAL : undefined}
            />
          </span>
        );
      })}
      {children && (
        <div
          className="@container absolute left-1/2 flex -translate-x-1/2 flex-col items-center justify-end text-center"
          style={{
            bottom: `${((below + 2) / height) * 100}%`,
            width: `${(hubBox.width / (2 * side)) * 100}%`,
            height: `${(hubBox.height / height) * 100}%`,
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
};
