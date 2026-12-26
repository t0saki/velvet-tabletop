import React from 'react';
import type { ClientEvent } from '../../../shared/protocol.js';
import type { IslesPublicState } from '../../../shared/types/isles.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { Island } from './Island.js';
import { SEA_CLASS, Settler } from './look.js';
import { ScoreLine } from './Players.js';

export const TvEnd: React.FC<{
  pub: IslesPublicState;
  seatOf: SeatOf;
  isHost: boolean;
  onEmit: (event: ClientEvent, payload?: object) => unknown;
}> = ({ pub, seatOf, isHost, onEmit }) => {
  const colorOf = (id: string) => pub.players.find((p) => p.playerId === id)!.color;
  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_34rem] gap-8">
      <div className="flex min-h-0 flex-col justify-between gap-4">
        <ol className="flex min-h-0 flex-1 flex-col justify-center gap-2">
          {pub.rankings!.map((r) => {
            const first = r.place === 1;
            return (
              <li
                key={r.playerId}
                className={`velvet-panel flex items-center gap-4 px-5 ${first ? 'border-gold bg-gold/15 py-2.5' : 'py-2'}`}
              >
                <span className="title-display w-8 text-center text-3xl text-gold-soft">{r.place}</span>
                <Settler seat={seatOf(r.playerId)} color={colorOf(r.playerId)} className={first ? 'h-16 w-16' : 'h-12 w-12'} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-bold ${first ? 'title-display text-3xl text-gold-soft' : 'text-xl'}`}>{seatOf(r.playerId)?.name}</p>
                  <ScoreLine ranking={r} className="text-base text-slate-200" />
                </div>
                <div className="text-right">
                  <p className={`title-display leading-none tabular-nums ${first ? 'text-5xl' : 'text-3xl'}`}>{r.total}</p>
                  <Points value={r.points} className="text-base" />
                </div>
              </li>
            );
          })}
        </ol>
        <MatchEndActions isHost={isHost} onEmit={onEmit} />
      </div>
      <div className={`flex min-h-0 items-center justify-center overflow-hidden rounded-3xl border border-gold/30 ${SEA_CLASS}`}>
        <Island island={pub.island} players={pub.players} pirate={pub.pirate} className="h-full w-full" />
      </div>
    </div>
  );
};
