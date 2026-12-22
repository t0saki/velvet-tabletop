import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import type { OnewordPublicState } from '../../../shared/types/oneword.js';
import type { RoomPublicState } from '../../../shared/types.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Face } from '../../ui/Face.js';
import { useSeats } from '../../ui/useSeats.js';
import { GuessForm } from './GuessForm.js';
import { PhoneEnd } from './PhoneEnd.js';
import { BothLanguages, ClueCard, OutcomePip, RoundTrack, type OnewordProps } from './parts.js';
import { ReviewBoard } from './ReviewBoard.js';
import { T, outcomeText } from './text.js';
import { JudgeControls, ReviewControls, WriteForm } from './WriterControls.js';

/** The result appears where people have just been tapping; let it sink in before it can be sent away. */
const NEXT_AFTER_MS = 1_500;

export const cluesDone = (pub: OnewordPublicState): [done: number, all: number] => [
  pub.writers.reduce((sum, writer) => sum + writer.written, 0),
  pub.writers.length * pub.cluesPerWriter,
];

const votesDone = ({ voterIds, votedIds }: OnewordPublicState): [done: number, all: number] => [
  votedIds.filter((id) => voterIds.includes(id)).length,
  voterIds.length,
];

type PartProps = Pick<OnewordProps, 'room' | 'pub'>;

const Status: React.FC<PartProps & { isMe: boolean }> = ({ room, pub, isMe }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  return (
    <section className="velvet-panel space-y-2.5 px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <Face seat={seatOf(pub.guesserId)} className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="title-display truncate text-base text-ivory">
            {pick(isMe ? T.youGuess : T.guesses(nameOf(pub.guesserId)))}
          </p>
          <p className="text-2xs text-slate-300">{pick(T.round(pub.round, pub.rounds))}</p>
        </div>
        <p className="title-display shrink-0 text-xl text-gold-soft">{pick(T.score(pub.score))}</p>
      </div>
      <RoundTrack pub={pub} className="justify-between" pipClassName="h-4.5 w-4.5" />
    </section>
  );
};

