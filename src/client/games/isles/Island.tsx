import React from 'react';
import {
  ISLES_MAPS,
  pipsOf,
  type IslesHarbour,
  type IslesIsland,
  type IslesMap,
  type IslesPieces,
} from '../../../shared/types/isles.js';
import { Emblem, Goods, INK, PAPER, PLAYER_COLORS, TERRAIN_COLORS } from './look.js';
import { PirateShip, Road, TERRAIN_ART, Town, Village } from './pieces.js';

/** Sides of a hexagon are 100 units; the map counts half widths and half sides. */
const HALF_WIDTH = 86.6;
const HALF_SIDE = 50;
const SEA = { x: 118, y: 66 };
const HEXAGON = 'M0-100 86.6-50 86.6 50 0 100-86.6 50-86.6-50Z';

interface Spot {
  x: number;
  y: number;
}
export const placeOf = (p: Spot): Spot => ({ x: p.x * HALF_WIDTH, y: p.y * HALF_SIDE });
export const middleOf = (map: IslesMap, path: number): Spot => {
  const [a, b] = map.paths[path].ends.map((id) => placeOf(map.spots[id]));
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
};
/** The part of the drawing that is shown, for turning a tap into a place on the island. */
export const viewOf = (map: IslesMap) => ({
  x: -SEA.x,
  y: -SEA.y,
  width: map.width * HALF_WIDTH + 2 * SEA.x,
  height: map.height * HALF_SIDE + 2 * SEA.y,
});

export interface IslandChoices {
  spots?: readonly number[];
  paths?: readonly number[];
  hexes?: readonly number[];
  /** Corners with a village that can grow. */
  homes?: readonly number[];
  /** The best of `spots`. */
  stars?: readonly number[];
  /** Corners worth heading for with a road; only for looking at. */
  goals?: readonly number[];
}
/** The piece a player is about to place. */
export type Ghost = { kind: 'village' | 'town' | 'road' | 'pirate'; at: number };

const KEYFRAMES = `
@keyframes isles-pop { from { transform: scale(2.2); opacity: 0; } }
@keyframes isles-glow { 0%, 100% { opacity: 1; } 50% { opacity: 0.8; } }
.isles-pop { animation: isles-pop 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
.isles-glow { animation: isles-glow 1.3s ease-in-out infinite; }`;

const move = ({ x, y }: Spot) => `translate(${x} ${y})`;

const NumberToken: React.FC<{ n: number; faded?: boolean }> = ({ n, faded }) => {
  const hot = n === 6 || n === 8;
  const pips = pipsOf(n);
  return (
    <g transform="translate(0 32)" opacity={faded ? 0.4 : 1}>
      <circle r="35" fill={PAPER} stroke={INK} strokeWidth="5" />
      <text
        y="8"
        textAnchor="middle"
        fontSize={hot ? 45 : 40}
        fontWeight="900"
        letterSpacing="-2"
        fill={hot ? '#b3261e' : INK}
      >
        {n}
      </text>
      {Array.from({ length: pips }, (_, i) => (
        <circle key={i} cx={(i - (pips - 1) / 2) * 9} cy="20" r="3.400" fill={hot ? '#b3261e' : INK} />
      ))}
    </g>
  );
};

const Harbour: React.FC<{ map: IslesMap; harbour: IslesHarbour }> = ({ map, harbour: { path, kind } }) => {
  const { ends, hexes } = map.paths[path];
  const middle = middleOf(map, path);
  const land = placeOf(map.hexes[hexes[0]]);
  const reach = 66 / Math.hypot(middle.x - land.x, middle.y - land.y);
  const sign = { x: middle.x + (middle.x - land.x) * reach, y: middle.y + (middle.y - land.y) * reach };
  return (
    <>
      {ends.map((id) => {
        const { x, y } = placeOf(map.spots[id]);
        return (
          <g key={id} strokeLinecap="round">
            <path d={`M${x} ${y}L${sign.x} ${sign.y}`} stroke={INK} strokeWidth="15" />
            <path d={`M${x} ${y}L${sign.x} ${sign.y}`} stroke="#b98a52" strokeWidth="8" strokeDasharray="5 11" />
          </g>
        );
      })}
      <g transform={move(sign)}>
        <rect x="-50" y="-24" width="100" height="48" rx="14" fill={PAPER} stroke={INK} strokeWidth="5" />
        {kind === 'any' ? (
          <text y="11" textAnchor="middle" fontSize="32" fontWeight="900" fill={INK}>
            3:1
          </text>
        ) : (
          <>
            <g transform="translate(-26 0)">
              <Goods kind={kind} size={36} />
            </g>
            <text x="20" y="10" textAnchor="middle" fontSize="28" fontWeight="900" letterSpacing="-1" fill={INK}>
              2:1
            </text>
          </>
        )}
      </g>
    </>
  );
};

