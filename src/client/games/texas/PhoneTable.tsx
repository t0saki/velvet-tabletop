import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { TexasPlayerPublic, TexasPrivateState, TexasPublicState } from '../../../shared/types/texas.js';
import { PrivacyPeekCard } from '../../components/PrivacyPeekCard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ConfirmButton } from '../../ui/ConfirmButton.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { Sheet } from '../../ui/Sheet.js';
import type { TexasProps } from '../TexasView.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { PlanControls, RebuyControls, Settle, ShowdownControls, TurnControls } from './BetControls.js';
import { Board, Card, DealerButton, markIn } from './Cards.js';
import { HandRanks } from './HandRanks.js';
import { T, chips, seatNote, signed, who } from './text.js';

type NameOf = (id: string | null) => string;

const callFor = (pub: TexasPublicState, p: TexasPlayerPublic | undefined) =>
  p ? Math.min(p.chips, Math.max(0, pub.currentBet - p.bet)) : 0;

function promptFor(
  pub: TexasPublicState,
  priv: TexasPrivateState | null,
  me: TexasPlayerPublic | undefined,
  nameOf: NameOf,
): LocalizedText {
  switch (pub.phase) {
    case 'game_over': {
      const mine = pub.rankings?.find((r) => r.playerId === me?.playerId);
      return mine ? T.yourPlace(mine) : T.standings;
    }
    case 'rebuy':
      return priv && pub.waitingForIds.includes(priv.playerId)
        ? T.rebuyAsk
        : T.waitRebuy(pub.waitingForIds.map(nameOf));
    case 'showdown':
      return T.won(pub.results ?? [], nameOf);
  }
  if (pub.handsUp) return pub.street === 'river' ? T.handsUp : T.runout;
  if (priv?.turn) return T.yourTurn(priv.turn.toCall, priv.turn.toCall >= (me?.chips ?? 0));
  const active = nameOf(pub.activePlayerId);
  if (!me) return T.turnOf(active, callFor(pub, pub.players.find((p) => p.playerId === pub.activePlayerId)));
  if (me.folded) return T.folded(active);
  if (me.allIn) return T.youAllIn(active);
  if (me.dealtIn) return T.waitFor(active);
  return me.chips > 0 ? T.nextHand(active) : T.youAreOut(active);
}

