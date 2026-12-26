import React from 'react';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { Points } from '../../ui/results.js';
import type { Seats } from '../../ui/useSeats.js';
import type { DreamsProps } from '../DreamsView.js';
import { bestClues } from './pastClues.js';
import { T } from './text.js';
import { PastPicture } from './tvParts.js';

const CLUES_ON_TV = 3;

/** Who won, next to a small wall with the finest clues of the match. */
export const TvEnd: React.FC<Pick<DreamsProps, 'pub' | 'isHost' | 'onEmit'> & Seats> = ({ pub, isHost, onEmit, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const rankings = pub.rankings!;
  const winners = rankings.filter((r) => r.place === 1).map((r) => nameOf(r.playerId));
  const clues = bestClues(pub.history, CLUES_ON_TV);
  return (
    <TvPlay title={pick(T.results)} headline={<span className="text-gold-soft">{pick(T.winner(winners))}</span>}>
      <div className="flex h-full flex-col gap-5">
        <div className={`grid min-h-0 flex-1 items-center gap-8 ${clues.length > 0 ? 'grid-cols-[28.5rem_1fr]' : 'mx-auto w-[34rem]'}`}>
          <ol className="space-y-2">
            {rankings.map(({ playerId, place, score, points }) => (
              <li
                key={playerId}
                className={`flex items-center gap-3 rounded-2xl border px-4 ${
                  place === 1 ? 'h-18 border-gold bg-gold/15' : 'h-12 border-white/10 bg-panel/85'
                }`}
              >
                <span className="title-display w-6 text-center text-2xl text-gold-soft">{place}</span>
                <Face seat={seatOf(playerId)} className={place === 1 ? 'h-14 w-14' : 'h-9 w-9'} />
                <span className={`min-w-0 flex-1 truncate ${place === 1 ? 'title-display text-xl text-gold-soft' : 'text-lg'}`}>{nameOf(playerId)}</span>
                <span className="title-display text-2xl text-ivory tabular-nums">{score}</span>
                <span className="w-22 shrink-0 text-right">
                  <Points value={points} className="text-base" />
                </span>
              </li>
            ))}
          </ol>
          {clues.length > 0 && (
            <section className="min-w-0">
              <h2 className="mb-4 text-center text-xl font-bold text-gold">{pick(T.bestClues)}</h2>
              <ul className="flex justify-center gap-4">
                {clues.map((past, i) => (
                  <PastPicture key={i} past={past} delayMs={600 + i * 500} seatOf={seatOf} nameOf={nameOf} />
                ))}
              </ul>
            </section>
          )}
        </div>
        <MatchEndActions isHost={isHost} onEmit={onEmit} />
      </div>
    </TvPlay>
  );
};
