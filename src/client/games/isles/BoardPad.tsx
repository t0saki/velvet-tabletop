import React, { useRef, useState } from 'react';
import { Maximize2, ZoomIn } from 'lucide-react';
import { ISLES_MAPS, type IslesMap } from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Island, middleOf, placeOf, viewOf, type IslandChoices } from './Island.js';
import { SEA_CLASS } from './look.js';
import { T } from './text.js';

/** A finger this close to a marker means it; the nearest one wins. */
const REACH_PX = 40;
/** A finger that moved further than this was not a tap. */
const TAP_PX = 10;
const MAX_ZOOM = 3;
const BUTTON_ZOOM = 1.8;

interface View {
  zoom: number;
  /** How far the enlarged island is moved, in pixels. */
  x: number;
  y: number;
}
const WHOLE: View = { zoom: 1, x: 0, y: 0 };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** What can be chosen, with its place in the drawing. */
function targetsOf(map: IslesMap, { spots = [], homes = [], paths = [], hexes = [] }: IslandChoices) {
  return [
    ...[...spots, ...homes].map((id) => ({ id, ...placeOf(map.spots[id]) })),
    ...paths.map((id) => ({ id, ...middleOf(map, id) })),
    ...hexes.map((id) => ({ id, ...placeOf(map.hexes[id]) })),
  ];
}

/** The island on a phone: tap to choose, two fingers to zoom, one to move it once it is enlarged. */
export const BoardPad: React.FC<
  React.ComponentProps<typeof Island> & { onPick?: (id: number) => void; children?: React.ReactNode }
> = ({ onPick, children, ...island }) => {
  const { pick } = useI18n();
  const map = ISLES_MAPS[island.island.size];
  const drawing = viewOf(map);
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(WHOLE);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  /** Null once the gesture cannot be a tap any more. */
  const tapStart = useRef<{ x: number; y: number } | null>(null);

  const hold = (zoom: number, x: number, y: number): View => {
    const { width, height } = frame.current!.getBoundingClientRect();
    return { zoom, x: clamp(x, width * (1 - zoom), 0), y: clamp(y, height * (1 - zoom), 0) };
  };
  /** Zooms so that the given point of the frame stays where it is. */
  const zoomAt = (from: View, zoom: number, px: number, py: number) => {
    const factor = zoom / from.zoom;
    return hold(zoom, px - (px - from.x) * factor, py - (py - from.y) * factor);
  };

  const onMove = (e: React.PointerEvent) => {
    const before = fingers.current.get(e.pointerId);
    if (!before) return;
    const now = { x: e.clientX, y: e.clientY };
    const start = tapStart.current;
    if (start && Math.hypot(now.x - start.x, now.y - start.y) > TAP_PX) tapStart.current = null;
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    if (other) {
      const spread = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y);
      const factor = spread(now) / Math.max(1, spread(before));
      const box = frame.current!.getBoundingClientRect();
      const middle = { x: (now.x + other.x) / 2 - box.left, y: (now.y + other.y) / 2 - box.top };
      setView((v) => zoomAt(v, clamp(v.zoom * factor, 1, MAX_ZOOM), middle.x, middle.y));
    } else if (!tapStart.current) {
      setView((v) => (v.zoom > 1 ? hold(v.zoom, v.x + now.x - before.x, v.y + now.y - before.y) : v));
    }
  };

  const onUp = (e: React.PointerEvent) => {
    const tapped = tapStart.current;
    fingers.current.delete(e.pointerId);
    tapStart.current = null;
    if (!tapped || !onPick || !island.choices) return;
    const box = frame.current!.getBoundingClientRect();
    const scale = (box.width / drawing.width) * view.zoom;
    const x = (e.clientX - box.left - view.x) / scale + drawing.x;
    const y = (e.clientY - box.top - view.y) / scale + drawing.y;
    const [nearest] = targetsOf(map, island.choices)
      .map((t) => ({ id: t.id, away: Math.hypot(t.x - x, t.y - y) * scale }))
      .sort((a, b) => a.away - b.away);
    if (nearest && nearest.away <= Math.max(REACH_PX, island.choices.hexes ? 86 * scale : 0)) onPick(nearest.id);
  };

  const enlarged = view.zoom > 1.01;
  return (
    <div
      ref={frame}
      className={`relative overflow-hidden rounded-2xl select-none ${SEA_CLASS}`}
      // With the whole island in view, one finger scrolls the page as everywhere else.
      style={{ touchAction: enlarged ? 'none' : 'pan-y' }}
      onPointerDown={(e) => {
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        tapStart.current = fingers.current.size === 1 ? { x: e.clientX, y: e.clientY } : null;
      }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={(e) => {
        fingers.current.delete(e.pointerId);
        tapStart.current = null;
      }}
      onPointerLeave={(e) => fingers.current.delete(e.pointerId)}
    >
      <div
        className="origin-top-left"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
      >
        <Island {...island} className="block w-full" />
      </div>
      <button
        type="button"
        aria-label={pick(enlarged ? T.zoomOut : T.zoomIn)}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={() => {
          const { width, height } = frame.current!.getBoundingClientRect();
          setView((v) => (v.zoom > 1.01 ? WHOLE : zoomAt(v, BUTTON_ZOOM, width / 2, height / 2)));
        }}
        className="absolute top-1.5 right-1.5 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-ink/60 text-gold-soft"
      >
        {enlarged ? <Maximize2 className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
      </button>
      {!enlarged && children}
    </div>
  );
};
