import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  onenightIsMiddle,
  onenightTeamOf,
  type OnenightOut,
  type OnenightPlace,
  type OnenightPublicState,
  type OnenightRole,
} from '../../../shared/types/onenight.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { ROLES } from './roles.js';
import { middleNumber } from './storyText.js';
import type { Reveal } from './useReveal.js';

const TEAM_COLOR = {
  village: 'text-sky-200',
  wolves: 'text-rose-300',
  tanner: 'text-amber-200',
} as const;
export const roleColor = (role: OnenightRole) => TEAM_COLOR[onenightTeamOf(role)];

export const RoleName: React.FC<{ role: OnenightRole; className?: string }> = ({ role, className = '' }) => (
  <span className={`${roleColor(role)} ${className}`}>{useI18n().pick(ROLES[role].name)}</span>
);

/** The picture of a role, 3:4. Without the picture the card still says what it is. */
export const RoleArt: React.FC<{ role: OnenightRole; className?: string }> = ({ role, className = '' }) => {
  const { pick, lang } = useI18n();
  const [missing, setMissing] = useState(false);
  const shape = `block aspect-3/4 shrink-0 rounded-[6%] ${className}`;
  if (missing) {
    const name = pick(ROLES[role].name);
    const width = name.length * (lang === 'zh' ? 1.1 : 0.68);
    return (
      <svg viewBox="0 0 90 120" className={`bg-paper ${shape}`}>
        <rect x="4" y="4" width="82" height="112" rx="3" className="fill-none stroke-ink" strokeWidth="2.5" />
        <text
          x="45"
          y="60"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={Math.min(26, 76 / width)}
          className="title-display fill-ink"
        >
          {name}
        </text>
      </svg>
    );
  }
  return (
    <img src={`/images/roles/${role}.webp`} alt="" onError={() => setMissing(true)} className={`object-cover ${shape}`} />
  );
};

/** A card that shows its back until it is turned. The role is only on the page once it is open. */
export const FlipCard: React.FC<{ role: OnenightRole | undefined; open: boolean; className?: string }> = ({
  role,
  open,
  className = '',
}) => {
  const isOpen = open && role !== undefined;
  const side = 'backface-hidden absolute inset-0 h-full w-full rounded-[6%]';
  return (
    <span className={`perspective-1000 relative block aspect-3/4 shrink-0 ${className}`}>
      <span
        className={`preserve-3d absolute inset-0 transition-transform duration-500 ${isOpen ? 'rotate-y-180' : ''}`}
      >
        <span
          className={`${side} border border-gold/60 bg-cover bg-center`}
          style={{ backgroundImage: 'url(/images/card-back.webp)' }}
        />
        {isOpen && (
          <span className={`${side} rotate-y-180 shadow-xl`}>
            <RoleArt role={role} className="h-full w-full" />
          </span>
        )}
      </span>
    </span>
  );
};

export const NameTag: React.FC<{ seat: PlayerSeat | undefined; className?: string }> = ({ seat, className = '' }) => (
  <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
    <Face seat={seat} className="h-[1.7em] w-[1.7em]" />
    <span className="truncate">{seat?.name}</span>
  </span>
);

/** A shot of the hunter comes as a surprise: that player only joins the row when it is their turn. */
export const shownOuts = (pub: OnenightPublicState, { called }: Reveal): OnenightOut[] =>
  (pub.outs ?? []).filter(({ shotBy }, i) => !shotBy || i < called);

/** How many players fit side by side on the TV. */
export const columnsFor = (players: number) => (players <= 4 ? 2 : Math.ceil(players / 2));

/** Dealt card, arrow, final card; one card only when nothing changed. */
export const CardChange: React.FC<{ from: OnenightRole; to: OnenightRole; className: string }> = ({
  from,
  to,
  className,
}) => (
  <span className="flex shrink-0 items-center gap-[0.25em]">
    {from !== to && (
      <>
        <RoleArt role={from} className={`opacity-60 ${className}`} />
        <ChevronRight className="h-[1.2em] w-[1.2em] text-gold" strokeWidth={2.5} />
      </>
    )}
    <RoleArt role={to} className={className} />
  </span>
);

/** Whoever holds the place: a face for a player, a numbered card for the middle. */
export const PlaceMark: React.FC<{ place: OnenightPlace; seatOf: SeatOf; className: string }> = ({
  place,
  seatOf,
  className,
}) =>
  onenightIsMiddle(place) ? (
    <span
      className={`title-display flex aspect-3/4 items-center justify-center rounded-md border border-gold/70 bg-cover bg-center text-ivory ${className}`}
      style={{ backgroundImage: 'linear-gradient(rgb(11 13 19 / 0.55), rgb(11 13 19 / 0.55)), url(/images/card-back.webp)' }}
    >
      {middleNumber(place)}
    </span>
  ) : (
    <Face seat={seatOf(place)} className={`aspect-square ${className}`} />
  );

/**
 * Tiles in rows of equal height, the last row centred. Every tile spans two of the grid's columns,
 * so that half a tile of room can be left in front of it.
 */
export function TileGrid<T>({
  items,
  columns,
  children,
}: {
  items: readonly T[];
  columns: number;
  children: (item: T, style: React.CSSProperties) => React.ReactNode;
}): React.ReactElement {
  const inLastRow = items.length % columns || columns;
  const startOfLastRow = items.length - inLastRow;
  return (
    <ul
      className="grid h-full min-h-0 auto-rows-fr gap-4"
      style={{ gridTemplateColumns: `repeat(${columns * 2}, minmax(0, 1fr))` }}
    >
      {items.map((item, i) =>
        children(item, { gridColumn: i === startOfLastRow ? `${columns - inLastRow + 1} / span 2` : 'span 2' }),
      )}
    </ul>
  );
}
