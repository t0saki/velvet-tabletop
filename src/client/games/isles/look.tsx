import React from 'react';
import { ISLES_RESOURCES, type IslesCards, type IslesResource, type IslesTerrain } from '../../../shared/types/isles.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { RESOURCE_NAMES } from './text.js';

/** Printing inks of the island and the pieces: they tell things apart, they are not house colours. */
export const INK = '#14161b';
export const PAPER = 'var(--color-paper)';
export const TERRAIN_COLORS: Record<IslesTerrain, string> = {
  wood: '#3b6a4b',
  brick: '#b4502f',
  wool: '#93ab58',
  grain: '#dba63a',
  ore: '#76828f',
  desert: '#cfba8c',
};

/** Colour and emblem of every seat; the emblem is for everyone who cannot tell two colours apart. */
export const PLAYER_COLORS = ['#e8453c', '#3f8efc', '#f8f3e6', '#a463ee', '#2cc7bd', '#ff9fc6'];
/** Drawn around 0,0 and about 2 wide. */
const EMBLEMS = [
  'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0Z',
  'M0-1.05 1.1.9H-1.1Z',
  'M-.9-.9H.9V.9H-.9Z',
  'M0-1.25 1.05 0 0 1.25-1.05 0Z',
  'M-.38-1.1H.38V-.38H1.1V.38H.38V1.1H-.38V.38H-1.1V-.38H-.38Z',
  'M0-1.25.34-.4 1.2-.39.53.15.76 1 0 .5-.76 1-.53.15-1.2-.39-.34-.4Z',
];
export const Emblem: React.FC<{ color: number; x?: number; y?: number; size: number; fill?: string }> = ({
  color,
  x = 0,
  y = 0,
  size,
  fill = INK,
}) => <path d={EMBLEMS[color]} transform={`translate(${x} ${y}) scale(${size})`} fill={fill} />;

/** A player's picture with their colour around it and their emblem at the lower right. */
export const Settler: React.FC<{ seat: PlayerSeat | undefined; color: number; className?: string }> = ({
  seat,
  color,
  className = 'h-9 w-9',
}) => (
  <span className={`relative block shrink-0 ${className}`}>
    <Face seat={seat} ring="border-[0.16rem]" ringColor={PLAYER_COLORS[color]} className="h-full w-full" />
    <svg viewBox="-2 -2 4 4" aria-hidden className="absolute -right-[8%] -bottom-[8%] h-[46%] w-[46%]">
      <circle r="1.85" fill={PLAYER_COLORS[color]} stroke={INK} strokeWidth="0.3" />
      <Emblem color={color} size={0.95} />
    </svg>
  </span>
);

const outline = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** Drawn on 48 by 48. */
const GOODS: Record<IslesResource, React.ReactNode> = {
  wood: (
    <g {...outline}>
      {[[13.5, 33.5], [34.5, 33.5], [24, 15.5]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="10.3" fill="#8b5a2f" />
          <circle cx={x} cy={y} r="6.4" fill="#eed3a2" stroke="none" />
          <circle cx={x} cy={y} r="2.4" fill="none" stroke="#8b5a2f" strokeWidth="1.8" />
        </g>
      ))}
    </g>
  ),
  brick: (
    <g {...outline} fill="#e0744a">
      <path d="M13 6H35V18H13Z" />
      <path d="M3 19.5H23V31.5H3ZM25 19.5H45V31.5H25Z" />
      <path d="M13 33H35V44H13Z" />
      <path d="M16.5 10H28M6.5 23.500H16M28.500 23.500H38M16.5 37H28" stroke="#ffd9c0" strokeWidth="2.2" />
    </g>
  ),
  wool: (
    <g {...outline}>
      <path d="M15 34V43M27 34V43" strokeWidth="4" />
      <path
        d="M12 35.500C4 35 3 25 9 22.500 7 14 16 9 21 13.500 25 8 35 10 35 17.500 41 20 40 34 31 35.500Z"
        fill={PAPER}
      />
      <path d="M14 24c2 3 5 3 7 0M23 27c2 3 5 3 7 0" fill="none" strokeWidth="2" />
      <path d="M33 17c5-3 11-1 12 4 1 6-3 11-7 10-4-1-6-8-5-14Z" fill={INK} stroke={PAPER} strokeWidth="1.6" />
    </g>
  ),
  grain: (
    <g {...outline}>
      <path d="M24 46C24 34 24 24 24 14" fill="none" strokeWidth="4.5" />
      <path d="M24 45C24 34 24 24 24 14" fill="none" stroke="#f7cf62" strokeWidth="2" />
      <g fill="#f7cf62" strokeWidth="2.2">
        <path d="M24 13C19.500 9 20.500 4 24 1.500 27.500 4 28.500 9 24 13Z" />
        {[12, 21, 30].map((y) => (
          <React.Fragment key={y}>
            <path d={`M23 ${y + 9}C16 ${y + 9} 12 ${y + 5} 12 ${y - 1} 18 ${y - 1} 22.500 ${y + 3} 23 ${y + 9}Z`} />
            <path d={`M25 ${y + 9}C32 ${y + 9} 36 ${y + 5} 36 ${y - 1} 30 ${y - 1} 25.500 ${y + 3} 25 ${y + 9}Z`} />
          </React.Fragment>
        ))}
      </g>
    </g>
  ),
  ore: (
    <g {...outline}>
      <path d="M5 34 12 15 25 6 39 14 44 32 34 43H14Z" fill="#a5b2c1" />
      <path d="M25 6 39 14 44 32 34 43 28 25Z" fill="#5d6a7b" />
      <path d="M12 15 28 25 14 43" fill="none" strokeWidth="2" />
      <path d="M14.500 19 23 11" stroke={PAPER} strokeWidth="2.6" />
    </g>
  ),
};

/** For use inside another drawing: centred on 0,0 and `size` wide. */
export const Goods: React.FC<{ kind: IslesResource; size: number }> = ({ kind, size }) => (
  <g transform={`scale(${size / 48}) translate(-24 -24)`}>{GOODS[kind]}</g>
);

export const ResourceIcon: React.FC<{ kind: IslesResource; className?: string }> = ({ kind, className = 'h-5 w-5' }) => {
  const { pick } = useI18n();
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={pick(RESOURCE_NAMES[kind])} className={`shrink-0 ${className}`}>
      {GOODS[kind]}
    </svg>
  );
};

/** One kind of card with how many, such as "wood 2". */
const ResourceCard: React.FC<{ kind: IslesResource; count?: number; className?: string; iconClass?: string }> = ({
  kind,
  count,
  className = '',
  iconClass = 'h-5 w-5',
}) => (
  <span
    className={`inline-flex items-center justify-center gap-[0.25em] rounded-[0.45em] border border-ink/60 px-[0.3em] py-[0.15em] font-black tabular-nums text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.9)] ${className}`}
    style={{ background: TERRAIN_COLORS[kind] }}
  >
    <ResourceIcon kind={kind} className={iconClass} />
    {count !== undefined && <span>{count}</span>}
  </span>
);

/** Behind the island. */
export const SEA_CLASS = 'bg-[radial-gradient(circle_at_50%_45%,#1f5560,#0c222b_80%)]';

export const CardList: React.FC<{ cards: IslesCards; className?: string; iconClass?: string }> = ({ cards, className, iconClass }) => (
  <>
    {ISLES_RESOURCES.filter((r) => cards[r] > 0).map((r) => (
      <ResourceCard key={r} kind={r} count={cards[r]} className={className} iconClass={iconClass} />
    ))}
  </>
);
