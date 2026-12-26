import React from 'react';
import type { DialPublicState } from '../../../shared/types/dial.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { Points, pointsEach } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { MomentCard, PairLine } from './EndParts.js';
import { hintMoments } from './moments.js';
import type { DialViewProps } from './parts.js';
import { T } from './text.js';

/** Who won on the left; beside it what people will want to talk about. */
export const TvEnd: React.FC<Pick<DialViewProps, 'room' | 'pub' | 'isHost' | 'onEmit'>> = ({ room, pub, isHost, onEmit }) => {
  const { seatOf } = useSeats(room);
  const { best, worst } = hintMoments(pub.history);
  return (
    <div className="grid h-full grid-cols-[1fr_1.45fr] gap-8">
      <div className="flex min-h-0 flex-col justify-center gap-4">
        {pub.verdict ? <TeamResult pub={pub} /> : <Ranking pub={pub} seatOf={seatOf} />}
        <MatchEndActions isHost={isHost} onEmit={onEmit} />
      </div>
      <div className="grid min-h-0 grid-cols-2 content-center gap-6">
        {best && <MomentCard large label={T.bestHint} moment={best} hinter={seatOf(best.round.hinterId)} />}
        {worst && <MomentCard large label={T.worstHint} moment={worst} hinter={seatOf(worst.round.hinterId)} />}
        <div className="col-span-2">
          <PairLine room={room} pub={pub} large />
        </div>
      </div>
    </div>
  );
};

const TeamResult: React.FC<{ pub: DialPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <div className="text-center">
      <p className="title-display text-[10rem] leading-none text-gold-soft">{pub.teamScore}</p>
      <p className="mt-2 text-2xl text-ivory">{pick(T.outOf(pub.verdict!.best))}</p>
      <p className="mt-3 text-xl font-bold text-gold-soft">{pick(pointsEach(pub.verdict!.partyPoints))}</p>
    </div>
  );
};

const Ranking: React.FC<{ pub: DialPublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const isCrowded = pub.seatOrder.length > 7;
  return (
    <ol className="space-y-1">
      {pub.rankings?.map(({ playerId, place, score, points }) => (
        <li
          key={playerId}
          className={`flex items-center gap-3 rounded-xl border px-4 ${isCrowded ? 'h-10 text-lg' : 'h-13 text-xl'} ${
            place === 1 && score > 0 ? 'border-gold bg-gold/15' : 'border-white/10 bg-panel/85'
          }`}
        >
          <span className="title-display w-7 text-center text-gold-soft">{place}</span>
          <Face seat={seatOf(playerId)} className={isCrowded ? 'h-8 w-8' : 'h-10 w-10'} />
          <span className="min-w-0 flex-1 truncate">{seatOf(playerId)?.name}</span>
          <span className="text-slate-200 tabular-nums">{pick(T.score(score))}</span>
          <Points value={points} className="w-26 text-right" />
        </li>
      ))}
    </ol>
  );
};
