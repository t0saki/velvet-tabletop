import React, { useEffect, useState } from 'react';
import {
  lastcardFits,
  lastcardMayJumpIn,
  type LastcardCard,
  type LastcardPublicState,
} from '../../../shared/types/lastcard.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import type { LastcardProps } from '../LastcardView.js';
import { LastCardAlarm, TurnButtons, UpNext, choiceFor, type Choice } from './Dock.js';
import { seatMark, type SeatMark } from './marks.js';
import { SIGN_MS } from './motion.js';
import { MyHand } from './MyHand.js';
import { PhoneCount, PhonePlaces } from './PhoneResults.js';
import { PhoneSeats } from './PhoneSeats.js';
import { Pile } from './Pile.js';
import { T, wantedText } from './text.js';
import { useFreshEvents } from './useStage.js';

/** Whether the hand needs the space more than the pile does. */
const isCrowded = (cards: number, players: number) =>
  window.innerHeight < 600 ? cards > 8 || players > 6 : cards > 14;

export const PhoneTable: React.FC<LastcardProps> = (props) => {
  const { phase } = props.pub;
  if (phase === 'deal_end') return <CountScreen {...props} />;
  if (phase === 'game_over') return <EndScreen {...props} />;
  return <PlayScreen {...props} />;
};

/** Why the player is asked, and what a tap will do. */
function turnPrompt(pub: LastcardPublicState, card: LastcardCard | null, fits: boolean, canPlay: boolean, handSize: number): LocalizedText {
  const choice = card !== null && fits ? choiceFor(card, pub, handSize) : null;
  if (choice === 'color') return T.chooseColor;
  if (choice === 'swap') return T.chooseSwap;
  if (pub.deciding) return T.drawnFits;
  if (pub.debt) {
    const { sign, amount } = pub.debt;
    return canPlay ? T.answerDebt(sign === 'plus2' ? '+2' : '+4', amount) : T.takeDebt(amount);
  }
  if (!canPlay) return pub.closed ? T.mustPass : T.nothingFits;
  if (card === null) return T.pickCard;
  return fits ? T.tapAgain : T.notThisOne(wantedText(pub));
}

