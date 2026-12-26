import React from 'react';
import type { SilencePublicState } from '../../../shared/types/silence.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { PhonePlay } from '../../ui/PlayLayout.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import { HoldRing } from './HoldRing.js';
import { MyCards, StarVote } from './MyCards.js';
import { PhoneEnd } from './PhoneEnd.js';
import { Pile } from './Pile.js';
import {
  ActedIcon,
  CandleIcon,
  Candles,
  Light,
  Ring,
  StarIcon,
  TurnedCard,
  hasActed,
  holdersOf,
  laidAside,
  type SilenceProps,
} from './parts.js';
import { useDelight, useRestless } from './moods.js';
import { REWARD, T, afterLevelText, breathText, levelDoneText, pairText, slipText, verdictText } from './text.js';

/** What is left between the header and the dock, so that nothing here ever has to scroll. */
const TABLE_HEIGHT = 'calc(100dvh - 3.5rem - env(safe-area-inset-top) - var(--dock-h, 18rem) - 1.75rem)';

export const PhoneTable: React.FC<SilenceProps> = ({ room, pub, priv, isHost, onAction, onEmit }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const { nameOf } = seats;
  const isPaused = room.status === 'paused';
  const isRestless = useRestless(pub);
  const isDelighted = useDelight(pub);
  const me = priv?.playerId;
  const hand = priv?.hand ?? [];
  const holders = holdersOf(pub);
  const isAway = me !== undefined && pub.awayIds.includes(me);

  const isHolding = me !== undefined && pub.holdingIds.includes(me);
  const hasAgreed = me !== undefined && hasActed(pub, me);
  const isVoter = pub.phase === 'vote' && hand.length > 0;
  const mustAnswer = isVoter && !hasAgreed;
  const isMyMove = (pub.phase === 'focus' && me !== undefined && !isHolding) || (pub.phase === 'play' && hand.length > 0) || mustAnswer;

  const prompt = () => {
    if (isAway && (pub.phase === 'focus' || pub.phase === 'play')) return T.playedForYou;
    switch (pub.phase) {
      case 'focus':
        return !me ? T.tvFocus : isHolding ? T.keepHolding : T.lookThenHold;
      case 'breath':
        return breathText(pub, me, nameOf);
      case 'play':
        if (isRestless) return T.restless;
        if (isDelighted) return pairText(pub.pair!);
        if (!me) return T.tvPlay;
        if (hand.length === 0) return T.yourCardsAreOut;
        return holders.length === 1 ? T.onlyYou : T.tapWhenNext(hand[0]);
      case 'slip':
        return slipText(pub.slip!, me, nameOf);
      case 'vote':
        return mustAnswer ? T.starFor(nameOf(pub.vote!.proposerId)) : T.othersDecide;
      case 'star':
        return T.starFalls;
      case 'level_done':
        return afterLevelText(pub);
      case 'game_over':
        return verdictText(pub.result!, pub.levels);
    }
  };

  const controls = () => {
    if (pub.phase === 'game_over') return <MatchEndActions isHost={isHost} onEmit={onEmit} />;
    if (!me) return undefined;
    if (isVoter) return <StarVote stretch={pub.stretch} hand={hand} hasAgreed={hasAgreed} onAction={onAction} />;
    return <MyCards pub={pub} hand={hand} isAway={isAway} onAction={onAction} />;
  };

  return (
    <PhonePlay
      prompt={pick(prompt())}
      myTurn={isMyMove}
      deadline={pub.phase === 'focus' || pub.phase === 'vote' ? pub.phaseDeadline : undefined}
      paused={isPaused}
      controls={controls()}
    >
      {pub.phase === 'game_over' ? (
        <PhoneEnd pub={pub} seats={seats} />
      ) : (
        <div className="flex min-h-52 flex-col gap-2" style={{ height: TABLE_HEIGHT }}>
          <Light pub={pub} />
          <StatusBar
            pub={pub}
            canAsk={pub.phase === 'play' && !isPaused && hand.length > 0 && holders.length > 1}
            onAction={onAction}
          />
          <div className="min-h-0 flex-1">
            {pub.phase === 'focus' ? (
              <HoldRing pub={pub} me={me} isPaused={isPaused} onAction={onAction} />
            ) : (
              <Middle pub={pub} me={me} seats={seats} isRestless={isRestless} isDelighted={isDelighted} />
            )}
          </div>
          {laidAside(pub).length === 0 && <Players pub={pub} me={me} seats={seats} />}
        </div>
      )}
    </PhonePlay>
  );
};

