import React from 'react';
import type { KaijuPlayer, KaijuPublicState } from '../../../shared/types/kaiju.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { MONSTER_COLORS, Monster } from './Monster.js';
import { Stat } from './Stats.js';
import { MONSTER_NAMES, T } from './text.js';

/** What a monster did. Going out early explains a low place in spite of much fame. */
const Deeds: React.FC<{ player: KaijuPlayer }> = ({ player }) => {
  const { pick } = useI18n();
  return (
    <>
      {player.status === 'out' && <span className="font-bold text-rose-200">{pick(T.out)} · </span>}
      {pick(T.dealt(player.damageDealt))} · {pick(T.knockouts(player.knockouts))}
    </>
  );
};

/** Fame, and life as well wherever it decided between two monsters with the same fame. */
const Standing: React.FC<{ pub: KaijuPublicState; player: KaijuPlayer; className: string }> = ({ pub, player, className }) => {
  const placeOf = (id: string) => pub.rankings?.find((r) => r.playerId === id)?.place;
  const lifeDecided =
    player.status !== 'out' &&
    pub.players.some((p) => p.status !== 'out' && p.fame === player.fame && placeOf(p.playerId) !== placeOf(player.playerId));
  return (
    <span className={`flex items-center gap-[0.5em] ${className}`}>
      {lifeDecided && <Stat stat="life" value={player.life} className="text-[0.8em]" />}
      <Stat stat="fame" value={player.fame} />
    </span>
  );
};

/** The end of the match, best first: on the phone as a list, on the TV with the winners in large. */
export const PhoneResults: React.FC<{ pub: KaijuPublicState; me: string | undefined; seatOf: SeatOf }> = ({ pub, me, seatOf }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-3 py-3">
      <h2 className="title-display mb-2 text-center text-xl text-gold-soft">{pick(T.results)}</h2>
      <ol className="space-y-1.5">
        {pub.rankings?.map(({ playerId, place, points }) => {
          const player = pub.players.find((p) => p.playerId === playerId)!;
          return (
            <li
              key={playerId}
              className={`flex items-center gap-2 rounded-2xl border px-2 py-1 ${place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'}`}
            >
              <span className="title-display w-4 text-center text-lg text-gold-soft">{place}</span>
              <Monster id={player.monster} className="h-10 w-10 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm font-bold ${playerId === me ? 'text-gold-soft' : 'text-ivory'}`}>
                  {seatOf(playerId)?.name}
                </span>
                <span className="block text-2xs text-slate-300">
                  <Deeds player={player} />
                </span>
              </span>
              <span className="flex flex-col items-end gap-0.5">
                <Standing pub={pub} player={player} className="text-base" />
                <Points value={points} className="text-xs" />
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export const TvResults: React.FC<{ pub: KaijuPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const rows = (pub.rankings ?? []).map((r) => ({ ...r, player: pub.players.find((p) => p.playerId === r.playerId)! }));
  const winners = rows.filter((r) => r.place === 1);
  const others = rows.filter((r) => r.place > 1);
  const portrait = winners.length === 1 ? 'h-68 w-68' : 'h-44 w-44';
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[auto_1fr] items-center gap-12 px-6">
      <div className="flex gap-6">
        {winners.map(({ playerId, points, player }) => (
          <div key={playerId} className="flex flex-col items-center gap-2 text-center">
            <span className="rounded-[2.4rem] border-4 p-1" style={{ borderColor: player.monster ? MONSTER_COLORS[player.monster] : undefined }}>
              <Monster id={player.monster} className={`rounded-[1.9rem] ${portrait}`} />
            </span>
            <p className="flex max-w-72 items-center gap-3">
              <Face seat={seatOf(playerId)} className="h-11 w-11" />
              <span className="title-display min-w-0 truncate text-3xl text-gold-soft">{seatOf(playerId)?.name}</span>
            </p>
            <p className="flex items-center gap-5 text-xl">
              <span className="text-slate-200">{player.monster && pick(MONSTER_NAMES[player.monster])}</span>
              <Standing pub={pub} player={player} className="text-xl" />
              <Points value={points} className="text-xl" />
            </p>
          </div>
        ))}
      </div>
      <ol className="space-y-3">
        {others.map(({ playerId, place, points, player }) => (
          <li key={playerId} className="velvet-panel flex h-18 items-center gap-4 px-4">
            <span className="title-display w-8 text-center text-2xl text-gold-soft">{place}</span>
            <Monster id={player.monster} className="h-14 w-14 rounded-xl" />
            <Face seat={seatOf(playerId)} className="h-10 w-10" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xl leading-tight">{seatOf(playerId)?.name}</span>
              <span className="block text-base leading-tight text-slate-300">
                <Deeds player={player} />
              </span>
            </span>
            <Standing pub={pub} player={player} className="text-2xl" />
            <span className="w-30 text-right whitespace-nowrap">
              <Points value={points} className="text-xl" />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
