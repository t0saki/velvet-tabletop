import React from 'react';
import { intrigueTopLiar, type IntriguePublicState } from '../../../shared/types/intrigue.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { Seats } from '../../ui/useSeats.js';
import { RoleCard, TopLiar } from './parts.js';
import { T } from './text.js';

export const PhoneEnd: React.FC<{ pub: IntriguePublicState; me: string | undefined; seats: Seats }> = ({ pub, me, seats }) => {
  const { pick } = useI18n();
  const rankings = pub.rankings!;
  const winnerId = rankings[0].playerId;
  const liarId = intrigueTopLiar(rankings);
  return (
    <section className="velvet-panel px-4 py-4">
      <div className="mb-4 flex flex-col items-center gap-1.5 text-center">
        <Face seat={seats.seatOf(winnerId)} className="h-16 w-16" ring="border-2 border-gold" />
        <h2 className="title-display max-w-full text-xl text-gold-soft">{pick(T.winner(seats.nameOf(winnerId)))}</h2>
        <p className="text-xs text-slate-300">{pick(T.finalHand)}</p>
        <div className="flex gap-2">
          {pub.hands?.[winnerId]?.map((role, i) => <RoleCard key={i} role={role} className="h-24 text-xs" />)}
        </div>
      </div>
      <ol className="space-y-1.5">
        {rankings.map(({ playerId, place, points, claims, lies }) => {
          const { bet } = pub.players[playerId];
          return (
            <li
              key={playerId}
              className={`flex min-h-14 items-center gap-2.5 rounded-2xl border px-3 py-1.5 ${
                place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
              }`}
            >
              <span className="title-display w-5 text-center text-lg text-gold-soft">{place}</span>
              <Face seat={seats.seatOf(playerId)} className="h-9 w-9" />
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm ${playerId === me ? 'font-bold text-gold-soft' : ''}`}>{seats.nameOf(playerId)}</span>
                <span className="block text-2xs leading-snug text-slate-300">
                  <span className="flex flex-wrap items-center gap-x-1.5">
                    {pick(T.lies(lies, claims))}
                    {liarId === playerId && <TopLiar className="px-1.5" />}
                  </span>
                  {bet?.onId && (
                    <span className={`block ${bet.onId === winnerId ? 'text-gold-soft' : ''}`}>
                      {pick(bet.onId === winnerId ? T.betWon : T.betOn(seats.nameOf(bet.onId)))}
                    </span>
                  )}
                </span>
              </span>
              <Points value={points} className="text-sm" />
            </li>
          );
        })}
      </ol>
    </section>
  );
};
