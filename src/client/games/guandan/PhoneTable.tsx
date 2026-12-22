import React, { useEffect, useState } from 'react';
import {
  gdPlayable,
  gdReadings,
  gdReturnChoices,
  gdTributeChoices,
  type GuandanCard,
  type GuandanPublicState,
} from '../../../shared/types/guandan.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import type { GuandanProps } from '../GuandanView.js';
import { useSeats } from '../../ui/useSeats.js';
import { MyHand, useHandCover, type HandCover } from './MyHand.js';
import { DealFacts, SeatRow } from './PhoneSeats.js';
import { PhoneResult } from './Result.js';
import { isEnded, tableReading, teamOf } from './shared.js';
import { PhoneTribute } from './Tribute.js';
import { T, joinNames, placeText, readingText } from './text.js';

/** The selected cards, limited to what is still in the hand. */
function useSelection(hand: readonly GuandanCard[]) {
  const [picked, setPicked] = useState<ReadonlySet<GuandanCard>>(new Set());
  const selected = new Set(hand.filter((c) => picked.has(c)));
  return {
    selected,
    select: (cards: readonly GuandanCard[], on: boolean) =>
      setPicked((before) => {
        const next = new Set(before);
        for (const card of cards) {
          if (on) next.add(card);
          else next.delete(card);
        }
        return next;
      }),
    replace: (cards: readonly GuandanCard[]) => setPicked(new Set(cards)),
  };
}

export const PhoneTable: React.FC<GuandanProps> = (props) => {
  const { room, pub, priv, isHost, resultReady, onAction, onEmit } = props;
  const { pick, lang } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const me = priv?.playerId;
  const cover = useHandCover(pub.deal);
  const [busy, setBusy] = useState(false);
  const act = (action: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true);
    void onAction(action).finally(() => setBusy(false));
  };

  const frame = (prompt: string, myTurn: boolean, controls: React.ReactNode, children: React.ReactNode) => (
    <PhonePlay
      prompt={prompt}
      myTurn={myTurn}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={controls}
    >
      <div className="space-y-3 [@media(max-height:600px)]:-mt-1 [@media(max-height:600px)]:space-y-1.5">{children}</div>
    </PhonePlay>
  );
  const names = (ids: string[]) => joinNames(ids.map(nameOf), lang);
  const pending = me !== undefined && pub.pendingIds.includes(me);

  if (isEnded(pub) && resultReady) {
    const over = pub.phase === 'game_over';
    const won = me !== undefined && pub.winner === teamOf(pub, me);
    const prompt = over
      ? me === undefined
        ? T.wins(pub.winner!, pub.matchLength === 'single')
        : won
          ? T.youWin
          : T.youLose
      : pending
        ? T.nextDeal
        : T.waitContinue(pub.pendingIds.length);
    const controls = over ? (
      <MatchEndActions isHost={isHost} onEmit={onEmit} />
    ) : (
      me !== undefined && (
        <button
          type="button"
          disabled={!pending}
          onClick={() => act({ type: 'continue' })}
          className="btn-gold min-h-13 w-full text-lg disabled:opacity-40"
        >
          {pick(T.continue)}
        </button>
      )
    );
    return frame(pick(prompt), pending, controls, <PhoneResult pub={pub} seatOf={seatOf} me={me} />);
  }

  const facts = <DealFacts pub={pub} />;
  if (pub.phase === 'tribute' || pub.phase === 'return') {
    const giving = pub.phase === 'tribute';
    const waiting = pick((giving ? T.giving : T.returning)(names(pub.pendingIds)));
    const panel = (
      <section className="velvet-panel px-3 py-2">
        <PhoneTribute pub={pub} seatOf={seatOf} />
      </section>
    );
    if (!priv) return frame(waiting, false, null, <>{facts}{panel}</>);
    return (
      <GiftPhase key={pub.phase} {...props} priv={priv} cover={cover} pending={pending} waiting={waiting} act={act} frame={frame}>
        {facts}
        {panel}
      </GiftPhase>
    );
  }

  const table = (
    <>
      {facts}
      {pub.opening && pub.tribute ? <OpeningTribute pub={pub} seatOf={seatOf} names={names} /> : <SeatRow pub={pub} me={me} seatOf={seatOf} />}
    </>
  );
  if (!priv) {
    return frame(isEnded(pub) ? pick(T.dealOver) : pick(T.waitFor(nameOf(pub.currentPlayerId ?? ''))), false, null, table);
  }
  return (
    <PlayPhase {...props} priv={priv} cover={cover} nameOf={nameOf} busy={busy} act={act} frame={frame}>
      {table}
    </PlayPhase>
  );
};

type Frame = (prompt: string, myTurn: boolean, controls: React.ReactNode, children: React.ReactNode) => React.ReactElement;
type SeatedProps = GuandanProps & {
  priv: NonNullable<GuandanProps['priv']>;
  cover: HandCover;
  act: (action: Record<string, unknown>) => void;
  frame: Frame;
  children: React.ReactNode;
};

const OpeningTribute: React.FC<{
  pub: GuandanPublicState;
  seatOf: ReturnType<typeof useSeats>['seatOf'];
  names: (ids: string[]) => string;
}> = ({ pub, seatOf, names }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel px-3 py-2 text-center text-sm">
      {pub.tribute!.refusedBy.length > 0 ? pick(T.refused(names(pub.tribute!.refusedBy))) : <PhoneTribute pub={pub} seatOf={seatOf} />}
    </section>
  );
};