export const PhoneTable: React.FC<TexasProps> = (props) => {
  const { room, pub, priv, isHost, onAction, onEmit } = props;
  const { pick } = useI18n();
  const [showRanks, setShowRanks] = useState(false);
  const { seatOf, nameOf } = useSeats(room);
  const me = pub.players.find((p) => p.playerId === priv?.playerId);
  const over = pub.phase === 'game_over';

  // A new hand, or hands turned face up: whatever people scrolled to is not what matters now.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pub.handNumber, pub.handsUp, over]);

  /** The buttons in the dock, with a key that changes whenever they mean something else. */
  const controls = (): [key: string, buttons: React.ReactNode] | null => {
    if (over) return ['end', <MatchEndActions isHost={isHost} onEmit={onEmit} />];
    if (!priv || !me) return null;
    if (priv.turn) {
      return [
        `turn/${pub.handNumber}/${pub.street}/${pub.currentBet}/${me.bet}`,
        <TurnControls pub={pub} turn={priv.turn} stack={me.chips} onAction={onAction} />,
      ];
    }
    if (me.away) {
      return [
        'back',
        <button type="button" onClick={() => void onAction({ type: 'back' })} className="btn-gold min-h-13 w-full text-base">
          {pick(T.back)}
        </button>,
      ];
    }
    if (pub.waitingForIds.includes(me.playerId) && me.canRebuy) {
      return ['rebuy', <RebuyControls pub={pub} onAction={onAction} />];
    }
    if (pub.phase === 'showdown') return ['showdown', <ShowdownControls pub={pub} priv={priv} onAction={onAction} />];
    if (me.canRebuy) {
      return [
        'rebuy-later',
        <button type="button" onClick={() => void onAction({ type: 'rebuy' })} className="btn-ghost min-h-13 w-full px-3 text-base">
          {pick(T.rebuyLater(pub.startingChips))}
        </button>,
      ];
    }
    return priv.canPlan ? ['plan', <PlanControls pub={pub} plan={priv.plan} onAction={onAction} />] : null;
  };
  const myCards = priv && me?.dealtIn && !me.cards && <MyCards pub={pub} priv={priv} me={me} />;
  const [dockKey, buttons] = controls() ?? [];

  return (
    <PhonePlay
      prompt={
        <>
          {pick(promptFor(pub, priv, me, nameOf))}
          {me?.away && !over && <span className="block text-xs font-normal text-slate-400">{pick(T.away)}</span>}
        </>
      }
      myTurn={Boolean(priv?.turn)}
      deadline={pub.handsUp && pub.phase !== 'showdown' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
      controls={buttons && <Settle key={dockKey}>{buttons}</Settle>}
    >
      {over ? (
        <Standings pub={pub} seatOf={seatOf} myId={me?.playerId} />
      ) : (
        <>
          <TablePanel pub={pub} nameOf={nameOf} onShowRanks={() => setShowRanks(true)} />
          {!pub.handsUp && myCards}
          <SeatList pub={pub} seatOf={seatOf} myId={me?.playerId} />
          {/* Once hands are face up, those are what a player who folded wants to see. */}
          {pub.handsUp && myCards}
          {isHost && priv && <LastHandSwitch pub={pub} onAction={onAction} />}
        </>
      )}
      <Sheet open={showRanks} onClose={() => setShowRanks(false)} title={pick(T.cards)}>
        <HandRanks />
      </Sheet>
    </PhonePlay>
  );
};

const TablePanel: React.FC<{ pub: TexasPublicState; nameOf: NameOf; onShowRanks: () => void }> = ({
  pub,
  nameOf,
  onShowRanks,
}) => {
  const { pick } = useI18n();
  const { results } = pub;
  const next = T.nextBlinds(pub);
  return (
    <section className="velvet-panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-bold text-gold-soft">{pick(T.hand(pub))}</div>
          <div className="text-xs text-slate-300">
            {pick(T.blinds(pub))}
            {next && <span className="text-slate-400"> · {pick(next)}</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={onShowRanks}
          className="btn-ghost inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-xs"
        >
          <BookOpen className="h-4 w-4 text-gold" />
          {pick(T.cards)}
        </button>
      </div>
      <Board
        cards={pub.communityCards}
        best={results?.[0]?.bestFive}
        className="mx-auto grid max-w-sm grid-cols-5 gap-2"
        cardClass="w-full text-lg"
      />
      {!results && (
        <p className="mt-2.5 text-center">
          <span className="text-sm text-slate-300">{pick(T.pot)} </span>
          <span className="title-display text-2xl text-ivory">{chips(pub.pot)}</span>
        </p>
      )}
      {results?.length === 1 && (
        <p className="mt-2.5 text-center text-base font-bold text-gold-soft">
          {pick(results[0].handName ?? T.allFolded)}
        </p>
      )}
      {!results && pub.pots.length > 1 && (
        <p className="mt-1 flex flex-wrap justify-center gap-x-4 text-sm text-slate-300">
          {pub.pots.map((pot, i) => (
            <span key={i}>
              {pick(T.potName(i))} <b className="text-ivory">{chips(pot.amount)}</b>
            </span>
          ))}
        </p>
      )}
      {results && results.length > 1 && (
        <ul className="mt-2 space-y-1 text-sm">
          {results.map((pot, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className="shrink-0 text-slate-300">
                {pick(T.potName(i))} <b className="text-ivory">{chips(pot.amount)}</b>
              </span>
              {/* The winning hands are named in the rows right below. */}
              <span className="min-w-0 text-right text-gold-soft">{pick(who(pot.winnerIds.map(nameOf)))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const MyCards: React.FC<{ pub: TexasPublicState; priv: TexasPrivateState; me: TexasPlayerPublic }> = ({
  pub,
  priv,
  me,
}) => {
  const { pick } = useI18n();
  return (
    <PrivacyPeekCard key={pub.handNumber} title={pick(T.myCards)} subtitle={pick(T.myChips(me.chips, me.bet))}>
      <div className="flex items-center justify-center gap-4">
        <span className="flex gap-2">
          {priv.holeCards.map((card) => (
            <Card key={`${card.rank}${card.suit}`} card={card} className="w-15 text-lg" />
          ))}
        </span>
        <span className="min-w-0 max-w-40 text-base leading-snug font-bold text-ivory">
          {priv.handName && pick(priv.handName)}
        </span>
      </div>
    </PrivacyPeekCard>
  );
};

const SeatList: React.FC<{
  pub: TexasPublicState;
  seatOf: SeatOf;
  myId: string | undefined;
}> = ({ pub, seatOf, myId }) => {
  const { pick } = useI18n();
  const winners = new Set(pub.results?.flatMap((r) => r.winnerIds));
  // What everybody wants to see comes first: the winners, then the other face-up hands.
  const interest = (p: TexasPlayerPublic) => (winners.has(p.playerId) ? 2 : 0) + (p.cards ? 1 : 0);
  const players = [...pub.players].sort((a, b) => interest(b) - interest(a));
  return (
    <ul className="space-y-1.5">
      {players.map((p) => {
        const active = p.playerId === pub.activePlayerId;
        const won = winners.has(p.playerId);
        const note = seatNote(p, pub);
        return (
          <li
            key={p.playerId}
            className={`flex min-h-13 items-center gap-2.5 rounded-2xl border px-2.5 py-1.5 ${
              won || active ? 'border-gold bg-gold/10' : 'border-white/10 bg-panel/80'
            } ${p.folded || !p.dealtIn ? 'opacity-55' : ''}`}
          >
            <Face seat={seatOf(p.playerId)} className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold text-ivory">{seatOf(p.playerId)?.name}</span>
                {p.playerId === myId && <span className="shrink-0 text-xs text-gold-soft">{pick(T.you)}</span>}
                {p.playerId === pub.dealerId && <DealerButton className="h-5 w-5 text-3xs" />}
                {p.away && <span className="shrink-0 text-xs text-slate-400">{pick(T.isAway)}</span>}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2.5 text-sm">
                <span className="font-bold text-gold-soft tabular-nums">{chips(p.chips)}</span>
                {Boolean(p.handNet) && (
                  <span className={`font-bold tabular-nums ${p.handNet! > 0 ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {signed(p.handNet!)}
                  </span>
                )}
                {note && (
                  <span className={p.acted || p.folded || p.allIn || p.cards ? 'text-slate-200' : 'text-slate-400'}>
                    {pick(note)}
                  </span>
                )}
              </div>
            </div>
            {p.cards && (
              <span className="flex shrink-0 gap-1">
                {p.cards.map((card) => (
                  <Card
                    key={`${card.rank}${card.suit}`}
                    card={card}
                    mark={won ? markIn(p.bestFive, card) : undefined}
                    delayMs={0}
                    className="w-9"
                  />
                ))}
              </span>
            )}
            {p.winChance !== undefined && (
              <span className="w-12 shrink-0 text-right text-base font-bold text-gold-soft">{p.winChance}%</span>
            )}
          </li>
        );
      })}
    </ul>
  );
};

const LastHandSwitch: React.FC<{ pub: TexasPublicState; onAction: TexasProps['onAction'] }> = ({ pub, onAction }) => {
  const { pick } = useI18n();
  if (pub.finalHand === pub.handNumber && !pub.lastHandCalled) return null;
  const look = 'btn-ghost min-h-12 w-full px-4 text-sm';
  const send = (on: boolean) => void onAction({ type: 'last_hand', on });
  // The hand is over by then, so this ends the session at once.
  if (pub.phase === 'rebuy') {
    return (
      <ConfirmButton onConfirm={() => send(true)} prompt={pick(T.sureSettle)} className={look}>
        {pick(T.settleNow)}
      </ConfirmButton>
    );
  }
  return (
    <button type="button" onClick={() => send(!pub.lastHandCalled)} className={look}>
      {pick(pub.lastHandCalled ? T.settleUndo : T.settleAfter)}
    </button>
  );
};

const Standings: React.FC<{
  pub: TexasPublicState;
  seatOf: SeatOf;
  myId: string | undefined;
}> = ({ pub, seatOf, myId }) => {
  const { pick } = useI18n();
  const rankings = pub.rankings ?? [];
  const first = rankings.filter((r) => r.place === 1).map((r) => seatOf(r.playerId)?.name ?? '');
  return (
    <section>
      <h2 className="title-display px-2 pt-3 pb-4 text-center text-2xl text-gold-soft">
        {pick(first.length === 1 ? T.champion(first[0]) : T.champions(first))}
      </h2>
      <ol className="space-y-2">
        {rankings.map((r) => (
          <li
            key={r.playerId}
            className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${
              r.playerId === myId ? 'border-gold bg-gold/10' : 'border-white/10 bg-panel/85'
            }`}
          >
            <span className="title-display w-6 shrink-0 text-center text-xl text-gold-soft">{r.place}</span>
            <Face seat={seatOf(r.playerId)} className="h-10 w-10" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-ivory">{seatOf(r.playerId)?.name}</div>
              <div className="text-xs text-slate-400">{pick(T.story(r))}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-base font-bold text-ivory tabular-nums">{signed(r.net)}</div>
              <Points value={r.points} className="text-xs" />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
