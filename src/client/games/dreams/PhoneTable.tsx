import React, { useEffect, useState } from 'react';
import { dreamsClueProblem, type DreamsPrivateState, type DreamsPublicState } from '../../../shared/types/dreams.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { TapGuard } from '../../ui/TapGuard.js';
import { useSeats } from '../../ui/useSeats.js';
import type { DreamsProps } from '../DreamsView.js';
import { CLUE_FIELD_MAX, ClueForm, inputLook, type SentClue } from './ClueForm.js';
import { PhoneEnd } from './PhoneEnd.js';
import { Picture } from './Picture.js';
import { PictureBrowser, type BrowserMark } from './PictureBrowser.js';
import { Banner, PhoneWall, Players, RoundPoints } from './phoneParts.js';
import { T, outcomeText, revealText, scoreText } from './text.js';
import { useLastSecond } from './useLastSecond.js';
import { useNotes } from './useNotes.js';
import { wallAt } from './useStage.js';

/** The result appears where people have just been tapping; let it sink in before it can be sent away. */
const NEXT_AFTER_MS = 1_500;

/** Everything between the bars at the top and the dock, so that the pictures are as large as they can be. */
const fullHeight = (topBars: string) => ({
  height: `max(17rem, calc(100dvh - env(safe-area-inset-top) - ${topBars} - var(--dock-h, 7rem) - 1.5rem))`,
});
const PLAYER_HEIGHT = fullHeight('3.5rem');
/** Someone who watches is told so in a second bar. */
const WATCHER_HEIGHT = fullHeight('6.1rem');

/** Remounted every round, so that no choice carries over. */
export const PhoneTable: React.FC<DreamsProps> = (props) => <Round key={props.pub.round} {...props} />;