/** Sea, land, numbers and harbours never change during a match, and a view belongs to one match. */
const Ground = React.memo<{ island: IslesIsland }>(
  ({ island }) => {
    const map = ISLES_MAPS[island.size];
    const view = viewOf(map);
    const shore = map.hexes.map((h) => (
      <path key={h.id} d={HEXAGON} transform={move(placeOf(h))} />
    ));
    return (
      <>
        <defs>
          <pattern id="isles-waves" width="150" height="70" patternUnits="userSpaceOnUse">
            <path
              d="M8 22q11-12 22 0t22 0M84 56q11-12 22 0t22 0"
              fill="none"
              stroke={PAPER}
              strokeOpacity="0.13"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </pattern>
        </defs>
        <rect {...view} fill="url(#isles-waves)" />
        <g strokeLinejoin="round">
          <g stroke={PAPER} strokeOpacity="0.22" strokeWidth="58">
            {shore}
          </g>
          <g stroke="#e6d2a0" strokeWidth="32">
            {shore}
          </g>
        </g>
        {island.harbours.map((h) => (
          <Harbour key={h.path} map={map} harbour={h} />
        ))}
        {map.hexes.map((h) => (
          <g key={h.id} transform={move(placeOf(h))}>
            <path d={HEXAGON} fill={TERRAIN_COLORS[island.terrain[h.id]]} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
            {TERRAIN_ART[island.terrain[h.id]]}
            {island.numbers[h.id] > 0 && <NumberToken n={island.numbers[h.id]} />}
          </g>
        ))}
      </>
    );
  },
  () => true,
);

const roadTransform = (map: IslesMap, path: number) => {
  const [a, b] = map.paths[path].ends.map((id) => placeOf(map.spots[id]));
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return `${move(middleOf(map, path))} rotate(${angle})`;
};

const RoadPiece: React.FC<{ map: IslesMap; path: number; color: number }> = ({ map, path, color }) => (
  <>
    <g transform={roadTransform(map, path)}>
      <g className="isles-pop">
        <Road color={color} />
      </g>
    </g>
    <g transform={move(middleOf(map, path))}>
      <circle r="11.500" fill={PLAYER_COLORS[color]} stroke={INK} strokeWidth="3.500" />
      <Emblem color={color} size={6} />
    </g>
  </>
);

const Pieces: React.FC<{ map: IslesMap; players: ReadonlyArray<IslesPieces & { color: number }> }> = ({ map, players }) => {
  const buildings = players.flatMap((p) => [
    ...p.villages.map((spot) => ({ spot, color: p.color, Piece: Village })),
    ...p.towns.map((spot) => ({ spot, color: p.color, Piece: Town })),
  ]);
  return (
    <>
      {players.flatMap((p) => p.roads.map((path) => <RoadPiece key={path} map={map} path={path} color={p.color} />))}
      {/* From back to front, so a tower never hides behind the house above it. */}
      {buildings
        .sort((a, b) => map.spots[a.spot].y - map.spots[b.spot].y)
        .map(({ spot, color, Piece }) => (
          <g key={`${spot}${Piece === Town}`} transform={move(placeOf(map.spots[spot]))}>
            <g className="isles-pop">
              <Piece color={color} />
            </g>
          </g>
        ))}
    </>
  );
};

const STAR = 'M0-30 8.800-10.500 29-8.500 13.500 5.500 18.500 26 0 15-18.500 26-13.500 5.500-29-8.500-8.800-10.500Z';

