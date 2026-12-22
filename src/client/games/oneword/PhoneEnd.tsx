import React from 'react';
import { finalVerdict } from '../../../shared/types/oneword.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { pointsEach } from '../../ui/results.js';
import { useSeats } from '../../ui/useSeats.js';
import { OutcomePip, type OnewordProps } from './parts.js';
import { T, VERDICT, bestMoments } from './text.js';

export const PhoneEnd: React.FC<Pick<OnewordProps, 'room' | 'pub'>> = ({ room, pub }) => {
  const { lang, pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const moments = bestMoments(pub.history, nameOf, (answer) => answer[lang]);
  return (
    <>
      <section className="velvet-panel px-4 py-5 text-center">
        <p className="title-display text-lg text-ivory">{pick(VERDICT[finalVerdict(pub.score, pub.rounds).verdict])}</p>
        <p className="title-display mt-1 text-6xl leading-tight text-gold-soft">{pub.score}</p>
        <p className="text-sm text-slate-300">{pick(T.outOf(pub.rounds))}</p>
        {Boolean(pub.partyPoints) && <p className="mt-2 text-sm font-bold text-gold-soft">{pick(pointsEach(pub.partyPoints!))}</p>}
      </section>
      {moments.length > 0 && (
        <section className="velvet-panel px-4 py-3">
          <h3 className="text-sm font-bold text-gold">{pick(T.moments)}</h3>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed text-ivory">
            {moments.map((moment) => (
              <li key={moment.en}>{pick(moment)}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="velvet-panel px-4 py-3">
        <h3 className="text-sm font-bold text-gold">{pick(T.allRounds)}</h3>
        <ul className="mt-2 divide-y divide-white/10">
          {pub.history.map((round, i) => (
            <li key={i} className="flex min-h-11 items-center gap-2.5 py-1.5">
              <OutcomePip outcome={round.outcome} className="h-5 w-5" />
              <span className="min-w-0 flex-1">
                <span className="font-bold text-ivory">{pick(round.answer)}</span>
                {round.outcome === 'wrong' && <span className="ml-2 text-sm text-rose-200">{round.guess}</span>}
              </span>
              <span className="flex max-w-28 items-center gap-1.5 text-xs text-slate-300">
                <span className="truncate">{nameOf(round.guesserId)}</span>
                <Face seat={seatOf(round.guesserId)} className="h-6 w-6" />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
};
