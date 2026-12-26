import React from 'react';
import { Check, Feather, Star } from 'lucide-react';
import type { DreamsPublicState } from '../../../shared/types/dreams.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf, Seats } from '../../ui/useSeats.js';
import type { PastClue } from './pastClues.js';
import { Picture } from './Picture.js';
import { T, pastClueText } from './text.js';
import type { WallPicture } from './useStage.js';

export const rowsFor = (pictures: number) => (pictures <= 6 ? 1 : 2);
/** As large as the space allows, with room below each row for the plates. */
function pictureWidth(count: number): string {
  const rows = rowsFor(count);
  const columns = Math.ceil(count / rows);
  return `min((100cqw - ${columns - 1} * 1.25rem) / ${columns}, (100cqh / ${rows} - 2.25rem) * 0.75)`;
}
const FACE_REM = 2.5;
/** Up to four faces fit below one picture side by side; more of them overlap to stay within its frame. */
const faceGap = (faces: number) => (faces <= 4 ? 0.15 : (4 - faces) * (FACE_REM / (faces - 1)));

/** The gallery: numbered frames, then votes, owners, and gold around the right one. */
export const TvWall: React.FC<{ wall: WallPicture[]; hung: number; seatOf: SeatOf }> = ({ wall, hung, seatOf }) => {
  const answered = wall.some((p) => p.isAnswer);
  return (
    <ol className="[container-type:size] flex min-h-0 w-full flex-1 flex-wrap content-center justify-center gap-x-5 gap-y-7">
      {wall.map((picture, i) => (
        <li
          key={picture.id}
          style={{ width: pictureWidth(wall.length) }}
          className={`relative transition-all duration-700 ${
            picture.isAnswer ? 'z-10 scale-105' : answered ? 'opacity-65' : ''
          }`}
        >
          {i < hung ? (
            <div
              className={`animate-card-deal border-4 bg-ink p-1.5 shadow-2xl transition-colors duration-500 ${
                picture.isAnswer ? 'border-gold-bright shadow-[0_0_3rem_rgb(231_200_91/0.55)]' : 'border-gold/35'
              }`}
            >
              <Picture id={picture.id} />
            </div>
          ) : (
            <div className="border-4 border-dashed border-white/10 p-1.5">
              <div className="aspect-[3/4]" />
            </div>
          )}
          {picture.isAnswer && (
            <Star aria-hidden className="animate-card-deal absolute -top-4 -right-4 h-12 w-12 rounded-full bg-gold p-2 text-ink shadow-xl" fill="currentColor" />
          )}
          <Voters ids={picture.voterIds} seatOf={seatOf} />
          {i < hung && <Plate picture={picture} seatOf={seatOf} />}
        </li>
      ))}
    </ol>
  );
};

const Voters: React.FC<{ ids: string[]; seatOf: SeatOf }> = ({ ids, seatOf }) => (
  <span className="absolute inset-x-2 bottom-7 flex justify-center">
    {ids.map((id, i) => (
      <span key={id} className="animate-card-deal" style={{ marginLeft: i === 0 ? 0 : `${faceGap(ids.length)}rem` }}>
        <Face seat={seatOf(id)} className="h-10 w-10 shadow-lg" ring="border-2 border-gold-bright" />
      </span>
    ))}
  </span>
);

/** The brass plate below a picture: its number, and later whose it was. */
const Plate: React.FC<{ picture: WallPicture; seatOf: SeatOf }> = ({ picture: { number, ownerId, isAnswer, drawn }, seatOf }) => {
  const { pick } = useI18n();
  return (
    <div className="absolute inset-x-0 bottom-0 flex translate-y-1/2 justify-center">
      <div
        key={ownerId ?? 'number'}
        className={`animate-flip-in flex h-9 max-w-full items-center gap-2 rounded-lg border px-3 shadow-lg ${
          isAnswer ? 'border-gold-bright bg-gold text-ink' : 'border-gold/60 bg-panel-raised text-ivory'
        }`}
      >
        <span className={`title-display text-2xl leading-none tabular-nums ${isAnswer ? '' : 'text-gold-soft'}`}>{number}</span>
        {ownerId && (
          <span className="flex min-w-0 text-base font-bold">
            <span className="truncate">{seatOf(ownerId)?.name}</span>
            {drawn && <span className="shrink-0 whitespace-pre"> · {pick(T.drawn)}</span>}
          </span>
        )}
      </div>
    </div>
  );
};

