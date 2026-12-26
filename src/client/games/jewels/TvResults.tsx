import React from 'react';
import type { ClientEvent } from '../../../shared/protocol.js';
import { JEWELS_COLORS, type JewelsPublicState } from '../../../shared/types/jewels.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { DiscountChip, GuestPortrait } from './look.js';
import { T, hasTie } from './text.js';

const ROW_MS = 170;

/** The list builds up from the last place; whoever won appears when it has reached the top. */
export const WinnerReveal: React.FC<{ pub: JewelsPublicState; children: React.ReactNode }> = ({ pub, children }) => (
  <div className="animate-card-deal" style={{ animationDelay: `${pub.players.length * ROW_MS}ms` }}>
    {children}
  </div>
);

export const TvResults: React.FC<{
  pub: JewelsPublicState;
  seatOf: SeatOf;
  isHost: boolean;
  onEmit: (event: ClientEvent, payload?: object) => unknown;
}> = ({ pub, seatOf, isHost, onEmit }) => {
  const { pick } = useI18n();
  const rankings = pub.rankings ?? [];
  const winners = rankings.filter((r) => r.place === 1);
  const winnerSize = winners.length > 2 ? 'h-20 w-20' : winners.length > 1 ? 'h-28 w-28' : 'h-44 w-44';
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="grid min-h-0 flex-1 grid-cols-[15rem_minmax(0,1fr)] items-center gap-8">
        <WinnerReveal pub={pub}>
          <div className="flex flex-wrap justify-center gap-2">
            {winners.map(({ playerId }) => (
              <Face key={playerId} seat={seatOf(playerId)} className={winnerSize} />
            ))}
          </div>
          <p className="title-display my-3 text-center text-5xl whitespace-nowrap text-gold-soft">{pick(T.points(winners[0]?.score ?? 0))}</p>
          {hasTie(rankings) && <p className="text-center text-base text-slate-300">{pick(T.tieRule)}</p>}
        </WinnerReveal>
        <ol className="space-y-2.5">
          {rankings.map(({ playerId, place, score, cards, points }, i) => {
            const player = pub.players.find((p) => p.playerId === playerId)!;
            return (
              <li
                key={playerId}
                className={`animate-card-deal flex h-17 items-center gap-4 rounded-2xl border px-5 ${
                  place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-panel/90'
                }`}
                style={{ animationDelay: `${(rankings.length - 1 - i) * ROW_MS}ms` }}
              >
                <span className="title-display w-7 text-center text-2xl text-gold-soft">{place}</span>
                <Face seat={seatOf(playerId)} className="h-11 w-11" />
                <span className="min-w-0 flex-1 truncate text-xl">{seatOf(playerId)?.name}</span>
                <span className="flex -space-x-2">
                  {player.guests.map((id) => (
                    <GuestPortrait key={id} guestId={id} className="h-10 w-10" />
                  ))}
                </span>
                <span className="flex gap-1">
                  {JEWELS_COLORS.map((color) => (
                    <DiscountChip key={color} color={color} count={player.discounts[color]} className="h-7 w-8 text-base" />
                  ))}
                </span>
                <span className="w-20 text-right text-base whitespace-nowrap text-slate-300">{pick(T.cards(cards))}</span>
                <span className="title-display w-28 text-right text-2xl whitespace-nowrap text-ivory">{pick(T.points(score))}</span>
                <span className="w-24 text-right">
                  <Points value={points} className="text-lg" />
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <MatchEndActions isHost={isHost} onEmit={onEmit} />
    </div>
  );
};
