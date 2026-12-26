import React from 'react';
import type { LastcardEvent } from '../../../shared/types/lastcard.js';
import { CardBack } from './cards.js';
import { SIGN_MS } from './motion.js';
import type { Spot } from './TvTable.js';

const PILE: Spot = { x: 50, y: 50 };
const DRAW_PILE: Spot = { x: 37, y: 48 };
/** The arrow starts outside the pile and stops before the face. */
const between = (a: Spot, b: Spot, share: number): Spot => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
const MAX_BACKS = 5;
const ARROW_WIDTH = '0.55rem';

/** Cards on their way, and an arrow at whoever has to take them. */
export const TvFlights: React.FC<{ fresh: LastcardEvent[]; spots: Record<string, Spot> }> = ({ fresh, spots }) => (
  <div aria-hidden className="pointer-events-none absolute inset-0">
    {fresh.map((e) => {
      switch (e.type) {
        case 'draw':
          return <Draw key={e.id} to={spots[e.playerId]} count={e.count} pain={e.forced} />;
        case 'catch':
          return <Draw key={e.id} to={spots[e.victimId]} count={e.count} pain />;
        case 'play':
          return (
            <React.Fragment key={e.id}>
              {e.hit && <Draw to={spots[e.hit.playerId]} count={e.hit.count} pain />}
              {e.swappedWith && (
                <>
                  <Back from={spots[e.playerId]} to={spots[e.swappedWith]} />
                  <Back from={spots[e.swappedWith]} to={spots[e.playerId]} />
                </>
              )}
              {e.passedHands && <Round spots={Object.values(spots)} />}
            </React.Fragment>
          );
        default:
          return null;
      }
    })}
  </div>
);

const Draw: React.FC<{ to: Spot; count: number; pain?: boolean }> = ({ to, count, pain }) => (
  <>
    {pain && <Arrow to={to} />}
    {Array.from({ length: Math.min(MAX_BACKS, count) }, (_, i) => (
      <Back key={i} from={DRAW_PILE} to={to} delay={i * 90} />
    ))}
  </>
);

/** Every hand goes to a neighbour. Which way round is what the ring on the table shows. */
const Round: React.FC<{ spots: Spot[] }> = ({ spots }) => (
  <>
    {spots.map((spot, i) => (
      <Back key={i} from={spot} to={spots[(i + 1) % spots.length]} />
    ))}
  </>
);

const Back: React.FC<{ from: Spot; to: Spot; delay?: number }> = ({ from, to, delay = 0 }) => (
  <span
    className="absolute block h-19 w-13 drop-shadow-lg"
    style={
      {
        '--from-x': `${from.x}%`,
        '--from-y': `${from.y}%`,
        '--to-x': `${to.x}%`,
        '--to-y': `${to.y}%`,
        animation: `lc-fly 0.75s ease-in-out ${delay}ms both`,
      } as React.CSSProperties
    }
  >
    <CardBack />
  </span>
);

const Arrow: React.FC<{ to: Spot }> = ({ to }) => {
  const [start, end] = [between(PILE, to, 0.2), between(PILE, to, 0.71)];
  const ends = { x1: `${start.x}%`, y1: `${start.y}%`, x2: `${end.x}%`, y2: `${end.y}%` };
  return (
    <svg className="absolute inset-0 h-full w-full overflow-visible text-rose-400">
      <defs>
        <marker id="lc-arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto">
          <path d="M0 0 10 5 0 10Z" fill="currentColor" />
        </marker>
      </defs>
      <line
        {...ends}
        pathLength={1}
        stroke="currentColor"
        strokeWidth={ARROW_WIDTH}
        strokeDasharray="1"
        style={{ animation: `lc-arrow ${SIGN_MS}ms ease-out backwards` }}
      />
      {/* The head on its own, so that it only shows once the line has got there */}
      <line
        {...ends}
        strokeWidth={ARROW_WIDTH}
        markerEnd="url(#lc-arrowhead)"
        style={{ animation: `lc-arrowhead ${SIGN_MS}ms ease-out backwards` }}
      />
    </svg>
  );
};