/** A longer clue needs smaller type to stay within three lines. */
const LARGE_CLUE_UP_TO = 40;

/** A picture from an earlier round: the clue it had, who wrote it and who saw through it. */
export const PastPicture: React.FC<{ past: PastClue; delayMs: number } & Seats> = ({ past, delayMs, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const { round, picture, finderIds } = past;
  return (
    <li className="animate-card-deal w-58 text-center" style={{ animationDelay: `${delayMs}ms` }}>
      <div className="mx-auto w-50 border-4 border-gold/50 bg-ink p-1.5 shadow-2xl">
        <Picture id={picture} />
      </div>
      <p
        className={`title-display mt-3 line-clamp-3 leading-snug text-balance break-words text-ivory ${
          (round.clue?.text?.length ?? 0) > LARGE_CLUE_UP_TO ? 'text-lg' : 'text-xl'
        }`}
      >
        {pick(pastClueText(round.clue))}
      </p>
      <p className="mt-1.5 truncate text-lg font-bold text-gold-soft">{nameOf(round.tellerId)}</p>
      {round.outcome === 'some' ? (
        <p className="mt-1 flex items-center justify-center gap-1.5 text-base text-slate-200">
          <span className="shrink-0">{pick(T.foundBy)}</span>
          <span className="flex -space-x-1.5">
            {finderIds.map((id) => (
              <Face key={id} seat={seatOf(id)} className="h-8 w-8" />
            ))}
          </span>
        </p>
      ) : (
        <p className="text-base text-slate-200">{pick(round.outcome === 'all' ? T.everybodyFound : T.nobodyFound)}</p>
      )}
    </li>
  );
};

/** Everybody with their score: in a row below the stage, or in a column beside it. */
export const People: React.FC<{ pub: DreamsPublicState; seatOf: SeatOf; column?: boolean }> = ({ pub, seatOf, column = false }) => {
  const { pick } = useI18n();
  const gained = pub.phase === 'result' ? pub.history.at(-1)!.points : {};
  const asksForMoves = pub.phase === 'vote' || pub.phase === 'result';
  return (
    <ul className={column ? 'flex min-h-0 flex-1 flex-col gap-1.5' : 'grid auto-cols-fr grid-flow-col gap-3'}>
      {pub.playerIds.map((id) => {
        const isTeller = id === pub.tellerId;
        const done = asksForMoves && pub.doneIds.includes(id);
        return (
          <li
            key={id}
            className={`flex items-center gap-3 rounded-2xl border bg-panel/85 px-3 ${column ? 'max-h-12 min-h-0 flex-1' : 'h-19'} ${
              isTeller ? 'border-gold/70' : 'border-white/10'
            }`}
          >
            <span className="relative">
              <Face seat={seatOf(id)} className={column ? 'h-9 w-9' : 'h-12 w-12'} />
              {(done || isTeller) && (
                <span className="absolute -right-1.5 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-gold text-ink ring-2 ring-ink">
                  {isTeller ? <Feather aria-hidden className="h-3.5 w-3.5" /> : <Check aria-hidden className="h-4 w-4" strokeWidth={3} />}
                </span>
              )}
            </span>
            <div className={`min-w-0 flex-1 ${column ? 'flex items-center gap-2' : ''}`}>
              <p className={`min-w-0 flex-1 truncate text-base ${isTeller ? 'font-bold text-gold-soft' : 'text-ivory'}`}>{seatOf(id)?.name}</p>
              <p className="title-display flex gap-3 text-2xl leading-tight tabular-nums">
                <span className="text-ivory">{pub.scores[id]}</span>
                {gained[id] > 0 && (
                  <span className={`animate-card-deal text-gold-bright ${column ? '-order-1' : ''}`}>{pick(T.gain(gained[id]))}</span>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
};
