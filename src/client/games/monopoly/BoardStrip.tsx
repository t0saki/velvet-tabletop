import React, { useLayoutEffect, useRef } from 'react';
import { MONOPOLY_TILES, isIn, isProperty, rentOf, type MonopolyPublicState } from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { Floors, PLAYER_COLORS, Piece, TileIcon, tileColor } from './look.js';
import { yen } from './text.js';
import type { Stage } from './useStage.js';

/**
 * The board as one long street. It keeps the followed piece near the left, so the tiles the
 * next throw can reach are in view; swipe for the rest, tap a tile for its card.
 */
export const BoardStrip: React.FC<{
  pub: MonopolyPublicState;
  stage: Stage;
  followId: string;
  seatOf: SeatOf;
  onOpen: (tile: number) => void;
}> = ({ pub, stage, followId, seatOf, onOpen }) => {
  const { pick } = useI18n();
  const strip = useRef<HTMLDivElement>(null);
  const at = stage.positions[followId];

  // The strip starts one tile behind the piece and goes once around, so there is no edge to hit.
  const order = MONOPOLY_TILES.map((_, i) => MONOPOLY_TILES[(at + i + MONOPOLY_TILES.length - 1) % MONOPOLY_TILES.length]);
  useLayoutEffect(() => {
    strip.current?.scrollTo({ left: 0 });
  }, [at]);

  return (
    <div ref={strip} className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pt-0.5 pb-1.5 [scrollbar-width:none]">
      {order.map((tile) => {
        const holding = isProperty(tile) ? pub.properties[tile.index] : null;
        const owner = pub.players.find((p) => p.playerId === holding?.ownerId);
        const here = pub.players
          .filter((p) => isIn(p) && stage.positions[p.playerId] === tile.index)
          .sort((a, b) => Number(b.playerId === followId) - Number(a.playerId === followId));
        const pictures = here.slice(0, here.length > 3 ? 2 : 3);
        return (
          <button
            key={tile.index}
            type="button"
            onClick={() => onOpen(tile.index)}
            className={`relative flex h-31 w-19 shrink-0 flex-col overflow-hidden rounded-lg border text-center ${
              tile.index === at ? 'border-gold-bright ring-2 ring-gold/50' : 'border-white/15'
            } bg-panel`}
          >
            <span className="flex h-4 shrink-0 items-center justify-center" style={{ background: tileColor(tile) }}>
              {tile.kind === 'street' ? (
                <Floors count={holding!.floors} />
              ) : (
                isProperty(tile) && <TileIcon tile={tile} className="h-3.5 w-3.5 text-ink" />
              )}
            </span>
            {!holding && <TileIcon tile={tile} className="mx-auto h-5 w-5 shrink-0 text-gold" />}
            <span className="flex min-h-0 flex-1 items-center justify-center px-0.5 text-xs leading-tight font-bold text-ivory">
              {pick(tile.name)}
            </span>
            <span className="flex h-7 shrink-0 items-center justify-center">
              {pictures.map((p, i) => (
                <Piece
                  key={p.playerId}
                  seat={seatOf(p.playerId)}
                  color={p.color}
                  className={`h-6 w-6 ${i > 0 ? '-ml-2' : ''} ${p.playerId === followId ? 'z-10' : ''}`}
                />
              ))}
              {here.length > pictures.length && (
                <span className="ml-0.5 text-xs font-bold text-slate-200">+{here.length - pictures.length}</span>
              )}
            </span>
            <span
              className={`flex h-5 shrink-0 items-center justify-center text-2xs font-black tabular-nums ${owner ? 'text-ink' : 'text-slate-300'}`}
              style={owner && { background: PLAYER_COLORS[owner.color] }}
            >
              {tile.kind === 'utility' && owner && '×'}
              {isProperty(tile) && yen(owner ? rentOf(pub.properties, tile, 1, pub.partyTurboRent) : tile.price)}
              {tile.kind === 'park' && yen(pub.pot)}
            </span>
          </button>
        );
      })}
    </div>
  );
};
