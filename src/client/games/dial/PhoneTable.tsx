import React, { useEffect, useState } from 'react';
import type { DialEnds, DialPublicState } from '../../../shared/types/dial.js';
import type { PlayerSeat, RoomPublicState } from '../../../shared/types.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { TapGuard } from '../../ui/TapGuard.js';
import { Dial } from './Dial.js';
import { DialSetter } from './DialSetter.js';
import { HintForm, ScaleChoice } from './HinterControls.js';
import { Ends, Hint, PlayerList, gainOf, liveNeedles, revealedNeedles, type DialViewProps } from './parts.js';
import { PhoneEnd } from './PhoneEnd.js';
import { T, myResultText, resultText } from './text.js';
import type { RevealStage } from './useReveal.js';

/** The result appears where people have just been tapping; let it sink in before it can be sent away. */
const NEXT_AFTER_MS = 1_500;
const HUB = 30;
const FACE_SIZE = 16;

export const PhoneTable: React.FC<DialViewProps & { stage: RevealStage }> = ({
  room,
  pub,
  priv,
  isHost,
  onAction,
  onEmit,
  stage,
}) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const [seenTargetOf, setSeenTargetOf] = useState(0);

  const { phase, round, hinterId, picked } = pub;
  const myId = priv?.playerId;
  const isHinter = myId === hinterId;
  const isGuesser = myId !== undefined && !isHinter;
  const isLocked = myId !== undefined && pub.lockedIds.includes(myId);
  const isShared = pub.mode === 'together';
  const scale = picked === null ? undefined : pub.offered[picked];
  const hinter = nameOf(hinterId);
  const locks = [pub.lockedIds.length, pub.seatOrder.length - 1] as const;

  const act = (action: Record<string, unknown>) => {
    soundEngine.playSfx('buttonTap');
    soundEngine.haptic();
    void onAction({ ...action, round });
  };

  const prompt = () => {
    switch (phase) {
      case 'hint':
        if (isHinter && picked === null) return T.pickScale;
        if (isHinter) return seenTargetOf === round ? T.hintPrompt : T.lookFirst;
        return (picked === null ? T.waitPick : T.waitHint)(hinter);
      case 'guess':
        if (isHinter) return T.hinterWaits(...locks);
        if (!isGuesser) return T.locked(...locks);
        if (isLocked) return T.waitLocks(...locks);
        return priv?.needle === undefined ? T.turnIt : T.thenLock;
      case 'reveal':
        return stage.lid === 1 ? T.pointing : T.opening;
      case 'result':
        if (!pub.nextHinterId) return T.lastRound;
        return pub.nextHinterId === myId ? T.youNext : T.nextHinter(nameOf(pub.nextHinterId));
      case 'game_over': {
        const mine = pub.rankings?.find((ranking) => ranking.playerId === myId);
        if (!mine) return T.lastRound;
        return mine.place === 1 && mine.score > 0 ? T.youWin : T.yourPlace(mine.place);
      }
    }
  };

  const controls = () => {
    if (phase === 'game_over') return <MatchEndActions isHost={isHost} onEmit={onEmit} />;
    if (myId === undefined) return undefined;
    if (phase === 'result') return <NextButton room={room} pub={pub} myId={myId} onReady={() => act({ type: 'ready' })} />;
    if (phase === 'hint' && isHinter) {
      if (!scale) return <ScaleChoice offered={pub.offered} onPick={(i) => act({ type: 'pick', scale: i })} />;
      return (
        <HintForm
          key={round}
          scale={scale}
          deadline={pub.phaseDeadline}
          paused={isPaused}
          onHint={(text) => act({ type: 'hint', text })}
          onAloud={() => act({ type: 'aloud' })}
          onSwap={() => act({ type: 'pick', scale: 1 - picked! })}
        />
      );
    }
    if (phase === 'guess' && isGuesser) {
      return (
        <DialSetter
          key={round}
          scale={scale!}
          initial={priv?.needle}
          locked={isLocked}
          shared={isShared ? { needles: pub.liveNeedles, seatOf, myId } : undefined}
          onMove={(value) => void onAction({ type: 'needle', round, value })}
          onLock={(value) => act({ type: 'lock', value })}
          onUnlock={() => act({ type: 'unlock' })}
        />
      );
    }
    return undefined;
  };

  const shown = phase === 'reveal' || phase === 'result' ? pub.history.at(-1)! : undefined;
  const isPaused = room.status === 'paused';
  const isMyMove = (phase === 'hint' && isHinter) || (phase === 'guess' && isGuesser && !isLocked);

  const dock = controls();

  return (
    <PhonePlay
      prompt={pick(prompt())}
      myTurn={isMyMove}
      deadline={phase === 'reveal' ? undefined : pub.phaseDeadline}
      paused={isPaused}
      controls={dock && <TapGuard screen={[round, phase, picked, isLocked].join()}>{dock}</TapGuard>}
    >
      {phase === 'game_over' ? (
        <PhoneEnd room={room} pub={pub} myId={myId} />
      ) : (
        <>
          {!(phase === 'hint' && isHinter && scale) && <RoundPanel pub={pub} hinterSeat={seatOf(hinterId)} isMe={isHinter} />}
          {shown && (
            <section className="velvet-panel px-3 pt-3 pb-3.5">
              <div className="flex min-h-13 flex-col items-center justify-center text-center leading-tight text-balance">
                {phase === 'result' && (
                  <>
                    <p className="title-display animate-card-deal text-lg leading-tight text-ivory">{pick(resultText(shown, nameOf))}</p>
                    {myId && !isShared && !shown.skipped && (
                      <p className="animate-card-deal mt-0.5 text-sm font-bold text-gold-soft">
                        {pick(myResultText(gainOf(shown, myId), isHinter))}
                      </p>
                    )}
                  </>
                )}
              </div>
              <Dial hub={HUB} mark={shown.mark} lid={stage.lid} needles={revealedNeedles(shown, stage, seatOf, myId)} faceSize={FACE_SIZE} />
              <Ends scale={shown.scale} className="pt-1 text-base font-bold" />
            </section>
          )}
          {isHinter && scale && priv?.mark !== undefined && (
            <>
              <section className="velvet-panel px-3 py-3">
                <Ends scale={scale} className="text-base font-bold" />
              </section>
              <PrivacyPeekCard title={pick(T.target)} subtitle={pick(phase === 'guess' ? T.watchThem : T.onlyYou)}>
                <OnSight run={() => setSeenTargetOf(round)} />
                <Dial
                  hub={HUB}
                  mark={priv.mark}
                  needles={priv.watched?.map(({ playerId, value }) => ({ id: playerId, value, seat: seatOf(playerId) }))}
                  faceSize={priv.watched && FACE_SIZE}
                  glides
                />
              </PrivacyPeekCard>
            </>
          )}
          {phase === 'hint' && !isHinter && <Offered offered={pub.offered} picked={picked} />}
          {phase === 'guess' && isShared && !isGuesser && !isHinter && scale && <LiveDial pub={pub} scale={scale} seatOf={seatOf} />}
          {phase === 'guess' && isShared && isGuesser && (
            <p className="px-2 text-center text-xs text-balance text-slate-300">{pick(T.tableNeedle)}</p>
          )}
          <section className="velvet-panel px-4 py-2">
            {isShared && <TeamScore pub={pub} />}
            <PlayerList pub={pub} seatOf={seatOf} myId={myId} />
          </section>
        </>
      )}
    </PhonePlay>
  );
};

