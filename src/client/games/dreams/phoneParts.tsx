import React, { useState } from 'react';
import { Check, Mic, Star } from 'lucide-react';
import type { DreamsPublicState } from '../../../shared/types/dreams.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { Picture } from './Picture.js';
import { Enlarged, NumberTag } from './PictureBrowser.js';
import { T, clueText, outcomeText } from './text.js';
import type { WallPicture } from './useStage.js';

interface PartProps {
  pub: DreamsPublicState;
  me: string | undefined;
  seatOf: SeatOf;
}

/** A longer clue needs smaller type to leave room for the pictures. */
const LARGE_CLUE_UP_TO = 36;

/** Whose round it is, the clue once there is one, and the own score. */
export const Banner: React.FC<PartProps> = ({ pub, me, seatOf }) => {
  const { pick } = useI18n();
  const teller = seatOf(pub.tellerId);
  const name = teller?.name ?? '';
  return (
    <section className="velvet-panel shrink-0 px-3 py-2">
      <div className="flex items-center gap-2">
        <Face seat={teller} className="h-7 w-7" />
        <p className="min-w-0 flex-1 truncate text-xs text-slate-300">
          {pick(T.round(pub.round, pub.rounds))} · {pick(me === pub.tellerId ? T.youTell : T.tells(name))}
        </p>
        {me && <p className="title-display shrink-0 text-base text-ivory">{pick(T.score(pub.scores[me]))}</p>}
      </div>
      {pub.clue && (
        <p
          key={pub.round}
          className={`title-display animate-card-deal mt-1 text-center leading-snug text-balance break-words text-gold-soft ${
            (pub.clue.text?.length ?? 0) > LARGE_CLUE_UP_TO ? 'text-base' : 'text-lg'
          }`}
        >
          {pub.clue.text === undefined && <Mic aria-hidden className="mr-1.5 inline h-4 w-4" />}
          {pick(clueText(pub.clue, name))}
        </p>
      )}
      {pub.clue?.written && <p className="text-center text-xs text-amber-200">{pick(T.writtenForThem)}</p>}
    </section>
  );
};

