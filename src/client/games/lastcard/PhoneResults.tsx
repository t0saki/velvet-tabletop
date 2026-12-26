import React from 'react';
import type { LastcardPublicState } from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { Seats } from '../../ui/useSeats.js';
import { CardBack, CardFan } from './cards.js';
import { countNote, countRows } from './countNotes.js';
import { highlights } from './highlights.js';
import { T } from './text.js';
import type { CountStage } from './useStage.js';

const nameLook = (mine: boolean) => `truncate text-sm ${mine ? 'font-bold text-gold-soft' : 'text-ivory'}`;

export const PhoneCount: React.FC<{
  pub: LastcardPublicState;
  me: string | undefined;
  seats: Seats;
  count: CountStage;
}> = ({ pub, me, seats, count }) => {
  const { pick } = useI18n();
  const { result, totals } = pub;
  if (!result) return null;
  return (
    <section className="velvet-panel px-3 py-3 [@media(max-height:600px)]:py-2">
      <h2 className="title-display text-center text-lg text-gold-soft">{pick(T.deal(pub.deal, pub.options.deals))}</h2>
      <p className="mb-2 text-center text-xs [@media(max-height:600px)]:mb-1 text-balance text-slate-300">{pick(T.scale)}</p>
      <ol className="space-y-1.5 [@media(max-height:600px)]:space-y-1">
        {countRows(pub).map((id) => {
          const open = count.open.has(id);
          const won = id === result.winnerId;
          const note = countNote(pub, id, count);
          return (
            <li
              key={id}
              className={`flex min-h-13 items-center gap-2.5 rounded-2xl border px-2.5 py-1 [@media(max-height:600px)]:py-0 ${won && open ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'}`}
            >
              <Face seat={seats.seatOf(id)} className="h-8 w-8" />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2">
                  <span className={nameLook(id === me)}>{id === me ? pick(T.you) : seats.nameOf(id)}</span>
                  {note && (
                    <span className={`shrink-0 text-2xs font-bold ${note.good ? 'text-gold-soft' : 'text-rose-200'}`}>{pick(note.text)}</span>
                  )}
                </p>
                <div className="flex h-7 items-center text-xs text-slate-300">
                  {open && !won && <CardFan cards={result.hands[id]} width={1.18} maxWidth={8.6} />}
                  {open && won && <span className="font-bold text-gold-soft">{pick(T.outOfCards)}</span>}
                  {!open && (
                    <span className="flex items-center gap-1.5">
                      <span className="block h-6 w-4">
                        <CardBack />
                      </span>
                      × {pub.counts[id]}
                    </span>
                  )}
                </div>
              </div>
              <div className={`text-right ${open ? 'animate-card-deal' : 'invisible'}`}>
                <p className="text-lg leading-tight font-black tabular-nums">+{result.points[id]}</p>
                {pub.deal > 1 && <p className="text-2xs text-slate-300">{pick(T.soFar(totals[id]))}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export const PhonePlaces: React.FC<{ pub: LastcardPublicState; me: string | undefined; seats: Seats }> = ({
  pub,
  me,
  seats,
}) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-4 py-4">
      <h2 className="title-display mb-3 text-center text-xl text-gold-soft">{pick(T.results)}</h2>
      <ol className="space-y-1.5">
        {pub.rankings?.map(({ playerId, place, total, points }) => (
          <li
            key={playerId}
            className={`flex min-h-12 items-center gap-3 rounded-2xl border px-3 ${place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'}`}
          >
            <span className="title-display w-5 text-center text-lg text-gold-soft">{place}</span>
            <Face seat={seats.seatOf(playerId)} className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <p className={nameLook(playerId === me)}>{seats.nameOf(playerId)}</p>
              <p className="text-xs text-slate-300">{pick(T.penalty(total))}</p>
            </div>
            <Points value={points} className="text-sm" />
          </li>
        ))}
      </ol>
      <div className="mt-3 space-y-1 text-center text-sm text-slate-300">
        {highlights(pub, seats.nameOf).map(({ kind, text }) => (
          <p key={kind}>{pick(text)}</p>
        ))}
      </div>
    </section>
  );
};
