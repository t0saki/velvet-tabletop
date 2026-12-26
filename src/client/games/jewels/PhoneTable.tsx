import React, { useEffect } from 'react';
import type { JewelsPublicState } from '../../../shared/types/jewels.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import type { JewelsProps } from '../JewelsView.js';
import { GuestList, MoveLine, MoveList, PlayerList, ScoreStrip } from './People.js';
import { MomentPrompt, TurnControls, TurnPrompt, useMoves } from './PhoneControls.js';
import { MyReserved, PhoneShop } from './PhoneShop.js';
import { T, hasTie, winnersOf } from './text.js';
import { usePlan } from './usePlan.js';

const NONE: readonly number[] = [];

export const PhoneTable: React.FC<JewelsProps> = ({ room, pub, priv, isHost, onAction, onEmit }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const me = pub.players.find((p) => p.playerId === priv?.playerId);
  const reserved = priv?.reserved ?? NONE;
  const planning = usePlan(pub, me, reserved);
  const { act, ready } = useMoves(pub, onAction);

  const playing = pub.phase !== 'closing' && pub.phase !== 'game_over';
  const deciding = pub.phase === 'turn' || pub.phase === 'guest';
  const myTurn = deciding && me !== undefined && pub.currentPlayerId === me.playerId;
  const { clear } = planning;
  const last = pub.moves.at(-1);
  const myMove = last && last.playerId === me?.playerId ? last.turn : undefined;
  useEffect(() => {
    if (myMove !== undefined) clear();
  }, [myMove, clear]);

  const goalLost = priv?.goal?.takenBy ?? null;
  useEffect(() => {
    if (goalLost) soundEngine.haptic(80);
  }, [goalLost]);

  const over = pub.phase === 'game_over';
  useEffect(() => {
    // Whoever was reading about the others needs the shop now, or the results.
    if (myTurn || over) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [myTurn, over]);

  const paused = room.status === 'paused';
  useWakeUp(!paused && me !== undefined && pub.idleIds.includes(me.playerId), onAction);
  if (pub.phase === 'game_over') {
    const mine = pub.rankings?.find((r) => r.playerId === me?.playerId);
    const line = !mine ? T.winner(winnersOf(pub, nameOf)) : mine.place === 1 ? T.youWin : T.yourPlace(mine.place);
    return (
      <PhonePlay prompt={pick(line)} paused={paused} controls={<MatchEndActions isHost={isHost} onEmit={onEmit} />}>
        <Results pub={pub} meId={me?.playerId} seatOf={seatOf} />
        <PlayerList pub={pub} meId={me?.playerId} seatOf={seatOf} />
      </PhonePlay>
    );
  }

  const decision = me && priv && { pub, me, priv, myTurn, planning };
  const goalId = priv?.goal?.takenBy === null ? priv.goal.cardId : null;
  return (
    <PhonePlay
      prompt={
        !playing ? (
          pick(T.closing)
        ) : decision ? (
          <TurnPrompt {...decision} nameOf={nameOf} />
        ) : (
          <WatcherPrompt pub={pub} nameOf={nameOf} />
        )
      }
      myTurn={myTurn}
      deadline={deciding ? pub.phaseDeadline : undefined}
      paused={paused}
      controls={playing && decision && <TurnControls {...decision} act={act} ready={ready} />}
    >
      <div className="space-y-1.5">
        <ScoreStrip pub={pub} meId={me?.playerId} seatOf={seatOf} />
        <p className={`truncate text-xs ${pub.lastRound ? 'font-bold text-amber-200' : 'text-slate-300'}`}>
          {pub.lastRound ? (
            pick(T.lastRoundShort)
          ) : last ? (
            <MoveLine move={last} name={nameOf(last.playerId)} gem="h-4 w-4" />
          ) : (
            pick(T.roundShort(pub.round, pub.target))
          )}
        </p>
      </div>
      <PhoneShop pub={pub} me={me} goalId={goalId} planning={planning} />
      <MyReserved me={me} goalId={goalId} planning={planning} reserved={reserved} />
      <GuestList pub={pub} me={me} />
      <PlayerList pub={pub} meId={me?.playerId} seatOf={seatOf} />
      <MoveList pub={pub} nameOf={nameOf} />
    </PhonePlay>
  );
};

/** Somebody whose turns have become short is back as soon as they touch their phone anywhere. */
function useWakeUp(idle: boolean, onAction: JewelsProps['onAction']): void {
  useEffect(() => {
    if (!idle) return;
    const wake = () => void onAction({ type: 'back' });
    window.addEventListener('pointerdown', wake, { once: true });
    return () => window.removeEventListener('pointerdown', wake);
  }, [idle, onAction]);
}

const WatcherPrompt: React.FC<{ pub: JewelsPublicState; nameOf: (id: string | null) => string }> = ({ pub, nameOf }) => {
  const { pick } = useI18n();
  if (pub.phase === 'visit' || pub.phase === 'last_call') return <MomentPrompt pub={pub} meId={undefined} nameOf={nameOf} />;
  const name = nameOf(pub.currentPlayerId);
  return pick(pub.phase === 'guest' ? T.guestChoosing(name) : T.turnOf(name));
};

const Results: React.FC<{ pub: JewelsPublicState; meId: string | undefined; seatOf: SeatOf }> = ({ pub, meId, seatOf }) => {
  const { pick } = useI18n();
  const tie = hasTie(pub.rankings ?? []);
  return (
    <section className="velvet-panel px-3 py-4">
      <h2 className="title-display text-center text-xl text-gold-soft">{pick(T.results)}</h2>
      {tie && <p className="text-center text-xs text-slate-300">{pick(T.tieRule)}</p>}
      <ol className="mt-3 space-y-1.5">
        {pub.rankings?.map(({ playerId, place, score, cards, points }) => (
          <li
            key={playerId}
            className={`flex min-h-12 items-center gap-2.5 rounded-2xl border px-3 py-1.5 ${
              place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'
            }`}
          >
            <span className="title-display w-5 text-center text-lg text-gold-soft">{place}</span>
            <Face seat={seatOf(playerId)} className="h-9 w-9" />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className={`min-w-0 flex-1 truncate text-sm ${playerId === meId ? 'font-bold text-gold-soft' : ''}`}>
                  {seatOf(playerId)?.name}
                </span>
                <Points value={points} className="text-sm" />
              </span>
              <span className="text-xs text-slate-300">{[T.points(score), ...(tie ? [T.cards(cards)] : [])].map(pick).join(' · ')}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};
