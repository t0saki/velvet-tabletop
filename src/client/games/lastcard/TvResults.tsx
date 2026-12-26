import React from 'react';
import { Hand as HandIcon, Layers } from 'lucide-react';
import type { LastcardPublicState } from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { Points } from '../../ui/results.js';
import type { Seats } from '../../ui/useSeats.js';
import type { LastcardProps } from '../LastcardView.js';
import { CardBack, CardFan } from './cards.js';
import { countNote, countRows } from './countNotes.js';
import { highlights } from './highlights.js';
import { T } from './text.js';
import type { CountStage } from './useStage.js';

/** More rows than this go into two columns. */
const ONE_COLUMN = 5;
const rowsFor = (n: number) => (n <= ONE_COLUMN ? n : Math.ceil(n / 2));

export const TvCount: React.FC<{ pub: LastcardPublicState; seats: Seats; count: CountStage }> = ({ pub, seats, count }) => {
  const { pick } = useI18n();
  const { result, totals } = pub;
  if (!result) return null;
  const rows = countRows(pub);
  const wide = rows.length <= ONE_COLUMN;
  return (
    <ol
      className="grid h-full auto-cols-fr grid-flow-col content-center gap-x-6 gap-y-3"
      style={{ gridTemplateRows: `repeat(${rowsFor(rows.length)}, auto)` }}
    >
      {rows.map((id) => {
        const open = count.open.has(id);
        const note = countNote(pub, id, count);
        const hand = result.hands[id];
        const won = id === result.winnerId;
        return (
          <li
            key={id}
            className={`velvet-panel flex h-[5.9rem] items-center gap-4 px-5 ${won && open ? '!border-gold-bright' : ''}`}
          >
            <Face seat={seats.seatOf(id)} className="h-15 w-15" />
            <span className={`${wide ? 'w-56' : 'w-34'} leading-tight`}>
              <span className="block truncate text-xl font-bold">{seats.nameOf(id)}</span>
              {note && (
                <span className={`animate-card-deal block text-base font-bold ${note.good ? 'text-gold-soft' : 'text-rose-200'}`}>{pick(note.text)}</span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              {!open ? (
                <span className="flex items-center gap-2 text-2xl text-slate-300">
                  <span className="block h-14 w-10">
                    <CardBack />
                  </span>
                  × {pub.counts[id]}
                </span>
              ) : (
                <span key="open" className="animate-card-deal block">
                  {won ? (
                    <span className="title-display text-2xl text-gold-soft">{pick(T.outOfCards)}</span>
                  ) : (
                    <CardFan cards={hand} width={wide ? 3.4 : 3.1} maxWidth={wide ? 40 : 13} />
                  )}
                </span>
              )}
            </span>
            <span className={`w-28 text-right ${open ? 'animate-card-deal' : 'invisible'}`}>
              <span className={`title-display block text-3xl leading-tight ${won ? 'text-gold-soft' : 'text-ivory'}`}>
                +{result.points[id]}
              </span>
              {pub.deal > 1 && <span className="block text-base text-slate-300">{pick(T.soFar(totals[id]))}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export const TvPlaces: React.FC<Pick<LastcardProps, 'pub' | 'isHost' | 'onEmit'> & { seats: Seats }> = ({
  pub,
  seats,
  isHost,
  onEmit,
}) => {
  const { pick } = useI18n();
  const rankings = pub.rankings ?? [];
  const winners = rankings.filter((r) => r.place === 1);
  const rest = rankings.slice(winners.length);
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="grid min-h-0 flex-1 grid-cols-[24rem_1fr] items-center gap-10">
        <div className="flex flex-wrap items-center justify-center gap-6">
          {winners.map((w) => (
            <div key={w.playerId} className="flex flex-col items-center gap-2 text-center">
              <Face
                seat={seats.seatOf(w.playerId)}
                className={winners.length > 1 ? 'h-28 w-28' : 'h-48 w-48'}
                ring="border-4 border-gold-bright"
              />
              <p className="title-display max-w-[22rem] truncate text-3xl text-gold-soft">{seats.nameOf(w.playerId)}</p>
              <p className="text-xl text-slate-200">{pick(T.penalty(w.total))}</p>
              <Points value={w.points} className="text-xl" />
            </div>
          ))}
        </div>
        <ol
          className="grid auto-cols-fr grid-flow-col content-center gap-x-6 gap-y-3"
          style={{ gridTemplateRows: `repeat(${rowsFor(rest.length)}, auto)` }}
        >
          {rest.map(({ playerId, place, total, points }) => (
            <li key={playerId} className="velvet-panel flex h-17 items-center gap-4 px-5">
              <span className="title-display w-8 text-center text-2xl text-gold-soft">{place}</span>
              <Face seat={seats.seatOf(playerId)} className="h-11 w-11" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-xl">{seats.nameOf(playerId)}</span>
                <span className="block text-base text-slate-300">{pick(T.penalty(total))}</span>
              </span>
              <Points value={points} className="text-xl" />
            </li>
          ))}
        </ol>
      </div>
      <p className="flex justify-center gap-10 text-xl text-slate-200">
        {highlights(pub, seats.nameOf).map(({ kind, text }) => {
          const Icon = kind === 'hit' ? Layers : HandIcon;
          return (
            <span key={kind} className="flex items-center gap-3">
              <Icon className="h-7 w-7 text-gold" />
              {pick(text)}
            </span>
          );
        })}
      </p>
      <MatchEndActions isHost={isHost} onEmit={onEmit} />
    </div>
  );
};