const Round: React.FC<DreamsProps> = ({ room, pub, priv, isHost, onAction, onEmit, stage }) => {
  const { pick } = useI18n();
  const { nameOf, seatOf } = useSeats(room);
  const notes = useNotes(`${room.roomCode}-${room.matchId}`, priv?.hand);
  const [inHand, setInHand] = useState(0);
  const [seenOnWall, setSeenOnWall] = useState<number | null>(null);
  const [changing, setChanging] = useState(false);
  const [aloud, setAloud] = useState(false);

  const { phase, round } = pub;
  const me = priv?.playerId;
  const isTeller = me === pub.tellerId;
  const teller = nameOf(pub.tellerId);
  const hand = priv?.hand ?? [];
  const handPicture = hand[Math.min(inHand, hand.length - 1)];
  // To begin with, a picture this player may vote for.
  const onWall = seenOnWall ?? Math.max(0, pub.wall.findIndex((id) => !priv?.mine.includes(id)));
  const wallPicture = pub.wall[onWall];
  const held = changing ? undefined : priv?.held;
  const isPaused = room.status === 'paused';
  const deadline = isPaused ? undefined : pub.phaseDeadline;
  const others = pub.playerIds.length - 1;
  const done = pub.doneIds.length;
  const isDone = me !== undefined && pub.doneIds.includes(me);

  const act = (action: Record<string, unknown>) => {
    soundEngine.playSfx('buttonTap');
    soundEngine.haptic();
    void onAction({ round, ...action });
  };

  // Still looking for a better picture than the one that has a clue already.
  useLastSecond(phase === 'clue' && isTeller && !held ? deadline : undefined, () => {
    const picture = [priv?.held, handPicture].find((id) => id && !dreamsClueProblem(notes.noteOf(id)));
    if (picture) act({ type: 'tell', picture, text: notes.noteOf(picture) });
  });

  const hold = () => {
    setChanging(false);
    act({ type: 'hold', picture: handPicture });
  };

  const prompt = () => {
    switch (phase) {
      case 'clue':
        if (!isTeller) return me ? T.waitClueBrowse(teller) : T.waitClue(teller);
        return !held ? T.choosePicture : aloud ? T.sayPrompt : T.writeClue;
      case 'pick':
        if (!me) return pub.picksEach > 1 ? T.tablePicksTwo : T.tablePicks;
        if (isTeller) return T.tellerWaitsPicks(done, others);
        if (isDone) return T.waitPicks(done, others);
        return pub.picksEach > 1 ? T.pickTwo(priv?.mine.length ?? 0) : T.pick;
      case 'show':
        return T.onTheWall;
      case 'vote':
        if (!me) return T.tableVotes(done, others);
        if (isTeller) return T.tellerWaitsVotes(done, others);
        return isDone ? T.waitVotes(done, others) : T.vote(teller);
      case 'reveal':
        return revealText(pub.history.at(-1)!, stage, nameOf);
      case 'result':
        return me ? scoreText(pub.history.at(-1)!, me) : outcomeText(pub.history.at(-1)!, nameOf);
      case 'skipped':
        if (!pub.nextTellerId) return T.resultsNext;
        return pub.nextTellerId === me ? T.youNext : T.nextTeller(nameOf(pub.nextTellerId));
      case 'game_over': {
        const mine = pub.rankings?.find((r) => r.playerId === me);
        if (mine) return mine.place === 1 ? T.youWin : T.yourPlace(mine.place);
        return T.winner(pub.rankings!.filter((r) => r.place === 1).map((r) => nameOf(r.playerId)));
      }
    }
  };

  const controls = () => {
    if (phase === 'game_over') return <MatchEndActions isHost={isHost} onEmit={onEmit} />;
    if (!me || !priv) return undefined;
    if (phase === 'clue' && isTeller) {
      return held ? (
        <ClueForm
          text={notes.noteOf(held)}
          onText={(text) => notes.setNote(held, text)}
          deadline={deadline}
          onSend={(clue: SentClue) => act({ type: 'tell', picture: held, ...clue })}
          onAnother={() => setChanging(true)}
          aloud={aloud}
          onAloud={setAloud}
        />
      ) : (
        <MainButton onClick={hold}>{pick(T.useThis)}</MainButton>
      );
    }
    if (phase === 'pick' && !isTeller) {
      const chosen = priv.mine.includes(handPicture);
      return (
        <MainButton disabled={chosen} onClick={() => act({ type: 'pick', picture: handPicture })}>
          {pick(chosen ? T.given : isDone ? T.giveInstead : T.give)}
        </MainButton>
      );
    }
    if (phase === 'vote' && !isTeller) return <VoteButton priv={priv} picture={wallPicture} number={onWall + 1} onVote={act} />;
    if (phase === 'result') {
      return <NextButton room={room} pub={pub} isReady={isDone} onReady={() => act({ type: 'ready' })} />;
    }
    return undefined;
  };

  const guarded = (buttons: React.ReactNode) =>
    buttons && <TapGuard screen={`${phase}-${held}-${aloud}`}>{buttons}</TapGuard>;

  const markInHand = (id: string): BrowserMark => ({ chosen: phase === 'pick' && priv?.mine.includes(id) });
  const markOnWall = (id: string): BrowserMark => ({ own: priv?.mine.includes(id), chosen: priv?.vote === id });
  const myTurns = pub.history.filter((r) => r.tellerId === me).length;
  const tellsAgain = !isTeller && myTurns < pub.rounds / pub.playerIds.length;

  const table = () => {
    switch (phase) {
      case 'clue':
      case 'pick': {
        const shown = isTeller ? (held ?? (phase === 'pick' ? priv?.mine[0] : undefined)) : undefined;
        if (shown) return <SinglePicture id={shown} />;
        if (!me) return <Players pub={pub} seatOf={seatOf} me={me} />;
        return (
          <>
            <PictureBrowser key={phase} pictures={hand} current={Math.min(inHand, hand.length - 1)} onCurrent={setInHand} markOf={markInHand} />
            {phase === 'clue' && tellsAgain && (
              <NoteField text={notes.noteOf(handPicture)} onText={(text) => notes.setNote(handPicture, text)} />
            )}
          </>
        );
      }
      case 'vote':
        return <PictureBrowser pictures={pub.wall} current={onWall} onCurrent={setSeenOnWall} numbered markOf={markOnWall} />;
      case 'skipped':
        return (
          <p className="title-display my-auto text-center text-2xl leading-relaxed text-balance text-ivory">{pick(T.skipped(teller))}</p>
        );
      default:
        return null;
    }
  };

  const wantsAct =
    (phase === 'clue' && isTeller) || ((phase === 'pick' || phase === 'vote') && me !== undefined && !isTeller && !isDone);
  const onlyWall = phase === 'show' || phase === 'reveal' || phase === 'result';

  return (
    <PhonePlay
      prompt={pick(prompt())}
      myTurn={wantsAct}
      deadline={phase === 'show' || phase === 'reveal' || phase === 'skipped' ? undefined : pub.phaseDeadline}
      paused={isPaused}
      controls={guarded(controls())}
    >
      {phase === 'game_over' ? (
        <PhoneEnd pub={pub} me={me} seatOf={seatOf} nameOf={nameOf} />
      ) : onlyWall ? (
        <>
          <Banner pub={pub} me={me} seatOf={seatOf} />
          <PhoneWall wall={wallAt(pub, stage)} hung={stage.hung} mine={priv?.mine ?? []} withPoints={phase === 'result'} seatOf={seatOf} me={me} />
          {phase === 'result' && <RoundPoints pub={pub} me={me} seatOf={seatOf} nameOf={nameOf} />}
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2.5" style={me ? PLAYER_HEIGHT : WATCHER_HEIGHT}>
            <Banner pub={pub} me={me} seatOf={seatOf} />
            {table()}
          </div>
          {me && phase !== 'skipped' && <Players pub={pub} seatOf={seatOf} me={me} />}
        </>
      )}
    </PhonePlay>
  );
};