/** Who has done their part: writing clues first, checking them afterwards. */
const Progress: React.FC<PartProps> = ({ room, pub }) => {
  const { pick } = useI18n();
  const { seatOf } = useSeats(room);
  const reviewing = pub.phase === 'review';
  const people = reviewing
    ? pub.voterIds.map((id) => ({ id, done: pub.votedIds.includes(id) }))
    : pub.writers.map((w) => ({ id: w.playerId, done: w.written === pub.cluesPerWriter }));
  return (
    <section className="velvet-panel px-3 py-3">
      <p className="text-center text-sm font-bold text-gold">
        {pick(reviewing ? T.checked(...votesDone(pub)) : T.written(...cluesDone(pub)))}
      </p>
      <ul className="mt-2.5 flex flex-wrap justify-center gap-x-3 gap-y-2">
        {people.map(({ id, done }) => (
          <li key={id} className={`flex w-14 flex-col items-center gap-0.5 ${done ? '' : 'opacity-55'}`}>
            <span className="relative">
              <Face seat={seatOf(id)} className="h-10 w-10" />
              {done && (
                <span className="absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-gold text-ink">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="max-w-full truncate text-2xs text-slate-200">{seatOf(id)?.name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

const GuessBanner: React.FC<PartProps> = ({ room, pub }) => {
  const { pick } = useI18n();
  const { nameOf } = useSeats(room);
  return (
    <section className="velvet-panel animate-card-deal px-4 py-3 text-center">
      <p className="text-xs text-slate-300">{pick(T.says(nameOf(pub.guesserId)))}</p>
      <p className="text-2xl font-black break-words text-gold-soft">{pub.guess}</p>
    </section>
  );
};

/** The clues that count come first; on a small screen the cancelled ones only need a line. */
const Cards: React.FC<PartProps & { placed: number }> = ({ room, pub, placed }) => {
  const { pick } = useI18n();
  const { seatOf } = useSeats(room);
  const finished = pub.phase === 'result' ? pub.history.at(-1)!.clues : undefined;
  if (finished) {
    return (
      <div className="grid auto-rows-fr grid-cols-2 gap-2">
        {[...finished]
          .sort((a, b) => Number(a.cancelled) - Number(b.cancelled))
          .map(({ text, cancelled, playerId }, i) => (
            <ClueCard key={i} text={text} cancelled={cancelled} author={seatOf(playerId)} className="min-h-16" />
          ))}
      </div>
    );
  }
  const onTable = pub.table.slice(0, placed).map((card, i) => ({ ...card, key: i }));
  const faceDown = onTable.filter((card) => card.text === undefined);
  return (
    <>
      <div className="grid auto-rows-fr grid-cols-2 gap-2">
        {onTable
          .filter((card) => card.text !== undefined)
          .map((card) => (
            <ClueCard key={card.key} text={card.text} author={seatOf(card.playerId)} className="min-h-16" />
          ))}
      </div>
      {faceDown.length > 0 && (
        <ul className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
          <li className="mr-1 font-bold text-rose-200">{pick(T.cancelled)}</li>
          {faceDown.map((card) => (
            <li
              key={card.key}
              className="animate-card-deal flex min-h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 py-1 pr-2.5 pl-1"
            >
              <Face seat={seatOf(card.playerId)} className="h-6 w-6" />
              <span className="max-w-28 truncate">{seatOf(card.playerId)?.name}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

const Result: React.FC<{ pub: OnewordPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  const round = pub.history.at(-1)!;
  return (
    <section className="velvet-panel animate-card-deal px-4 py-3 text-center">
      <p className="text-xs text-slate-300">{pick(T.wasIt)}</p>
      <BothLanguages word={round.answer} className="text-3xl" subClassName="text-sm" />
      <p className="mt-1.5 flex items-center justify-center gap-2 text-sm font-bold text-ivory">
        <OutcomePip outcome={round.outcome} className="h-5 w-5" />
        {pick(outcomeText(round))}
      </p>
    </section>
  );
};

const NextControls: React.FC<{ room: RoomPublicState; pub: OnewordPublicState; myId: string; onReady: () => void }> = ({
  room,
  pub,
  myId,
  onReady,
}) => {
  const { pick } = useI18n();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), NEXT_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const people = room.seats.filter((s) => !s.isBot && !s.botTakeover && s.connected);
  const isReady = pub.readyIds.includes(myId);
  const readyCount = people.filter((s) => pub.readyIds.includes(s.id)).length;
  return (
    <button type="button" disabled={!settled || isReady} onClick={onReady} className="btn-gold min-h-12 w-full text-base">
      {pick(isReady ? T.waitReady(readyCount, people.length) : pub.nextGuesserId ? T.next : T.toTheEnd)}
    </button>
  );
};

/** Remounted every round, so that nothing typed or opened carries over. */
export const PhoneTable: React.FC<OnewordProps & { placed: number }> = ({
  room,
  pub,
  priv,
  isHost,
  onAction,
  onEmit,
  placed,
}) => {
  const { pick } = useI18n();
  const { nameOf } = useSeats(room);
  const [reviewOpen, setReviewOpen] = useState(false);

  const myId = priv?.playerId;
  const isGuesser = myId === pub.guesserId;
  const guesser = nameOf(pub.guesserId);
  const { phase } = pub;
  const { word, mine, clues } = priv ?? {};
  const myMarks = clues?.filter((clue) => clue.markedBy.includes(myId!)).length ?? 0;
  const hasWritten = mine?.every((text) => text !== null) ?? false;
  const hasChecked = myId !== undefined && pub.votedIds.includes(myId);
  const paused = room.status === 'paused';

  const act = (action: Record<string, unknown>) => {
    soundEngine.playSfx('buttonTap');
    soundEngine.haptic();
    void onAction(action);
  };

  const prompt = () => {
    switch (phase) {
      case 'write':
        if (isGuesser || !word) return isGuesser ? T.guesserWaits(...cluesDone(pub)) : T.written(...cluesDone(pub));
        if (hasWritten) return T.waitWriters(...cluesDone(pub));
        return pub.cluesPerWriter > 1 ? T.peekThenWriteTwo : T.peekThenWrite;
      case 'review':
        if (!word) return T.guesserReview;
        return hasChecked ? T.canChange : T.reviewPrompt;
      case 'show':
        return T.show;
      case 'guess':
        return isGuesser ? T.guessPrompt : T.watchGuess(guesser);
      case 'answer':
        return T.isItRight;
      case 'judge':
        return word ? T.judgePrompt(pub.guess ?? '') : isGuesser ? T.waitJudge : T.tvJudge;
      case 'result':
        return !pub.nextGuesserId
          ? T.lastRound
          : pub.nextGuesserId === myId
            ? T.youNext
            : T.nextGuesser(nameOf(pub.nextGuesserId));
      case 'game_over':
        return T.lastRound;
    }
  };

  const controls = () => {
    if (phase === 'game_over') return <MatchEndActions isHost={isHost} onEmit={onEmit} />;
    if (myId === undefined) return undefined;
    if (phase === 'result') {
      return <NextControls room={room} pub={pub} myId={myId} onReady={() => act({ type: 'ready' })} />;
    }
    if (isGuesser) {
      return phase === 'guess' ? (
        <GuessForm onGuess={(text) => act({ type: 'guess', text })} onPass={() => act({ type: 'pass' })} />
      ) : undefined;
    }
    if (phase === 'write' && word && mine) {
      return (
        <WriteForm
          word={word}
          mine={mine}
          deadline={pub.phaseDeadline}
          onWrite={(slot, text) => act({ type: 'write', slot, text })}
        />
      );
    }
    if (phase === 'review') {
      return (
        <ReviewControls
          opened={reviewOpen}
          marked={myMarks}
          done={hasChecked}
          progress={votesDone(pub)}
          onChecked={() => act({ type: 'checked' })}
        />
      );
    }
    if (phase === 'judge') return <JudgeControls myVote={priv?.myVote} onVote={(close) => act({ type: 'vote', close })} />;
    return undefined;
  };

  const myTurn =
    (phase === 'guess' && isGuesser) ||
    (word !== undefined &&
      ((phase === 'write' && !hasWritten) || ((phase === 'review' || phase === 'judge') && !hasChecked)));
  const cancelled = phase === 'write' || phase === 'review' ? [] : (clues?.filter((clue) => clue.cancelled) ?? []);

  return (
    <PhonePlay
      prompt={pick(prompt())}
      myTurn={myTurn}
      deadline={phase === 'show' || phase === 'answer' ? undefined : pub.phaseDeadline}
      paused={paused}
      controls={controls()}
    >
      {phase === 'game_over' ? (
        <PhoneEnd room={room} pub={pub} />
      ) : (
        <>
          <Status room={room} pub={pub} isMe={isGuesser} />
          {phase === 'result' && <Result pub={pub} />}
          {(phase === 'answer' || phase === 'judge') && <GuessBanner room={room} pub={pub} />}
          {word && clues && phase === 'review' && (
            <ReviewBoard
              room={room}
              myId={myId!}
              guesserName={guesser}
              word={word}
              clues={clues}
              opened={reviewOpen}
              onOpen={setReviewOpen}
              onMark={(clue, on) => act({ type: 'mark', clue, on })}
            />
          )}
          {word && phase !== 'review' && (
            <PrivacyPeekCard title={pick(T.secret)} subtitle={pick(T.hideFrom(guesser))}>
              <div className="text-center">
                <BothLanguages word={word} className="text-3xl" subClassName="text-base" />
                {mine?.some(Boolean) && (
                  <p className="mt-2 text-sm text-slate-200">
                    {pick(T.youWrote)}: {mine.filter(Boolean).join(' · ')}
                  </p>
                )}
                {cancelled.length > 0 && (
                  <p className="mt-1 text-sm text-rose-200">
                    {pick(T.cancelledList)}: {cancelled.map((clue) => clue.text).join(' · ')}
                  </p>
                )}
              </div>
            </PrivacyPeekCard>
          )}
          {isGuesser && phase === 'write' && (
            <p className="px-2 text-center text-sm leading-relaxed text-balance text-slate-200">{pick(T.guesserTip)}</p>
          )}
          {(phase === 'write' || phase === 'review') && <Progress room={room} pub={pub} />}
          <Cards room={room} pub={pub} placed={placed} />
        </>
      )}
    </PhonePlay>
  );
};
