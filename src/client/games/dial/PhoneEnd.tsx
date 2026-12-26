import React from 'react';
import type { DialPublicState } from '../../../shared/types/dial.js';
import type { RoomPublicState } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points, pointsEach } from '../../ui/results.js';
import { useSeats } from '../../ui/useSeats.js';
import { MomentCard, PairLine } from './EndParts.js';
import { hintMoments, pointsOf } from './moments.js';
import { T, VERDICT, roundWorth } from './text.js';

export const PhoneEnd: React.FC<{ room: RoomPublicState; pub: DialPublicState; myId: string | undefined }> = ({ room, pub, myId }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const { best, worst } = hintMoments(pub.history);
  return (
    <>
      {pub.verdict && (
        <section className="velvet-panel px-4 py-5 text-center">
          <p className="title-display text-lg text-ivory">{pick(VERDICT[pub.verdict.level])}</p>
          <p className="title-display mt-1 text-6xl leading-tight text-gold-soft">{pub.teamScore}</p>
          <p className="text-sm text-slate-300">{pick(T.outOf(pub.verdict.best))}</p>
          <p className="mt-2 text-sm font-bold text-gold-soft">{pick(pointsEach(pub.verdict.partyPoints))}</p>
        </section>
      )}
      {pub.rankings && (
        <section className="velvet-panel px-4 py-4">
          <h2 className="title-display mb-3 text-center text-xl text-gold-soft">{pick(T.ranking)}</h2>
          <ol className="space-y-1.5">
            {pub.rankings.map(({ playerId, place, score, points }) => (
              <li
                key={playerId}
                className={`flex min-h-12 items-center gap-3 rounded-2xl border px-3 ${
                  place === 1 && score > 0 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
                }`}
              >
                <span className="title-display w-6 text-center text-lg text-gold-soft">{place}</span>
                <Face seat={seatOf(playerId)} className="h-9 w-9" />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className={`block truncate text-sm ${playerId === myId ? 'font-bold text-gold-soft' : ''}`}>{nameOf(playerId)}</span>
                  <span className="text-xs text-slate-300">{pick(T.score(score))}</span>
                </span>
                <Points value={points} className="text-sm" />
              </li>
            ))}
          </ol>
        </section>
      )}
      <PairLine room={room} pub={pub} />
      {best && <MomentCard label={T.bestHint} moment={best} hinter={seatOf(best.round.hinterId)} />}
      {worst && <MomentCard label={T.worstHint} moment={worst} hinter={seatOf(worst.round.hinterId)} />}
      <section className="velvet-panel px-4 py-3">
        <h3 className="text-sm font-bold text-gold">{pick(T.allRounds)}</h3>
        <ul className="mt-1 divide-y divide-white/10">
          {pub.history.map((round, i) => {
            const points = pointsOf(round);
            return (
              <li key={i} className="flex min-h-11 items-center gap-2.5 py-1.5 text-sm">
                <Face seat={seatOf(round.hinterId)} className="h-6 w-6" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ivory">{round.hint ?? pick(round.skipped ? T.skipped : T.aloudHint)}</span>
                  <span className="block text-xs text-slate-400">
                    {pick(round.scale.left)} — {pick(round.scale.right)}
                  </span>
                </span>
                {points !== undefined && <span className="max-w-20 text-right text-xs text-gold-soft">{pick(roundWorth(round, points))}</span>}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
};