const SinglePicture: React.FC<{ id: string }> = ({ id }) => (
  <div className="[container-type:size] flex min-h-0 flex-1 items-center justify-center">
    <Picture id={id} className="w-[min(100cqw,75cqh)] rounded-xl border-2 border-gold-bright" />
  </div>
);

/** A clue for later, while somebody else is thinking of theirs. */
const NoteField: React.FC<{ text: string; onText: (text: string) => void }> = ({ text, onText }) => {
  const { pick } = useI18n();
  const problem = text.trim() ? dreamsClueProblem(text) : null;
  return (
    <div className="shrink-0">
      <input
        value={text}
        onChange={(e) => onText(e.target.value)}
        maxLength={CLUE_FIELD_MAX}
        placeholder={pick(T.note)}
        aria-label={pick(T.note)}
        aria-invalid={problem !== null}
        autoComplete="off"
        enterKeyHint="done"
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()}
        className={inputLook}
      />
      {problem && <p className="mt-1.5 text-xs font-bold text-rose-200">{pick(problem)}</p>}
    </div>
  );
};

const MainButton: React.FC<{ disabled?: boolean; onClick: () => void; children: React.ReactNode }> = (props) => (
  <button type="button" {...props} className="btn-gold min-h-12 w-full px-3 text-base" />
);

const VoteButton: React.FC<{
  priv: DreamsPrivateState;
  picture: string;
  number: number;
  onVote: (action: Record<string, unknown>) => void;
}> = ({ priv, picture, number, onVote }) => {
  const { pick } = useI18n();
  const own = priv.mine.includes(picture);
  const chosen = priv.vote === picture;
  const label = own ? T.notYourOwn : chosen ? T.votedFor(number) : priv.vote ? T.voteInstead(number) : T.voteFor(number);
  return (
    <MainButton disabled={own || chosen} onClick={() => onVote({ type: 'vote', picture })}>
      {pick(label)}
    </MainButton>
  );
};

const NextButton: React.FC<{
  room: DreamsProps['room'];
  pub: DreamsPublicState;
  isReady: boolean;
  onReady: () => void;
}> = ({ room, pub, isReady, onReady }) => {
  const { pick } = useI18n();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), NEXT_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const people = room.seats.filter((s) => !s.isBot && !s.botTakeover && s.connected);
  const readyCount = people.filter((s) => pub.doneIds.includes(s.id)).length;
  return (
    <MainButton disabled={!settled || isReady} onClick={onReady}>
      {pick(isReady ? T.waitReady(readyCount, people.length) : pub.nextTellerId ? T.next : T.toTheEnd)}
    </MainButton>
  );
};
