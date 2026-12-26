import React, { useEffect, useState } from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import { liftsCheapest, liftsFines } from '../../../shared/types/lifts.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { remainingMs } from '../../lib/clock.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { useSeats } from '../../ui/useSeats.js';
import type { LiftsProps } from '../LiftsView.js';
import { GuestCard, Ticket } from './Guest.js';
import { HandToCome, LiftTiles, PlayedCards, PlayerStrip, cardRows } from './PhoneParts.js';
import { Standings, WorstRide } from './Results.js';
import { T, gapText, headlineOf, previewOf } from './text.js';

/** A card that was tapped but not confirmed is sent this long before the time is up. */
const LAST_MOMENT_MS = 1_200;

const Frame: React.FC<
  Pick<LiftsProps, 'room' | 'pub'> & {
    prompt: LocalizedText;
    detail?: LocalizedText;
    /** Something to watch rather than to do. */
    show?: boolean;
    myTurn?: boolean;
    controls?: React.ReactNode;
    children: React.ReactNode;
  }
> = ({ room, pub, prompt, detail, show, myTurn, controls, children }) => {
  const { pick } = useI18n();
  return (
    <PhonePlay
      prompt={
        <>
          <span className={show ? 'title-display block text-xl leading-tight text-ivory' : 'block leading-tight'}>{pick(prompt)}</span>
          {detail && <span className="mt-0.5 block text-xs leading-tight font-normal text-slate-300">{pick(detail)}</span>}
        </>
      }
      myTurn={myTurn}
      deadline={pub.phase === 'boarding' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={controls}
    >
      <div className="space-y-2.5 [@media(max-height:600px)]:-mt-1 [@media(max-height:600px)]:space-y-1.5">{children}</div>
    </PhonePlay>
  );
};

export const PhoneTable: React.FC<LiftsProps> = (props) => {
  const { phase, round } = props.pub;
  if (phase === 'deal_over' || phase === 'game_over') return <Results {...props} />;
  if (phase === 'choose' && props.priv) return <Choosing key={round} {...props} priv={props.priv} />;
  return <Watching {...props} />;
};

const Choosing: React.FC<LiftsProps & { priv: NonNullable<LiftsProps['priv']> }> = ({ room, pub, priv, onAction, boarding }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const { hand, choice } = priv;
  const [tapped, setTapped] = useState<number | null>(null);
  const selected = tapped ?? choice;
  const preview = selected === null ? null : previewOf(pub, hand, selected);
  const send = () => {
    if (selected !== null) void onAction({ type: 'choose', round: pub.round, card: selected });
  };

  // Looking at another card does not take back the one that was played
  const unsent = choice === null && selected !== null && room.status === 'playing';
  useEffect(() => {
    if (!unsent || !pub.phaseDeadline) return;
    const timer = setTimeout(send, Math.max(0, remainingMs(pub.phaseDeadline) - LAST_MOMENT_MS));
    return () => clearTimeout(timer);
  });

  const waiting = choice !== null && selected === choice;
  const others = pub.seatOrder.filter((id) => !pub.chosenIds.includes(id));
  return (
    <Frame
      room={room}
      pub={pub}
      prompt={preview?.outcome ?? T.pickCard}
      detail={waiting ? (others.length === 1 ? T.waitChoiceOf(nameOf(others[0])) : T.waitChoice(others.length)) : (preview?.detail ?? T.pickCardWhy)}
      myTurn={choice === null}
      controls={
        <button type="button" disabled={selected === null || waiting} onClick={send} className="btn-gold min-h-12 w-full text-lg">
          {pick(selected === null ? T.noCard : waiting ? T.chosen(selected) : choice === null ? T.play(selected) : T.change(selected))}
        </button>
      }
    >
      <LiftTiles pub={pub} boarding={boarding} preview={preview && { card: selected!, lift: preview.lift }} />
      <PlayerStrip pub={pub} boarding={boarding} seatOf={seatOf} me={priv.playerId} />
      <div {...cardRows(hand.length)}>
        {hand.map((card) => (
          <button
            key={card}
            type="button"
            aria-pressed={card === selected}
            aria-label={String(card)}
            onClick={() => {
              soundEngine.haptic();
              setTapped(card);
            }}
            className={`max-w-24 min-w-0 flex-1 transition-transform ${card === selected ? '-translate-y-1' : ''}`}
          >
            <GuestCard card={card} selected={card === selected} />
          </button>
        ))}
      </div>
    </Frame>
  );
};

/** The cards are face up. Only somebody whose card is too low has something to decide. */
const Watching: React.FC<LiftsProps> = ({ room, pub, priv, onAction, boarding }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const me = priv?.playerId;
  const { squeezing, stage } = boarding;
  const iPay = squeezing?.playerId === me && stage === 'shake';
  useEffect(() => {
    if (iPay) soundEngine.haptic(120);
  }, [iPay]);

  const mustPick = pub.phase === 'pick_lift' && pub.played[0].playerId === me;
  const cheapest = liftsCheapest(pub.lifts);
  const choosing = pub.phase === 'choose';
  return (
    <Frame
      room={room}
      pub={pub}
      prompt={choosing ? T.tableChooses(pub.chosenIds.length, pub.seatOrder.length) : headlineOf(pub, boarding, nameOf, me)}
      detail={mustPick ? T.youEmptyWhy : undefined}
      show={!mustPick && !choosing}
      myTurn={mustPick}
      controls={
        mustPick && (
          <div className="grid grid-cols-4 gap-2">
            {pub.lifts.map((guests, lift) => (
              <ConfirmButton
                key={lift}
                prompt={pick(T.pay(liftsFines(guests)))}
                onConfirm={() => void onAction({ type: 'empty', round: pub.round, lift })}
                className={`btn-ghost flex min-h-14 flex-col items-center justify-center gap-1 text-sm ${lift === cheapest ? 'border-gold!' : ''}`}
              >
                {pick(T.lift(lift))}
                <Ticket fines={liftsFines(guests)} />
              </ConfirmButton>
            ))}
          </div>
        )
      }
    >
      <LiftTiles pub={pub} boarding={boarding} preview={null} />
      {/* On a small phone two rows of cards and the choice leave no room for it */}
      <div className={mustPick && pub.played.length > 5 ? '[@media(max-height:600px)]:hidden' : ''}>
        <PlayerStrip pub={pub} boarding={boarding} seatOf={seatOf} me={me} />
      </div>
      {!choosing && <PlayedCards pub={pub} boarding={boarding} seatOf={seatOf} me={me} />}
      {!choosing && priv && priv.hand.length > 0 && <HandToCome hand={priv.hand} />}
    </Frame>
  );
};

const Results: React.FC<LiftsProps> = ({ room, pub, priv, isHost, onAction, onEmit, boarding }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const me = priv?.playerId;
  const over = pub.phase === 'game_over';
  const pending = me !== undefined && pub.pendingIds.includes(me);
  return (
    <Frame
      room={room}
      pub={pub}
      prompt={headlineOf(pub, boarding, nameOf, me)}
      detail={over || !me ? undefined : pending ? gapText(pub, me) : T.waitContinue(pub.pendingIds.length)}
      myTurn={pending}
      controls={
        over ? (
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        ) : (
          me && (
            <button
              type="button"
              disabled={!pending}
              onClick={() => void onAction({ type: 'continue', round: pub.round })}
              className="btn-gold min-h-12 w-full text-lg"
            >
              {pick(T.continue)}
            </button>
          )
        )
      }
    >
      <Standings pub={pub} seatOf={seatOf} me={me} />
      {pub.worstRide && <WorstRide ride={pub.worstRide} room={pub.liftRoom} nameOf={nameOf} />}
    </Frame>
  );
};
