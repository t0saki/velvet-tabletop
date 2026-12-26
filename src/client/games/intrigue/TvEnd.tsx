import React from 'react';
import { intrigueTopLiar, type IntriguePublicState } from '../../../shared/types/intrigue.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { Points } from '../../ui/results.js';
import type { Seats } from '../../ui/useSeats.js';
import type { IntrigueProps } from '../IntrigueView.js';
import { RoleCard, TopLiar } from './parts.js';
import { T } from './text.js';

/** The winner with the cards they kept to the end, and how much everybody lied. */
export const TvEnd: React.FC<{ pub: IntriguePublicState; seats: Seats } & Pick<IntrigueProps, 'isHost' | 'onEmit'>> = ({
  pub,
  seats,
  isHost,
  onEmit,
}) => {
  const { pick } = useI18n();
  const [winner, ...rest] = pub.rankings ?? [];
  if (!winner) return null;
  const liarId = intrigueTopLiar(pub.rankings!);
  const { open } = pub.players[winner.playerId];
  return (
    <div className="flex h-full flex-col gap-6">
      <div className="grid min-h-0 flex-1 grid-cols-[30rem_1fr] items-center gap-12">
        <div className="flex flex-col items-center gap-3 text-center">
          <Face seat={seats.seatOf(winner.playerId)} className="h-40 w-40" ring="border-4 border-gold" />
          <p className="title-display max-w-full truncate text-4xl text-gold-soft">{seats.nameOf(winner.playerId)}</p>
          <p className="flex items-center gap-3 text-lg text-slate-200">
            {pick(T.lies(winner.lies, winner.claims))}
            {liarId === winner.playerId && <TopLiar className="px-3 text-base" />}
          </p>
          <Points value={winner.points} className="text-xl" />
          <div className="flex items-end gap-3">
            {pub.hands?.[winner.playerId].map((role, i) => (
              <RoleCard key={`kept-${i}`} role={role} className="h-48 text-xl" />
            ))}
            {open.map((role, i) => (
              <RoleCard key={`open-${i}`} role={role} className="h-36 text-base" muted />
            ))}
          </div>
        </div>
        <ol className="space-y-3">
          {rest.map(({ playerId, place, points, claims, lies }) => {
            const { bet } = pub.players[playerId];
            const won = bet?.onId === winner.playerId;
            return (
              <li key={playerId} className="velvet-panel flex h-21 items-center gap-4 px-5">
                <span className="title-display w-8 text-center text-3xl text-gold-soft">{place}</span>
                <Face seat={seats.seatOf(playerId)} className="h-14 w-14" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xl font-bold text-ivory">{seats.nameOf(playerId)}</span>
                  <span className="flex items-center gap-3 text-base text-slate-300">
                    {pick(T.lies(lies, claims))}
                    {liarId === playerId && <TopLiar className="px-3 text-base" />}
                  </span>
                </span>
                {bet?.onId && (
                  <span className={`max-w-56 truncate text-base ${won ? 'text-gold-soft' : 'text-slate-400'}`}>
                    {pick(won ? T.betWon : T.betOn(seats.nameOf(bet.onId)))}
                  </span>
                )}
                <Points value={points} className="text-xl" />
              </li>
            );
          })}
        </ol>
      </div>
      <MatchEndActions isHost={isHost} onEmit={onEmit} />
    </div>
  );
};