const PlayScreen: React.FC<LastcardProps> = ({ room, pub, priv, onAction }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const fresh = useFreshEvents(pub.events);
  const me = priv?.playerId;
  const hand = priv?.hand ?? [];
  const drawn = priv?.drawn ?? null;
  const playing = pub.phase === 'play';
  const myTurn = playing && me !== undefined && pub.currentPlayerId === me;

  const [tapped, setTapped] = useState<LastcardCard | null>(null);
  const [calls, setCalls] = useState(false);
  /** A move for this turn is on its way. */
  const [sentTurn, setSentTurn] = useState<number | null>(null);
  const handSize = hand.length;
  useEffect(() => {
    if (handSize !== 2) setCalls(false);
  }, [handSize]);
  const exposed = pub.exposedId !== null;
  const silent = me !== undefined && pub.exposedId === me;
  useEffect(() => {
    if (exposed) soundEngine.haptic(60);
  }, [exposed]);

  const mayPlay = (card: LastcardCard): boolean => {
    if (!playing) return false;
    if (!myTurn) return pub.options.jumpIn && !pub.deciding && lastcardMayJumpIn(card, pub.top);
    return drawn === null ? lastcardFits(card, pub) : card === drawn;
  };
  const playable = new Set(hand.filter(mayPlay));
  const jump = !myTurn && playable.size > 0;
  const raised = drawn ?? (jump ? [...playable][0] : tapped !== null && hand.includes(tapped) ? tapped : null);
  const card = raised !== null && playable.has(raised) ? raised : null;

  const idle = me !== undefined && pub.idleIds.includes(me);
  const comeBack = () => void onAction({ type: 'back' });

  const send = async (action: object) => {
    if (sentTurn === pub.turn) return;
    setSentTurn(pub.turn);
    const reply = await onAction({ ...action, turn: pub.turn });
    if (!reply.ok) setSentTurn(null);
  };
  const play = (choice: Choice) => {
    if (card === null) return;
    // Going out needs no colour, but every wild card names one
    void send({ type: 'play', card, color: choice.color ?? pub.color, swapWith: choice.swapWith, call: calls });
    setTapped(null);
  };
  const tap = (next: LastcardCard) => {
    soundEngine.haptic();
    if (idle) comeBack();
    if (drawn !== null || jump) return;
    if (next !== raised) return setTapped(next);
    if (card === null) setTapped(null);
    else if (choiceFor(card, pub, handSize)) setTapped(null);
    else play({});
  };

  return (
    <PhonePlay
      prompt={pick(playPrompt())}
      myTurn={myTurn || jump || silent}
      deadline={pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={
        playing &&
        me && (
          <>
            <LastCardAlarm
              pub={pub}
              me={me}
              seats={seats}
              armed={handSize === 2 ? calls : null}
              onArm={setCalls}
              onCall={() => void onAction({ type: 'call', turn: pub.turn })}
              onCatch={() => void onAction({ type: 'catch', turn: pub.turn })}
            />
            {silent && myTurn ? null : myTurn || jump ? (
              <TurnButtons
                pub={pub}
                me={me}
                seats={seats}
                handSize={handSize}
                card={card}
                myTurn={myTurn}
                canPlay={playable.size > 0}
                calls={calls}
                onPlay={play}
                onDraw={() => void send({ type: 'draw' })}
                onKeep={() => void send({ type: 'keep' })}
              />
            ) : idle ? (
              <button type="button" onClick={comeBack} className="btn-gold min-h-13 w-full text-base">
                {pick(T.backButton)}
              </button>
            ) : (
              <UpNext pub={pub} me={me} seats={seats} />
            )}
          </>
        )
      }
    >
      <PhoneSeats pub={pub} me={me} seats={seats} fresh={fresh} />
      <Pile pub={pub} seats={seats} small={isCrowded(handSize, pub.seatOrder.length)} />
      {me && (
        <div className="relative">
          <MyMark mark={seatMark(fresh, me)} />
          <MyHand hand={hand} raised={raised} playable={myTurn || jump ? playable : null} onTap={tap} />
        </div>
      )}
    </PhonePlay>
  );

  function playPrompt(): LocalizedText {
    const name = seats.nameOf(pub.currentPlayerId);
    if (!playing) return pub.currentPlayerId === me ? T.youStart : me ? T.lookAtCards(name) : T.starts(name);
    if (silent) return T.sayItNow;
    if (myTurn) return turnPrompt(pub, raised, card !== null, playable.size > 0, handSize);
    if (jump) return T.jumpNow;
    return idle ? T.back : T.waitFor(name);
  }
};

/** What has just been done to this player, over their own cards. */
const MyMark: React.FC<{ mark: SeatMark | null }> = ({ mark }) => {
  const { pick } = useI18n();
  if (!mark?.bad) return null;
  return (
    <p key={mark.id} className="pointer-events-none absolute inset-x-0 top-5 z-10 flex justify-center">
      <span
        className="title-display rounded-2xl border-2 border-rose-300 bg-rose-900/95 px-6 py-2 text-3xl text-white shadow-2xl"
        style={{ animation: `lc-mark ${SIGN_MS}ms ease-out backwards` }}
      >
        {pick(mark.text)}
      </span>
    </p>
  );
};

const CountScreen: React.FC<LastcardProps> = ({ room, pub, priv, count, onAction }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const me = priv?.playerId;
  const ready = me !== undefined && pub.readyIds.includes(me);
  return (
    <PhonePlay
      prompt={pick(ready ? T.waitReady(stillReading(room.seats, pub)) : outcome(pub, me, seats))}
      paused={room.status === 'paused'}
      controls={
        me &&
        !ready && (
          <button
            type="button"
            disabled={!count.done}
            onClick={() => void onAction({ type: 'ready', deal: pub.deal })}
            className="btn-gold min-h-13 w-full text-base"
          >
            {pick(pub.deal < pub.options.deals ? T.nextDeal : T.toResult)}
          </button>
        )
      }
    >
      <PhoneCount pub={pub} me={me} seats={seats} count={count} />
    </PhonePlay>
  );
};

const stillReading = (roomSeats: LastcardProps['room']['seats'], pub: LastcardPublicState) =>
  roomSeats.filter((s) => !s.isBot && !s.botTakeover && s.connected && !pub.readyIds.includes(s.id)).length;

function outcome({ result }: LastcardPublicState, me: string | undefined, seats: Seats): LocalizedText {
  if (!result?.winnerId) return T.stuck;
  return result.winnerId === me ? T.youWentOut : T.wentOut(seats.nameOf(result.winnerId));
}

const EndScreen: React.FC<LastcardProps> = ({ room, pub, priv, isHost, onEmit }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const me = priv?.playerId;
  const mine = pub.rankings?.find((r) => r.playerId === me);
  const winner = pub.rankings?.[0]?.playerId;
  return (
    <PhonePlay
      prompt={pick(!mine ? T.winner(seats.nameOf(winner)) : mine.place === 1 ? T.youWin : T.yourPlace(mine.place))}
      paused={room.status === 'paused'}
      controls={<MatchEndActions isHost={isHost} onEmit={onEmit} />}
    >
      <PhonePlaces pub={pub} me={me} seats={seats} />
    </PhonePlay>
  );
};