const StatusBar: React.FC<{ pub: SilencePublicState; canAsk: boolean; onAction: SilenceProps['onAction'] }> = ({
  pub,
  canAsk,
  onAction,
}) => {
  const { pick } = useI18n();
  const isReady = canAsk && pub.stars > 0 && pub.mayAskForStar;
  return (
    <div className="flex h-11 shrink-0 items-center gap-2">
      <span className="min-w-0 flex-1 text-sm font-bold whitespace-nowrap text-gold">{pick(T.level(pub.level, pub.levels))}</span>
      <Candles pub={pub} label={pick(T.candles(pub.candles))} most={5} className="shrink-0 gap-0.5" candleClass="h-8 w-4" />
      <button
        type="button"
        disabled={!isReady}
        aria-label={`${pick(T.proposeStar)}, ${pick(T.stars(pub.stars))}`}
        onClick={() => void onAction({ type: 'ask_star', stretch: pub.stretch })}
        className={`ml-1 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-bold ${
          isReady ? 'border-gold/60 bg-gold/10 text-gold-soft' : 'border-white/10 text-slate-400'
        }`}
      >
        <StarIcon className="h-5 w-5" />
        {pick(T.star)} {pub.stars}
      </button>
    </div>
  );
};

const Middle: React.FC<{
  pub: SilencePublicState;
  me: string | undefined;
  seats: Seats;
  isRestless: boolean;
  isDelighted: boolean;
}> = ({ pub, me, seats, isRestless, isDelighted }) => {
  const { pick } = useI18n();
  switch (pub.phase) {
    case 'slip':
    case 'star':
      return <LaidAside pub={pub} me={me} seats={seats} />;
    case 'vote':
      return (
        <Ring mood="still">
          <StarIcon className="h-[36cqh] w-[36cqh] text-gold-bright" />
          <span className="title-display text-[14cqh] leading-tight text-gold-soft tabular-nums">
            {pub.vote!.agreedIds.length} / {holdersOf(pub).length}
          </span>
        </Ring>
      );
    case 'level_done':
      return (
        <Ring mood="bright">
          <span className="title-display text-[12.5cqh] leading-tight text-ivory">{pick(levelDoneText(pub))}</span>
          {pub.reward && (
            <span
              role="img"
              aria-label={pick(REWARD[pub.reward])}
              className="title-display mt-[2cqh] flex items-center gap-[2cqw] text-[14cqh] text-gold-soft"
            >
              +1
              {pub.reward === 'star' ? <StarIcon className="h-[20cqh] w-[20cqh]" /> : <CandleIcon className="h-[24cqh]" />}
            </span>
          )}
        </Ring>
      );
    default:
      return (
        <Ring
          mood={pub.phase === 'breath' ? 'breath' : isRestless ? 'restless' : 'calm'}
          deadline={pub.phaseDeadline}
          isGlowing={isDelighted}
        >
          <Pile pub={pub} seats={seats} />
        </Ring>
      );
  }
};

/** What fits on the narrowest phone, by the longest hand in half its width and the number of rows. */
function tightSize(cardsInHalf: number, rows: number): string {
  if (cardsInHalf > 5) return 'h-5.5';
  if (cardsInHalf === 5) return 'h-6.5';
  return rows > 3 ? 'h-7' : 'h-8';
}

