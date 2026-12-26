import React from 'react';
import { Mic } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import type { DreamsProps } from '../DreamsView.js';
import { allClues } from './pastClues.js';
import { SCORING, T, clueText, revealText } from './text.js';
import { TvEnd } from './TvEnd.js';
import { PastPicture, People, TvWall, rowsFor } from './tvParts.js';
import { wallAt } from './useStage.js';

/** As large as it can be in one line next to the clock. */
const clueSize = (length: number) => (length <= 36 ? 'text-5xl leading-tight' : length <= 48 ? 'text-4xl' : 'text-3xl');

export const TvTable: React.FC<DreamsProps> = (props) => {
  const { pick } = useI18n();
  const { room, pub, stage } = props;
  const seats = useSeats(room);
  const { nameOf, seatOf } = seats;
  const { phase, clue } = pub;
  const teller = nameOf(pub.tellerId);
  if (phase === 'game_over') return <TvEnd {...props} {...seats} />;

  const frame = (children: React.ReactNode) => (
    <TvPlay
      title={[T.round(pub.round, pub.rounds), ...(clue ? [T.tells(teller)] : []), ...(clue?.written ? [T.writtenForThem] : [])].map(pick).join(' · ')}
      headline={
        clue ? (
          <span
            key={pub.round}
            className={`animate-card-deal inline-block max-w-full text-balance break-words text-gold-soft ${clueSize(clue.text?.length ?? 0)} ${
              clue.text === undefined ? '' : '[:lang(zh)_&]:-indent-[0.45em]'
            }`}
          >
            {clue.text === undefined && <Mic aria-hidden className="mr-4 inline h-11 w-11" />}
            {pick(clueText(clue, teller))}
          </span>
        ) : (
          pick(phase === 'skipped' ? T.skipped(teller) : T.waitClue(teller))
        )
      }
      deadline={phase === 'show' || phase === 'reveal' || phase === 'skipped' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {children}
    </TvPlay>
  );

  if (phase === 'clue' || phase === 'skipped') {
    return frame(
      <div className="flex h-full flex-col gap-6">
        <Waiting pub={pub} {...seats} />
        <People pub={pub} seatOf={seatOf} />
      </div>,
    );
  }
  if (phase === 'pick') return frame(<Arriving pub={pub} {...seats} />);

  const wall = wallAt(pub, stage);
  const status = () => {
    if (phase === 'show') return T.onTheWall;
    if (phase === 'vote') return T.vote(teller);
    return revealText(pub.history.at(-1)!, stage, nameOf);
  };
  const line = (
    <p key={pick(status())} className="title-display animate-card-deal text-center text-3xl leading-tight text-balance text-ivory break-keep">
      {pick(status())}
    </p>
  );

  if (rowsFor(wall.length) > 1) {
    return frame(
      <div className="grid h-full grid-cols-[1fr_23rem] grid-rows-[minmax(0,1fr)] gap-6">
        <TvWall wall={wall} hung={stage.hung} seatOf={seatOf} />
        <div className="flex min-h-0 flex-col gap-4">
          <div className="flex min-h-22 items-center justify-center">{line}</div>
          <People pub={pub} seatOf={seatOf} column />
        </div>
      </div>,
    );
  }
  return frame(
    <div className="flex h-full flex-col gap-4">
      <TvWall wall={wall} hung={stage.hung} seatOf={seatOf} />
      {line}
      <People pub={pub} seatOf={seatOf} />
    </div>,
  );
};

type StageProps = Pick<DreamsProps, 'pub'> & Seats;

/** By then everybody knows how points are made, and the pictures are more fun to talk about. */
const RULES_UP_TO_ROUND = 2;
const PAST_PICTURES = 3;

/** The storyteller is thinking: time to learn how points are made, and later to look back. */
const Waiting: React.FC<StageProps> = ({ pub, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const id = pub.phase === 'skipped' ? (pub.nextTellerId ?? pub.tellerId) : pub.tellerId;
  const past = pub.round > RULES_UP_TO_ROUND ? allClues(pub.history).slice(-PAST_PICTURES) : [];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[2fr_3fr] items-center gap-10">
      <div key={id} className="animate-card-deal flex min-w-0 flex-col items-center gap-4 text-center">
        {pub.phase === 'skipped' && <p className="text-2xl text-ivory">{pick(pub.nextTellerId ? T.nextUp : T.resultsNext)}</p>}
        <Face seat={seatOf(id)} className="h-64 w-64" ring="border-4 border-gold-bright" />
        <p className="title-display max-w-full truncate text-5xl leading-tight text-gold-soft">{nameOf(id)}</p>
      </div>
      {past.length > 0 ? (
        <section>
          <h2 className="mb-3 text-center text-xl font-bold text-gold">{pick(T.lastClues)}</h2>
          <ul className="flex justify-center gap-4">
            {past.map((clue, i) => (
              <PastPicture key={i} past={clue} delayMs={i * 150} seatOf={seatOf} nameOf={nameOf} />
            ))}
          </ul>
        </section>
      ) : (
        <Scoring />
      )}
    </div>
  );
};

const Scoring: React.FC = () => {
  const { pick } = useI18n();
  return (
    <ul className="velvet-panel space-y-6 px-10 py-8">
      {SCORING.map(({ points, who, when }) => (
        <li key={points} className="flex items-center gap-7">
          <span className="title-display w-17 shrink-0 text-center text-5xl leading-none text-gold-soft">{pick(T.gain(points))}</span>
          <span className="min-w-0">
            <span className="block text-2xl leading-snug font-bold text-ivory">{pick(who)}</span>
            <span className="block text-xl leading-snug text-slate-300">{pick(when)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
};

/** One place on the wall for each player; it fills when their picture is in. */
const Arriving: React.FC<StageProps> = ({ pub, seatOf, nameOf }) => {
  const { pick } = useI18n();
  const others = pub.playerIds.filter((id) => id !== pub.tellerId);
  const width = others.length <= 4 ? 'w-48' : others.length === 5 ? 'w-44' : 'w-38';
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10">
      <p className="title-display text-center text-3xl text-ivory">{pick(pub.picksEach > 1 ? T.tablePicksTwo : T.tablePicks)}</p>
      <ul className={`flex justify-center ${pub.picksEach > 1 ? 'gap-24' : 'gap-6'}`}>
        {others.map((id) => {
          const isIn = pub.doneIds.includes(id);
          return (
            <li key={id} className={`flex flex-col items-center gap-3 ${width}`}>
              <div className="relative aspect-[3/4] w-full">
                {Array.from({ length: pub.picksEach }, (_, i) => (
                  <div key={i} className={`absolute inset-0 ${pub.picksEach === 1 ? '' : i === 0 ? '-rotate-6' : 'rotate-6'}`}>
                    {isIn ? (
                      <img
                        src="/images/card-back.webp"
                        alt=""
                        className="animate-card-deal h-full w-full rounded-xl border-2 border-gold/60 object-cover shadow-xl"
                      />
                    ) : (
                      <span className="block h-full rounded-xl border-2 border-dashed border-white/20 bg-ink/40" />
                    )}
                  </div>
                ))}
                <Face seat={seatOf(id)} className="!absolute top-1/2 left-1/2 h-26 w-26 -translate-1/2" ring={isIn ? 'border-3 border-gold-bright' : 'border-2 border-white/25'} />
              </div>
              <span className={`max-w-full truncate text-xl ${isIn ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>{nameOf(id)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
