import React from 'react';
import { cardsOfDanger, vaultPlaces, type VaultPublicState } from '../../../shared/types/vault.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { FindPicture } from './look.js';
import { Gain, Memories, Total } from './shared.js';
import { T } from './text.js';

/** Between two expeditions: who leads, and what the last one brought. */
export const TvStandings: React.FC<{ pub: VaultPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const places = vaultPlaces(pub);
  const most = Math.max(1, places[0].total);
  const { collapse } = pub;
  const large = places.length <= 6;
  return (
    <div className="grid h-full grid-cols-[20rem_1fr] gap-8">
      <section className="velvet-panel flex flex-col items-center justify-center gap-5 px-6 text-center">
        <FindPicture
          find={collapse ? { kind: 'danger', danger: collapse.danger } : { kind: 'gems', value: 0 }}
          className="h-60 w-60 rounded-3xl"
        />
        <p className="text-2xl leading-snug text-balance break-keep text-ivory">
          {pick(collapse ? T.gone(collapse.danger, cardsOfDanger(collapse.danger, pub.removed)) : T.allHome)}
        </p>
      </section>
      <ol className="flex min-h-0 flex-col justify-center gap-2">
        {places.map(({ playerId, place, total }) => (
          <li key={playerId} className="flex max-h-22 min-h-0 flex-1 items-center gap-4">
            <span className="title-display w-8 text-center text-3xl text-gold-soft">{place}</span>
            <Face seat={seatOf(playerId)} className={large ? 'h-15 w-15' : 'h-11 w-11'} />
            <div className="w-48 leading-tight">
              <p className="truncate text-xl text-ivory">{seatOf(playerId)?.name}</p>
              <Gain pub={pub} playerId={playerId} className="text-base" />
            </div>
            <span className={`relative min-w-0 flex-1 overflow-hidden rounded-lg bg-white/5 ${large ? 'h-10' : 'h-8'}`}>
              <span className="absolute inset-y-0 left-0 rounded-lg bg-gold/45" style={{ width: `${(100 * total) / most}%` }} />
            </span>
            <Total pub={pub} playerId={playerId} total={total} className="w-44 justify-end text-3xl" />
          </li>
        ))}
      </ol>
    </div>
  );
};

export const TvEnd: React.FC<{
  pub: VaultPublicState;
  seatOf: SeatOf;
  isHost: boolean;
  onEmit: React.ComponentProps<typeof MatchEndActions>['onEmit'];
}> = ({ pub, seatOf, isHost, onEmit }) => {
  const rankings = pub.rankings ?? [];
  const first = rankings.filter((r) => r.place === 1);
  // A crowd that shares the first place is better off in the list, where there is room for all.
  const winners = first.length <= 2 ? first : [];
  const rest = rankings.filter((r) => !winners.includes(r));
  const large = winners.length === 1;
  return (
    <div className="flex h-full flex-col gap-5">
      <div className={`grid min-h-0 flex-1 items-center gap-8 ${winners.length > 0 ? 'grid-cols-[22rem_1fr]' : ''}`}>
        <div className="flex items-center justify-center gap-6 empty:hidden">
          {winners.map(({ playerId, total, points }) => (
            <div key={playerId} className="flex min-w-0 flex-col items-center gap-2 text-center">
              <Face
                seat={seatOf(playerId)}
                className={large ? 'h-44 w-44' : 'h-26 w-26'}
                ring="border-3 border-gold-bright"
              />
              <p className={`title-display truncate text-gold-soft ${large ? 'max-w-80 text-4xl' : 'max-w-40 text-2xl'}`}>
                {seatOf(playerId)?.name}
              </p>
              <Total pub={pub} playerId={playerId} total={total} className={large ? 'text-4xl' : 'text-2xl'} />
              <Points value={points} className="text-xl" />
            </div>
          ))}
        </div>
        <ol
          className="grid auto-cols-fr grid-flow-col content-center gap-x-5 gap-y-2.5"
          style={{ gridTemplateRows: `repeat(${Math.min(5, rest.length)}, auto)` }}
        >
          {rest.map(({ playerId, place, points, total }) => (
            <li key={playerId} className={`velvet-panel flex h-15 min-w-0 items-center gap-3 rounded-2xl px-4 ${place === 1 ? '!border-gold' : ''}`}>
              <span className="title-display w-7 text-center text-2xl text-gold-soft">{place}</span>
              <Face seat={seatOf(playerId)} className="h-10 w-10" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-xl">{seatOf(playerId)?.name}</p>
                <Points value={points} className="text-base" />
              </div>
              <Total pub={pub} playerId={playerId} total={total} className="text-2xl" />
            </li>
          ))}
        </ol>
      </div>
      <Memories pub={pub} seatOf={seatOf} className="grid auto-cols-fr grid-flow-col gap-5 text-xl" />
      <MatchEndActions isHost={isHost} onEmit={onEmit} />
    </div>
  );
};