/** Whose cards were lower, or what the star took: every card next to the person who held it. */
const LaidAside: React.FC<{ pub: SilencePublicState; me: string | undefined; seats: Seats }> = ({ pub, me, seats }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = seats;
  const cards = laidAside(pub);
  const owners = pub.seatOrder.filter((id) => cards.some(({ playerId }) => playerId === id));
  const most = Math.max(...owners.map((id) => cards.filter(({ playerId }) => playerId === id).length));
  const isTwoColumns = owners.length > 2;
  // Somebody played a high card very early: the names give way to the cards.
  const isPacked = most > (isTwoColumns ? 2 : 6);
  const rows = isTwoColumns ? Math.ceil(owners.length / 2) : owners.length;
  const isTight = isPacked || rows > 2;
  const cardSize = isTight ? tightSize(isTwoColumns ? most : 0, rows) : 'h-10';
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2">
      {pub.phase === 'slip' && (
        <div className="shrink-0 text-center">
          <p className={`flex items-center justify-center ${rows > 1 ? 'gap-3' : 'flex-col'}`}>
            <span className={`title-display leading-none text-slate-400 tabular-nums ${rows > 1 ? 'text-4xl' : 'text-5xl'}`}>
              {pub.slip!.cause.card}
            </span>
            <span className="text-sm font-bold text-rose-200">{pick(pub.candles > 0 ? T.candleOut : T.lastCandleOut)}</span>
          </p>
          {owners.length > 0 && !isTight && <p className="mt-1 text-xs text-slate-300">{pick(T.lowerAside)}</p>}
        </div>
      )}
      {pub.phase === 'star' && <StarIcon className="h-9 w-9 shrink-0 text-gold-bright" />}
      <ul
        className={`grid min-h-0 w-full content-start justify-center gap-x-3 overflow-y-auto ${isTight ? 'gap-y-1' : 'gap-y-1.5'} ${
          isTwoColumns ? 'grid-cols-2' : ''
        }`}
      >
        {owners.map((id) => (
          <li key={id} className="flex min-w-0 items-center gap-1.5">
            <Face seat={seatOf(id)} className={isPacked ? 'h-6 w-6' : 'h-7 w-7'} />
            {!isPacked && (
              <span className={`w-14 min-w-0 truncate text-xs ${id === me ? 'font-bold text-gold-soft' : 'text-slate-200'}`}>
                {id === me ? pick(T.you) : nameOf(id)}
              </span>
            )}
            <span className={`flex ${isPacked ? 'flex-wrap gap-0.5' : 'shrink-0 gap-1'}`}>
              {cards
                .filter(({ playerId }) => playerId === id)
                .map(({ card }) => (
                  <TurnedCard key={card} pub={pub} card={card} className={cardSize} />
                ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Players: React.FC<{ pub: SilencePublicState; me: string | undefined; seats: Seats }> = ({ pub, me, seats }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = seats;
  const faceSize = pub.seatOrder.length > 6 ? 'h-7 w-7 min-[360px]:h-8 min-[360px]:w-8' : 'h-9 w-9';
  return (
    <ul className="flex shrink-0 justify-center gap-1">
      {pub.seatOrder.map((id) => {
        const cards = pub.handCounts[id];
        const isMarked = hasActed(pub, id);
        return (
          <li key={id} className={`flex w-14 min-w-0 flex-col items-center gap-0.5 ${cards === 0 && pub.phase !== 'level_done' ? 'opacity-45' : ''}`}>
            <span className="relative">
              <Face seat={seatOf(id)} className={faceSize} ring={isMarked ? 'border-2 border-gold-bright' : 'border border-white/25'} />
              <span
                className={`absolute -right-1.5 -bottom-1 flex h-5 min-w-4 items-center justify-center rounded px-0.5 text-xs font-black ring-1 ring-ink ${
                  isMarked ? 'bg-gold text-ink' : 'bg-paper text-ink'
                }`}
              >
                {isMarked ? <ActedIcon pub={pub} className="h-3.5 w-3.5" /> : cards}
              </span>
            </span>
            <span className={`w-full truncate text-center text-2xs ${id === me ? 'font-bold text-gold-soft' : 'text-slate-300'}`}>
              {pub.awayIds.includes(id) ? pick(T.playedByAi) : id === me ? pick(T.you) : nameOf(id)}
            </span>
          </li>
        );
      })}
    </ul>
  );
};
