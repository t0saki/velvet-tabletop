import React, { useLayoutEffect, useState } from 'react';
import { ISLES_MAPS, ISLES_THROW, type IslesPublicState, type IslesResource } from '../../../shared/types/isles.js';
import { remainingMs } from '../../lib/clock.js';
import { placeOf, viewOf } from './Island.js';
import { ResourceIcon } from './look.js';

const KEYFRAMES = `
@keyframes isles-fly {
  0% { transform: translate(-50%, -50%) scale(0.3); opacity: 0; }
  20% { transform: translate(-50%, -50%) scale(1.35); opacity: 1; }
  35% { transform: translate(-50%, -50%) scale(1.2); opacity: 1; }
  100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.8); opacity: 1; }
}`;

interface Flight {
  key: string;
  kind: IslesResource;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** Resources on their way from the island to the players who get them. */
export const FlyingGoods: React.FC<{
  pub: IslesPublicState;
  /** Holds both the island and the players. */
  area: React.RefObject<HTMLDivElement | null>;
  paused: boolean;
}> = ({ pub, area, paused }) => {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [startedAgo] = useState(() => ISLES_THROW.flyMs - remainingMs(pub.phaseDeadline ?? 0));

  // The mount is the start of the flight; later renders must not move what is in the air.
  useLayoutEffect(() => {
    const root = area.current;
    const drawing = root?.querySelector('svg[data-island]');
    if (!root || !drawing) return;
    const origin = root.getBoundingClientRect();
    const box = drawing.getBoundingClientRect();
    const map = ISLES_MAPS[pub.island.size];
    const view = viewOf(map);
    const scale = Math.min(box.width / view.width, box.height / view.height);
    const left = box.left + (box.width - view.width * scale) / 2 - origin.left;
    const top = box.top + (box.height - view.height * scale) / 2 - origin.top;
    setFlights(
      pub.throw!.gains.flatMap((gain, g) => {
        const target = root.querySelector(`[data-settler="${gain.playerId}"]`)?.getBoundingClientRect();
        if (!target) return [];
        const from = placeOf(map.hexes[gain.hex]);
        return Array.from({ length: gain.count }, (_, i) => {
          const x = left + (from.x - view.x) * scale + i * 26;
          const y = top + (from.y - view.y) * scale - 20 + (g % 3) * 14;
          return {
            key: `${g}-${i}`,
            kind: gain.resource,
            x,
            y,
            dx: target.left - origin.left + 40 - x,
            dy: target.top - origin.top + target.height / 2 - y,
          };
        });
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-20" aria-hidden>
      <style href="isles-fly" precedence="default">
        {KEYFRAMES}
      </style>
      {flights.map(({ key, kind, x, y, dx, dy }) => (
        <span
          key={key}
          className="absolute"
          style={
            {
              left: x,
              top: y,
              '--dx': `${dx}px`,
              '--dy': `${dy}px`,
              animation: `isles-fly ${ISLES_THROW.flyMs}ms cubic-bezier(0.55, 0, 0.35, 1) ${-startedAgo}ms both`,
              animationPlayState: paused ? 'paused' : 'running',
            } as React.CSSProperties
          }
        >
          <ResourceIcon kind={kind} className="h-12 w-12 drop-shadow-lg" />
        </span>
      ))}
    </div>
  );
};