/** Everybody with their score, and who has already chosen. */
export const Players: React.FC<PartProps> = ({ pub, me, seatOf }) => {
  const { pick } = useI18n();
  return (
    <ul className="grid grid-cols-2 gap-2">
      {pub.playerIds.map((id) => {
        const done = pub.doneIds.includes(id);
        return (
          <li key={id} className={`flex min-h-11 items-center gap-2 rounded-2xl border bg-panel/85 px-2.5 py-1 ${done ? 'border-gold/60' : 'border-white/10'}`}>
            <Face seat={seatOf(id)} className="h-7 w-7" />
            <span className={`min-w-0 flex-1 truncate text-xs ${id === me ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
              {id === me ? pick(T.you) : seatOf(id)?.name}
            </span>
            {done && <Check aria-hidden className="h-4 w-4 shrink-0 text-gold-soft" />}
            <span className="text-sm font-bold text-ivory tabular-nums">{pub.scores[id]}</span>
          </li>
        );
      })}
    </ul>
  );
};

const COLUMNS = {
  2: 'w-[calc((100%-0.5rem)/2)]',
  3: 'w-[calc((100%-1rem)/3)]',
  4: 'w-[calc((100%-1.5rem)/4)]',
  5: 'w-[calc((100%-2rem)/5)]',
};

/** Even rows, as large as the screen allows, and smaller once the points have to fit below. */
function wallLook(pictures: number, withPoints: boolean): { wall: string; picture: string } {
  if (pictures > 6) return { wall: '-mx-1.5', picture: COLUMNS[4] };
  if (withPoints) {
    if (pictures === 6) return { wall: 'mx-auto max-w-[32dvh]', picture: COLUMNS[3] };
    return { wall: '', picture: pictures === 5 ? COLUMNS[5] : COLUMNS[4] };
  }
  return pictures === 4
    ? { wall: 'mx-auto max-w-[min(17.5rem,37dvh)]', picture: COLUMNS[2] }
    : { wall: '', picture: COLUMNS[3] };
}

/** More faces than this would hide the picture. */
const LARGE_FACES_UP_TO = 4;

/** The whole wall at once: while it fills, and with votes and owners when the secret is out. */
export const PhoneWall: React.FC<{
  wall: WallPicture[];
  hung: number;
  mine: string[];
  withPoints: boolean;
  me: string | undefined;
  seatOf: SeatOf;
}> = ({ wall, hung, mine, withPoints, me, seatOf }) => {
  const { pick } = useI18n();
  const [enlarged, setEnlarged] = useState<string | null>(null);
  const answered = wall.some((p) => p.isAnswer);
  const look = wallLook(wall.length, withPoints);
  return (
    <>
      <ul className={`flex flex-wrap justify-center gap-2 ${look.wall}`}>
        {wall.map(({ id, number, voterIds, ownerId, isAnswer, drawn }, i) => (
          <li key={id} className={`${look.picture} transition-opacity duration-500 ${answered && !isAnswer ? 'opacity-60' : ''}`}>
            <div className="relative">
              {i < hung ? (
                <button
                  type="button"
                  onClick={() => setEnlarged(id)}
                  aria-label={`${pick(T.enlarge)} ${number}`}
                  className={`animate-card-deal block w-full overflow-hidden rounded-lg border-2 ${
                    isAnswer ? 'border-gold-bright shadow-[0_0_1.25rem_rgb(231_200_91/0.6)]' : 'border-white/15'
                  }`}
                >
                  <Picture id={id} className="w-full" />
                </button>
              ) : (
                <span className="block aspect-[3/4] rounded-lg border-2 border-dashed border-white/15" />
              )}
              <NumberTag number={number} className="top-1 left-1 h-6 min-w-6 text-sm" />
              {isAnswer && <Star aria-hidden className="absolute top-1 right-1 h-6 w-6 rounded-full bg-gold p-1 text-ink" fill="currentColor" />}
              <span className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-wrap justify-center gap-0.5">
                {voterIds.map((voter) => (
                  <span key={voter} className="animate-card-deal">
                    <Face seat={seatOf(voter)} className={voterIds.length > (withPoints ? 1 : LARGE_FACES_UP_TO) ? 'h-5 w-5' : 'h-7 w-7'} ring="border border-gold" />
                  </span>
                ))}
              </span>
            </div>
            <p className={`mt-0.5 h-4 truncate text-center text-2xs ${isAnswer ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
              {ownerId
                ? `${ownerId === me ? pick(T.you) : seatOf(ownerId)?.name}${drawn ? ` · ${pick(T.drawn)}` : ''}`
                : i < hung && mine.includes(id) && pick(T.yours)}
            </p>
          </li>
        ))}
      </ul>
      {enlarged && <Enlarged id={enlarged} onClose={() => setEnlarged(null)} />}
    </>
  );
};

/** What the round brought, and where everybody stands now. */
export const RoundPoints: React.FC<PartProps & { nameOf: (id: string) => string }> = ({ pub, me, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const round = pub.history.at(-1)!;
  const ranked = [...pub.playerIds].sort((a, b) => pub.scores[b] - pub.scores[a]);
  return (
    <section className="velvet-panel px-3 py-3">
      <p className="mb-2 text-center text-sm font-bold text-gold-soft">{pick(outcomeText(round, nameOf))}</p>
      <ol className="grid grid-cols-2 gap-x-4 gap-y-1">
        {ranked.map((id) => (
          <li key={id} className="flex min-h-8 items-center gap-2 text-sm">
            <Face seat={seatOf(id)} className="h-6 w-6" />
            <span className={`min-w-0 flex-1 truncate text-xs ${id === me ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
              {id === me ? pick(T.you) : nameOf(id)}
            </span>
            <span className="text-right font-bold text-gold-soft tabular-nums">{round.points[id] > 0 && pick(T.gain(round.points[id]))}</span>
            <span className="w-5 text-right font-bold text-ivory tabular-nums">{pub.scores[id]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
};
