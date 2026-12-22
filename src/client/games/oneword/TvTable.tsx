import React from 'react';
import { Check } from 'lucide-react';
import { getGameCatalogEntry } from '../../../shared/catalog.js';
import { finalVerdict, type OnewordPublicState, type OnewordTableCard } from '../../../shared/types/oneword.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { pointsEach } from '../../ui/results.js';
import { useSeats } from '../../ui/useSeats.js';
import { cluesDone } from './PhoneTable.js';
import { ClueCard, OutcomePip, RoundTrack, type OnewordProps } from './parts.js';
import { T, VERDICT, bestMoments, outcomeText } from './text.js';

type PartProps = Pick<OnewordProps, 'room' | 'pub'>;

/** Nothing but backs of cards: the guesser is looking at this screen. */
const WritingTable: React.FC<PartProps> = ({ room, pub }) => {
  const { pick } = useI18n();
  const { seatOf } = useSeats(room);
  const guesser = seatOf(pub.guesserId);
  const reviewing = pub.phase === 'review';
  const crowded = pub.writers.length > 6;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10">
      <div className="flex items-center gap-8">
        <Face seat={guesser} className="h-28 w-28" />
        <p className="title-display text-6xl text-gold-soft">
          {pick(reviewing ? T.checked(pub.votedIds.length, pub.voterIds.length) : T.written(...cluesDone(pub)))}
        </p>
      </div>
      <ul className={`flex w-full justify-center ${crowded ? 'gap-4' : 'gap-8'}`}>
        {pub.writers.map(({ playerId, written }) => (
          <li key={playerId} className={`flex flex-col items-center gap-3 ${crowded ? 'w-30' : 'w-40'}`}>
            <div className="flex w-full justify-center gap-2">
              {Array.from({ length: pub.cluesPerWriter }, (_, i) => (
                <div
                  key={i}
                  className={`relative aspect-[5/7] rounded-xl ${pub.cluesPerWriter > 1 ? 'w-1/2' : crowded ? 'w-24' : 'w-28'} ${
                    i < written ? '' : 'border-2 border-dashed border-white/30'
                  }`}
                >
                  {i < written && (
                    <img
                      src="/images/card-back.webp"
                      alt=""
                      className="animate-card-deal h-full w-full rounded-xl border border-gold/60 object-cover shadow-2xl"
                    />
                  )}
                  {reviewing && i === 0 && pub.votedIds.includes(playerId) && (
                    <span className="absolute -top-3 -right-3 flex h-10 w-10 items-center justify-center rounded-full bg-gold text-ink">
                      <Check className="h-6 w-6" strokeWidth={3} />
                    </span>
                  )}
                </div>
              ))}
            </div>
            <Face seat={seatOf(playerId)} className="h-14 w-14" />
            <span className="max-w-full truncate text-lg">{seatOf(playerId)?.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const cardWidth = (cards: number) => (cards <= 6 ? 'w-72' : cards <= 8 ? 'w-64' : 'w-56');

/** The clue cards stay where they are from the first one placed until the end of the round. */
const CardTable: React.FC<PartProps & { placed: number }> = ({ room, pub, placed }) => {
  const { lang, pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const round = pub.phase === 'result' ? pub.history.at(-1)! : undefined;
  const cards: Array<OnewordTableCard & { cancelled?: boolean }> = round?.clues ?? pub.table.slice(0, placed);
  const count = round?.clues.length ?? pub.table.length;
  const height = count <= 4 ? 'h-48' : 'h-36';

  const banner = () => {
    if (round) {
      return (
        <div key="answer" className="animate-flip-in text-center">
          <p className="text-xl text-slate-200">{pick(T.wasIt)}</p>
          <p className="flex items-center justify-center gap-6 text-7xl leading-tight font-black text-gold-soft">
            <OutcomePip outcome={round.outcome} className="h-16 w-16" />
            {round.answer[lang]}
          </p>
        </div>
      );
    }
    if (pub.guess === undefined) return <Face key="guesser" seat={seatOf(pub.guesserId)} className="h-32 w-32" />;
    return (
      <div key="guess" className="animate-card-deal text-center">
        <p className="text-xl text-slate-200">{pick(T.says(nameOf(pub.guesserId)))}</p>
        <p className={`leading-tight font-black break-words text-ivory ${pub.guess.length > 16 ? 'text-4xl' : 'text-6xl'}`}>
          {pub.guess}
        </p>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6">
      <div className="flex h-36 shrink-0 items-center justify-center">{banner()}</div>
      <div className={`flex flex-wrap content-start justify-center gap-4 ${count > 4 ? 'h-76' : 'h-48'} ${count === 9 ? 'max-w-[74rem]' : count > 4 ? 'max-w-[70rem]' : ''}`}>
        {cards.map((card, i) => (
          <ClueCard
            key={i}
            large
            text={card.text}
            cancelled={card.cancelled}
            author={seatOf(card.playerId)}
            className={`${cardWidth(count)} ${height}`}
          />
        ))}
      </div>
    </div>
  );
};

const End: React.FC<PartProps & Pick<OnewordProps, 'isHost' | 'onEmit'>> = ({ room, pub, isHost, onEmit }) => {
  const { lang, pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const moments = bestMoments(pub.history, nameOf, (answer) => answer[lang]);
  return (
    <div className="grid h-full grid-cols-[20rem_1fr] gap-8">
      <div className="flex flex-col items-center justify-center text-center">
        <p className="title-display text-[10rem] leading-none text-gold-soft">{pub.score}</p>
        <p className="mt-2 text-2xl text-ivory">{pick(T.outOf(pub.rounds))}</p>
        {Boolean(pub.partyPoints) && <p className="mt-4 text-xl font-bold text-gold-soft">{pick(pointsEach(pub.partyPoints!))}</p>}
        <div className="mt-8">
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        </div>
      </div>
      <div className="flex min-h-0 flex-col justify-center gap-5">
        <ol
          className="grid grid-flow-col grid-cols-2 gap-x-6 gap-y-2"
          style={{ gridTemplateRows: `repeat(${Math.ceil(pub.rounds / 2)}, auto)` }}
        >
          {pub.history.map((round, i) => (
            <li key={i} className="velvet-panel flex h-12 items-center gap-3 !rounded-xl px-4">
              <OutcomePip outcome={round.outcome} className="h-7 w-7" />
              <span className="min-w-0 flex-1 truncate text-xl font-bold text-ivory">
                {pick(round.answer)}
                {round.outcome === 'wrong' && <span className="ml-3 text-lg font-normal text-rose-200">{round.guess}</span>}
              </span>
              <span className="max-w-32 truncate text-base text-slate-300">{nameOf(round.guesserId)}</span>
              <Face seat={seatOf(round.guesserId)} className="h-8 w-8" />
            </li>
          ))}
        </ol>
        {moments.length > 0 && (
          <section>
            <h3 className="text-base font-bold text-gold">{pick(T.moments)}</h3>
            <ul className="mt-1 space-y-1 text-xl text-ivory">
              {moments.map((moment) => (
                <li key={moment.en} className="truncate">
                  {pick(moment)}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};

export const TvTable: React.FC<OnewordProps & { placed: number }> = ({ room, pub, isHost, onEmit, placed }) => {
  const { pick } = useI18n();
  const { nameOf } = useSeats(room);
  const guesser = nameOf(pub.guesserId);
  const name = pick(getGameCatalogEntry('oneword').title);
  const over = pub.phase === 'game_over';

  const headline = (state: OnewordPublicState) => {
    switch (state.phase) {
      case 'write':
        return T.tvWrite(guesser);
      case 'review':
        return T.tvReview;
      case 'show':
        return T.show;
      case 'guess':
        return T.tvGuess(guesser);
      case 'answer':
        return T.isItRight;
      case 'judge':
        return T.tvJudge;
      case 'result':
        return outcomeText(state.history.at(-1)!);
      case 'game_over':
        return VERDICT[finalVerdict(state.score, state.rounds).verdict];
    }
  };

  const footer = () => {
    if (pub.phase === 'judge') return pick(T.voted(pub.votedIds.length, pub.voterIds.length));
    if (pub.phase === 'guess') return pick(T.wrongCosts);
    if (pub.phase === 'result') return pick(pub.nextGuesserId ? T.nextGuesser(nameOf(pub.nextGuesserId)) : T.lastRound);
    return '';
  };

  return (
    <TvPlay
      title={over ? name : [name, pick(T.round(pub.round, pub.rounds)), pick(T.score(pub.score))].join(' · ')}
      headline={pick(headline(pub))}
      deadline={pub.phase === 'show' || pub.phase === 'answer' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {over ? (
        <End room={room} pub={pub} isHost={isHost} onEmit={onEmit} />
      ) : (
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1">
            {pub.phase === 'write' || pub.phase === 'review' ? (
              <WritingTable room={room} pub={pub} />
            ) : (
              <CardTable key={pub.round} room={room} pub={pub} placed={placed} />
            )}
          </div>
          <div className="flex h-10 items-center justify-between gap-6">
            <RoundTrack pub={pub} className="gap-2.5" pipClassName="h-8 w-8" />
            <p className="text-xl text-slate-200">{footer()}</p>
          </div>
        </div>
      )}
    </TvPlay>
  );
};
