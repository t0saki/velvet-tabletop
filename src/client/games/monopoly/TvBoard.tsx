import React from 'react';
import {
  MONOPOLY_TILES,
  isIn,
  isProperty,
  rentOf,
  type MonopolyPublicState,
  type MonopolyTile,
} from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { Floors, PLAYER_COLORS, Piece, TileIcon, tileColor } from './look.js';
import { yen } from './text.js';
import type { Stage } from './useStage.js';

const COLS = 9;
const ROWS = 7;

/** Clockwise from the top left; column and row count from 0. */
export function cellOf(index: number): { col: number; row: number } {
  if (index <= 8) return { col: index, row: 0 };
  if (index <= 14) return { col: 8, row: index - 8 };
  if (index <= 22) return { col: 22 - index, row: 6 };
  return { col: 0, row: 28 - index };
}

const TileCell: React.FC<{ tile: MonopolyTile; pub: MonopolyPublicState; lit: boolean }> = ({ tile, pub, lit }) => {
  const { pick } = useI18n();
  const { col, row } = cellOf(tile.index);
  const holding = isProperty(tile) ? pub.properties[tile.index] : null;
  const owner = pub.players.find((p) => p.playerId === holding?.ownerId);
  const frame = lit ? 'z-10 ring-4 ring-gold-bright' : '';
  return (
    <div
      className={`relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md border border-gold/25 ${
        holding ? 'bg-panel' : 'bg-panel-raised'
      } ${frame}`}
      style={{ gridColumn: col + 1, gridRow: row + 1 }}
    >
      {holding ? (
        <>
          <div className="flex h-[17%] shrink-0 items-center justify-center" style={{ background: tileColor(tile) }}>
            {tile.kind === 'street' ? (
              <Floors count={holding.floors} className="h-[0.75rem]" />
            ) : (
              <TileIcon tile={tile} className="h-[0.8rem] w-[0.8rem] text-ink" />
            )}
          </div>
          <p className="flex min-h-0 flex-1 items-start justify-center px-0.5 pt-[0.15rem] text-center text-[1rem] leading-[1.08] font-bold text-ivory">
            {pick(tile.name)}
          </p>
          {owner && isProperty(tile) ? (
            <div
              className="flex h-[24%] shrink-0 items-center justify-end px-1 text-[0.95rem] font-black tabular-nums text-ink"
              style={{ background: PLAYER_COLORS[owner.color] }}
            >
              {tile.kind === 'utility' && '×'}
              {yen(rentOf(pub.properties, tile, 1, pub.partyTurboRent))}
            </div>
          ) : (
            <div className="flex h-[24%] shrink-0 items-center justify-end px-1 text-[0.95rem] tabular-nums text-slate-300">
              {isProperty(tile) && yen(tile.price)}
            </div>
          )}
        </>
      ) : (
        <div className="flex h-full flex-col items-center pt-[8%] text-center">
          <p className="px-0.5 text-[1rem] leading-[1.08] font-bold text-gold-soft">{pick(tile.name)}</p>
          {tile.kind === 'park' && <p className="text-[0.95rem] font-black tabular-nums text-ivory">{yen(pub.pot)}</p>}
          <TileIcon tile={tile} className="mt-1 h-[1.5rem] w-[1.5rem] text-gold" />
        </div>
      )}
    </div>
  );
};

/** Pieces line up from the lower left, in two rows when it is crowded, so the rent on the right stays readable. */
function pieceOffset(place: number, count: number): { x: number; y: number } {
  const perRow = count > 4 ? 5 : count;
  return { x: 0.17 + (place % perRow) * 0.165, y: count > perRow && place < perRow ? 0.56 : 0.83 };
}

const Pieces: React.FC<{ pub: MonopolyPublicState; stage: Stage; seatOf: SeatOf }> = ({
  pub,
  stage,
  seatOf,
}) => {
  const living = pub.players.filter(isIn);
  return living.map((p) => {
    const at = stage.positions[p.playerId];
    const here = living.filter((q) => stage.positions[q.playerId] === at);
    const { col, row } = cellOf(at);
    const { x, y } = pieceOffset(here.indexOf(p), here.length);
    const active = p.playerId === pub.activePlayerId;
    return (
      <span
        key={p.playerId}
        className={`absolute transition-[left,top] duration-150 ease-linear ${active ? 'z-30' : 'z-20'}`}
        style={{ left: `${((col + x) / COLS) * 100}%`, top: `${((row + y) / ROWS) * 100}%` }}
      >
        <Piece
          seat={seatOf(p.playerId)}
          color={p.color}
          className={`-translate-x-1/2 -translate-y-1/2 shadow-lg transition-[width,height] ${
            active ? 'h-[2.3rem] w-[2.3rem] ring-2 ring-ink' : 'h-[1.65rem] w-[1.65rem]'
          }`}
        />
      </span>
    );
  });
};

export const TvBoard: React.FC<{
  pub: MonopolyPublicState;
  stage: Stage;
  /** Tile the table is talking about. */
  lit: number | null;
  seatOf: SeatOf;
  children: React.ReactNode;
}> = ({ pub, stage, lit, seatOf, children }) => (
  <div className="relative grid h-full min-w-0 grid-cols-9 grid-rows-7 gap-1">
    {MONOPOLY_TILES.map((tile) => (
      <TileCell key={tile.index} tile={tile} pub={pub} lit={tile.index === lit} />
    ))}
    <div className="velvet-panel relative col-start-2 col-end-9 row-start-2 row-end-7 m-1 min-h-0 overflow-hidden">
      <img src="/images/stage-monopoly.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
      <div className="relative h-full">{children}</div>
    </div>
    <Pieces pub={pub} stage={stage} seatOf={seatOf} />
  </div>
);
