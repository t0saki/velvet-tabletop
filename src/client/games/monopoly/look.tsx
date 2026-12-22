import React from 'react';
import {
  BadgeAlert,
  CircleHelp,
  Flag,
  Gem,
  Landmark,
  LockKeyhole,
  PartyPopper,
  TrainFront,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { PlayerSeat } from '../../../shared/types.js';
import type { MonopolyGroup, MonopolyHolding, MonopolyTile } from '../../../shared/types/monopoly.js';
import { Face } from '../../ui/Face.js';

/** Colours of the printed board and of the ten pieces: they tell things apart, they are not house colours. */
const GROUP_COLORS: Record<MonopolyGroup, string> = {
  violet: '#8468c9',
  emerald: '#3a9a72',
  copper: '#d0713a',
  sapphire: '#3f83c4',
  rose: '#c9668f',
  ruby: '#b8343c',
  gold: 'var(--color-gold)',
};
export const PLAYER_COLORS = [
  '#f0563c',
  '#3f8efc',
  '#ffd23f',
  '#35c281',
  '#b065f2',
  '#ff8fc4',
  '#22c7d6',
  '#a8744a',
  '#dfe6ee',
  '#9bd63c',
];

const ICONS: Partial<Record<MonopolyTile['kind'], LucideIcon>> = {
  station: TrainFront,
  utility: Zap,
  start: Flag,
  chance: CircleHelp,
  vault: Landmark,
  tax: Gem,
  jail: LockKeyhole,
  park: PartyPopper,
  go_jail: BadgeAlert,
};

export const tileColor = (tile: MonopolyTile) =>
  tile.kind === 'street' ? GROUP_COLORS[tile.group] : tile.kind === 'station' ? '#8b98ab' : tile.kind === 'utility' ? '#5f7f8f' : undefined;

export const TileIcon: React.FC<{ tile: MonopolyTile; className?: string }> = ({ tile, className }) => {
  const Icon = ICONS[tile.kind];
  return Icon ? <Icon aria-hidden className={className} /> : null;
};

/** A player's picture inside a ring of their colour: the piece on the board and the owner everywhere else. */
export const Piece: React.FC<{
  seat: PlayerSeat | undefined;
  color: number;
  className?: string;
}> = ({ seat, color, className = 'h-9 w-9' }) => (
  <Face seat={seat} ring="border-[0.18rem]" ringColor={PLAYER_COLORS[color]} className={className} />
);

/** One property in a row of small ones: group colour, icon, and how many floors stand on it. */
export const DeedChip: React.FC<{ tile: MonopolyTile; holding: MonopolyHolding; className?: string }> = ({
  tile,
  holding,
  className = 'h-5 w-5 text-2xs',
}) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center rounded-[0.25rem] font-black text-ink ${className}`}
    style={{ background: tileColor(tile) }}
  >
    {holding.floors > 0 ? holding.floors : <TileIcon tile={tile} className="h-3/4 w-3/4" />}
  </span>
);

/** Little houses, one per floor. */
export const Floors: React.FC<{ count: number; className?: string }> = ({ count, className = 'h-2.5' }) => (
  <span className={`flex items-end gap-[0.15em] ${className}`} aria-hidden>
    {Array.from({ length: count }, (_, i) => (
      <svg key={i} viewBox="0 0 10 10" className="h-full" fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth="0.8">
        <path d="M1 9.5 V4.6 L5 1 L9 4.6 V9.5 Z" />
      </svg>
    ))}
  </span>
);

const PIPS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[2, 2]],
  2: [[1, 1], [3, 3]],
  3: [[1, 1], [2, 2], [3, 3]],
  4: [[1, 1], [1, 3], [3, 1], [3, 3]],
  5: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  6: [[1, 1], [1, 3], [2, 1], [2, 3], [3, 1], [3, 3]],
};

export const Die: React.FC<{ face: number; className?: string }> = ({ face, className = 'h-10 w-10' }) => (
  <svg viewBox="0 0 40 40" className={`drop-shadow-lg ${className}`} role="img" aria-label={String(face)}>
    <rect x="1" y="1" width="38" height="38" rx="8" fill="var(--color-paper)" stroke="var(--color-gold)" strokeWidth="1.2" />
    {PIPS[face].map(([row, col]) => (
      <circle key={`${row}${col}`} cx={col * 10} cy={row * 10} r={face === 1 ? 4.6 : 3.4} fill={face === 1 ? '#a3212e' : 'var(--color-ink)'} />
    ))}
  </svg>
);