const Choices: React.FC<{ map: IslesMap; choices: IslandChoices; dimmed: boolean }> = ({ map, choices, dimmed }) => (
  <g className={dimmed ? undefined : 'isles-glow'} opacity={dimmed ? 0.55 : 1}>
    {choices.hexes?.map((id) => (
      <path
        key={id}
        d={HEXAGON}
        transform={`${move(placeOf(map.hexes[id]))} scale(0.88)`}
        fill="none"
        stroke="var(--color-gold-bright)"
        strokeWidth="10"
        strokeDasharray="26 12"
      />
    ))}
    {choices.goals?.map((id) => (
      <g key={id} transform={move(placeOf(map.spots[id]))} fill="none">
        <circle r="17" stroke={INK} strokeWidth="17" />
        <circle r="17" stroke={PAPER} strokeWidth="9" />
      </g>
    ))}
    {choices.paths?.map((id) => (
      <g key={id} transform={roadTransform(map, id)} strokeLinecap="round">
        <path d="M-25 0H25" stroke={INK} strokeWidth="38" />
        <path d="M-25 0H25" stroke={PAPER} strokeWidth="28" />
        <path d="M-25 0H25" stroke="var(--color-gold-bright)" strokeWidth="18" />
      </g>
    ))}
    {choices.homes?.map((id) => (
      <g key={id} transform={move(placeOf(map.spots[id]))} fill="none">
        <circle r="50" stroke={INK} strokeWidth="18" />
        <circle r="50" stroke="var(--color-gold-bright)" strokeWidth="11" />
      </g>
    ))}
    {choices.spots?.map((id) => (
      <g key={id} transform={move(placeOf(map.spots[id]))} fill="var(--color-gold-bright)" stroke={INK} strokeWidth="5.500" strokeLinejoin="round">
        {choices.stars?.includes(id) ? <path d={STAR} transform="scale(1.300)" /> : <circle r={choices.stars ? 13 : 24} />}
      </g>
    ))}
  </g>
);

const GhostPiece: React.FC<{ map: IslesMap; ghost: Ghost; color: number }> = ({ map, ghost: { kind, at }, color }) => {
  if (kind === 'pirate') return null;
  const Piece = { village: Village, town: Town, road: Road }[kind];
  return (
    <g transform={kind === 'road' ? roadTransform(map, at) : move(placeOf(map.spots[at]))}>
      <circle r="56" fill="var(--color-gold)" fillOpacity="0.3" stroke="var(--color-gold-bright)" strokeWidth="7" />
      <Piece color={color} />
    </g>
  );
};

export const Island: React.FC<{
  island: IslesIsland;
  players: ReadonlyArray<IslesPieces & { color: number }>;
  pirate: number;
  /** While these produce, the rest of the island steps back. */
  lit?: ReadonlySet<number> | null;
  choices?: IslandChoices;
  ghost?: Ghost | null;
  /** Whose piece the ghost is. */
  color?: number;
  className?: string;
}> = ({ island, players, pirate, lit, choices, ghost = null, color = 0, className }) => {
  const map = ISLES_MAPS[island.size];
  const { x, y, width, height } = viewOf(map);
  const pirateAt = ghost?.kind === 'pirate' ? ghost.at : pirate;
  const pirateHex = placeOf(map.hexes[pirateAt]);
  return (
    <svg viewBox={`${x} ${y} ${width} ${height}`} className={className} data-island aria-hidden>
      <style href="isles-island" precedence="default">
        {KEYFRAMES}
      </style>
      <Ground island={island} />
      {lit &&
        map.hexes.map((h) =>
          lit.has(h.id) ? (
            <path
              key={h.id}
              d={HEXAGON}
              transform={`${move(placeOf(h))} scale(0.97)`}
              fill="var(--color-gold-bright)"
              fillOpacity="0.22"
              stroke="var(--color-gold-bright)"
              strokeWidth="13"
              strokeLinejoin="round"
            />
          ) : (
            <path key={h.id} d={HEXAGON} transform={move(placeOf(h))} fill={INK} fillOpacity="0.55" />
          ),
        )}
      <g transform={move(pirateHex)}>
        {/* Its number does not count while the pirate is here. */}
        {island.numbers[pirateAt] > 0 && <circle cy="32" r="37" fill={INK} fillOpacity="0.62" />}
        <g key={pirateAt} className="isles-pop">
          <PirateShip />
        </g>
      </g>
      <Pieces map={map} players={players} />
      {choices && <Choices map={map} choices={choices} dimmed={ghost !== null} />}
      {ghost && <GhostPiece map={map} ghost={ghost} color={color} />}
    </svg>
  );
};