/** The card only holds its contents while it is open, so this notices that somebody looks. */
const OnSight: React.FC<{ run: () => void }> = ({ run }) => {
  useEffect(run, []);
  return null;
};

/** Which round it is, whose hint it is, and the hint as soon as there is one. Whoever is writing it needs the space. */
const RoundPanel: React.FC<{ pub: DialPublicState; hinterSeat: PlayerSeat | undefined; isMe: boolean }> = ({ pub, hinterSeat, isMe }) => {
  const { pick } = useI18n();
  const name = hinterSeat?.name ?? '';
  return (
    <section className="velvet-panel flex items-center gap-3 px-3.5 py-2.5">
      <Face seat={hinterSeat} className="h-10 w-10" />
      <div className="@container min-w-0 flex-1">
        <p className="flex justify-between gap-2 text-xs text-slate-300">
          <span className="truncate">{pick(pub.hint ? T.hintBy(name) : isMe ? T.youHint : T.hinter(name))}</span>
          <span className="shrink-0">{pick(T.round(pub.round, pub.rounds))}</span>
        </p>
        {pub.hint ? (
          <Hint hint={pub.hint} max="1.9rem" />
        ) : (
          pub.phase === 'hint' && <p className="mt-0.5 text-sm leading-snug text-ivory">{pick(isMe ? T.howToHint : T.explain)}</p>
        )}
      </div>
    </section>
  );
};

/** For guests who only watch, in a room without a TV. */
const LiveDial: React.FC<{ pub: DialPublicState; scale: DialEnds; seatOf: SeatOf }> = ({ pub, scale, seatOf }) => (
  <section className="velvet-panel px-3 py-3">
    <Dial hub={HUB} lid={1} needles={liveNeedles(pub.liveNeedles, seatOf)} faceSize={FACE_SIZE} glides />
    <Ends scale={scale} className="pt-1 text-base font-bold" />
  </section>
);

const Offered: React.FC<{ offered: DialEnds[]; picked: number | null }> = ({ offered, picked }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel space-y-2 px-3 py-3">
      <h3 className="text-xs font-bold text-gold">{pick(T.offered)}</h3>
      {offered.map((scale, i) => (
        <div
          key={i}
          className={`rounded-xl border px-3 py-3 transition-opacity ${
            picked === i ? 'border-gold-bright bg-gold/15' : `border-white/10 bg-white/5 ${picked === null ? '' : 'opacity-40'}`
          }`}
        >
          <Ends scale={scale} className="text-base font-bold" />
        </div>
      ))}
    </section>
  );
};

const TeamScore: React.FC<{ pub: DialPublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <p className="flex items-baseline justify-between border-b border-white/10 pt-1 pb-1.5 text-sm font-bold text-gold">
      {pick(T.teamScore)}
      <span className="title-display text-2xl text-gold-soft">{pub.teamScore}</span>
    </p>
  );
};

const NextButton: React.FC<{ room: RoomPublicState; pub: DialPublicState; myId: string; onReady: () => void }> = ({
  room,
  pub,
  myId,
  onReady,
}) => {
  const { pick } = useI18n();
  const [isSettled, setIsSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSettled(true), NEXT_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const people = room.seats.filter((seat) => !seat.isBot && !seat.botTakeover && seat.connected);
  const readyCount = people.filter((seat) => pub.readyIds.includes(seat.id)).length;
  const isReady = pub.readyIds.includes(myId);
  return (
    <button type="button" disabled={!isSettled || isReady} onClick={onReady} className="btn-gold min-h-13 w-full text-base">
      {pick(isReady ? T.waitReady(readyCount, people.length) : pub.nextHinterId ? T.next : T.toTheEnd)}
    </button>
  );
};