const GiftPhase: React.FC<SeatedProps & { pending: boolean; waiting: string }> = ({
  pub,
  priv,
  cover,
  pending,
  waiting,
  act,
  frame,
  children,
}) => {
  const { pick } = useI18n();
  const giving = pub.phase === 'tribute';
  const choices = pending ? (giving ? gdTributeChoices : gdReturnChoices)(priv.hand, pub.level) : [];
  const [card, setCard] = useState<GuandanCard | null>(giving ? (choices[0] ?? null) : null);
  const chosen = card !== null && choices.includes(card) ? card : null;
  return frame(
    pending ? pick(giving ? T.youGive : T.youReturn) : waiting,
    pending,
    <button
      type="button"
      // Closed for a new deal, so the second tap of a double "Continue" gives nothing away
      disabled={!pending || chosen === null || !cover.open}
      onClick={() => act({ type: giving ? 'give' : 'giveBack', card: chosen })}
      className="btn-gold min-h-13 w-full text-lg disabled:opacity-40"
    >
      {pick(giving ? T.give : T.giveBack)}
    </button>,
    <>
      {children}
      <MyHand
        pub={pub}
        hand={priv.hand}
        cover={cover}
        selected={new Set(chosen === null ? [] : [chosen])}
        allowed={pending ? new Set(choices) : undefined}
        onSelect={(cards, on) => {
          const next = cards.find((c) => choices.includes(c));
          if (next !== undefined) setCard(on ? next : null);
        }}
        status={pending ? pick(giving ? T.anySuit : T.brightCards) : ''}
      />
    </>,
  );
};

const PlayPhase: React.FC<SeatedProps & { nameOf: (id: string) => string; busy: boolean }> = ({
  pub,
  priv,
  cover,
  nameOf,
  busy,
  act,
  frame,
  children,
}) => {
  const { pick } = useI18n();
  const { selected, select, replace } = useSelection(priv.hand);
  const [readingAt, setReadingAt] = useState(0);
  const [hintAt, setHintAt] = useState(0);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    setHintAt(0);
    setStuck(false);
  }, [pub.turn]);

  const myTurn = pub.currentPlayerId === priv.playerId;
  const leading = pub.topPlayerId === null;
  const onTable = tableReading(pub);
  const cards = [...selected];
  // Before my turn the selection is a plan, so it is only named, not compared
  const toBeat = pub.topPlayerId === priv.playerId ? null : onTable;
  const readings = gdPlayable(cards, pub.level, toBeat);
  const reading = readings[readingAt % Math.max(1, readings.length)];
  // The dock is visible to the neighbours, so with the hand covered it says nothing about the cards
  const canPlay = myTurn && cover.open && reading !== undefined;
  const choose = (cardsToChange: readonly GuandanCard[], on: boolean) => {
    setReadingAt(0);
    setStuck(false);
    select(cardsToChange, on);
  };

  const status = () => {
    if (cards.length === 0) return stuck ? pick(T.nothingBeats) : null;
    if (reading) return pick(readingText(reading, pub.level));
    const [best] = gdReadings(cards, pub.level);
    if (best) return pick(T.tooLow(readingText(best, pub.level)));
    return `${pick(T.selected(cards.length))} · ${pick(T.noCombination)}`;
  };

  const finished = pub.finishedIds.indexOf(priv.playerId);
  let prompt = pick(T.waitFor(nameOf(pub.currentPlayerId ?? '')));
  if (isEnded(pub)) prompt = pick(T.dealOver);
  else if (myTurn && leading) prompt = pick(pub.tookOverLead ? T.yourTakeover : T.yourLead);
  else if (myTurn) prompt = pick(teamOf(pub, pub.topPlayerId!) === teamOf(pub, priv.playerId) ? T.partnerAhead : T.yourTurn);

  if (finished >= 0) {
    return frame(
      prompt,
      false,
      null,
      <>
        {children}
        <section className="velvet-panel flex min-h-32 flex-col items-center justify-center gap-1 px-4 text-center">
          <p className="title-display text-2xl text-gold-soft">{pick(T.youFinished(placeText(finished + 1, false)))}</p>
          {!isEnded(pub) && <p className="text-sm text-slate-300">{pick(T.helpPartner)}</p>}
        </section>
      </>,
    );
  }

  const small = 'btn-ghost h-13 text-sm disabled:opacity-40';
  const controls = (
    <div className="grid grid-cols-[1fr_1fr_1.15fr_1.9fr] gap-2">
      <button
        type="button"
        disabled={!myTurn || !cover.open}
        className={small}
        onClick={() => {
          setReadingAt(0);
          setStuck(priv.hints.length === 0);
          replace(priv.hints[hintAt % priv.hints.length] ?? []);
          setHintAt(hintAt + 1);
        }}
      >
        {pick(T.hint)}
      </button>
      <button type="button" disabled={!cover.open} className={small} onClick={() => replace([])}>
        {pick(T.clear)}
      </button>
      <ConfirmButton
        key={pub.turn}
        disabled={!myTurn || leading || busy}
        className={small}
        prompt={pick(T.confirmPass)}
        onConfirm={() => act({ type: 'pass', turn: pub.turn })}
      >
        {pick(T.pass)}
      </ConfirmButton>
      <button
        type="button"
        disabled={!canPlay || busy}
        className="btn-gold h-13 px-1 text-base leading-tight disabled:opacity-40"
        onClick={() =>
          canPlay &&
          act({ type: 'play', turn: pub.turn, cards, reading: { kind: reading.kind, rank: reading.rank } })
        }
      >
        {pick(canPlay ? T.playIt(reading) : T.play)}
      </button>
    </div>
  );

  return frame(
    prompt,
    myTurn,
    controls,
    <>
      {children}
      <MyHand
        pub={pub}
        hand={priv.hand}
        cover={cover}
        selected={selected}
        onSelect={choose}
        status={status()}
        onOtherReading={readings.length > 1 ? () => setReadingAt((readingAt + 1) % readings.length) : undefined}
      />
    </>,
  );
};
