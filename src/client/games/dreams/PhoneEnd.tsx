import React, { useState } from 'react';
import type { DreamsPublicState } from '../../../shared/types/dreams.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { Seats } from '../../ui/useSeats.js';
import { allClues } from './pastClues.js';
import { Picture } from './Picture.js';
import { Enlarged } from './PictureBrowser.js';
import { T, outcomeText, pastClueText } from './text.js';

export const PhoneEnd: React.FC<{ pub: DreamsPublicState; me: string | undefined } & Seats> = ({ pub, me, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const [enlarged, setEnlarged] = useState<string | null>(null);
  const clues = allClues(pub.history);
  return (
    <>
      <section className="velvet-panel px-3 py-4">
        <h2 className="title-display mb-3 text-center text-xl text-gold-soft">{pick(T.results)}</h2>
        <ol className="space-y-1.5">
          {pub.rankings?.map(({ playerId, place, score, points }) => (
            <li
              key={playerId}
              className={`flex min-h-12 items-center gap-2 rounded-2xl border px-2.5 ${
                place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
              }`}
            >
              <span className="title-display w-5 text-center text-lg text-gold-soft">{place}</span>
              <Face seat={seatOf(playerId)} className="h-9 w-9" />
              <span className={`min-w-0 flex-1 truncate text-sm ${playerId === me ? 'font-bold text-gold-soft' : ''}`}>{nameOf(playerId)}</span>
              <span className="shrink-0 text-right leading-tight">
                <span className="title-display block text-lg text-ivory tabular-nums">{score}</span>
                <Points value={points} className="block text-xs" />
              </span>
            </li>
          ))}
        </ol>
      </section>
      {clues.length > 0 && (
        <section className="velvet-panel px-3 py-4">
          <h2 className="title-display mb-3 text-center text-xl text-gold-soft">{pick(T.allClues)}</h2>
          <ul className="space-y-3">
            {clues.map(({ round, picture }, i) => (
              <li key={i} className="flex gap-3">
                <button type="button" onClick={() => setEnlarged(picture)} aria-label={pick(T.enlarge)} className="w-19 shrink-0">
                  <Picture id={picture} className="rounded-lg" />
                </button>
                <div className="min-w-0 flex-1 self-center">
                  <p className="title-display text-base leading-snug break-words text-ivory">{pick(pastClueText(round.clue))}</p>
                  <p className="mt-1 text-xs text-slate-300">{nameOf(round.tellerId)}</p>
                  <p className="text-xs text-gold-soft">{pick(outcomeText(round, nameOf))}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {enlarged && <Enlarged id={enlarged} onClose={() => setEnlarged(null)} />}
    </>
  );
};
