import React from 'react';
import { Check, Fingerprint } from 'lucide-react';
import { getGameCatalogEntry } from '../../../shared/catalog.js';
import type { SilencePublicState } from '../../../shared/types/silence.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { pointsEach } from '../../ui/results.js';
import { useSeats, type Seats } from '../../ui/useSeats.js';
import { HandsLeft, LevelsDone, Moments, Team } from './moments.js';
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
  type RingMood,
  type SilenceProps,
} from './parts.js';
import { useDelight, useRestless } from './moods.js';
import { REWARD, T, afterLevelText, breathText, levelDoneText, pairText, slipText, verdictText } from './text.js';

export const TvTable: React.FC<SilenceProps> = ({ room, pub, isHost, onEmit }) => {
  const { pick } = useI18n();
  const seats = useSeats(room);
  const { nameOf } = seats;
  const isRestless = useRestless(pub);
  const isDelighted = useDelight(pub);
  const holders = holdersOf(pub);
  const name = pick(getGameCatalogEntry('silence').title);
  const isOver = pub.phase === 'game_over';

  const headline = () => {
    switch (pub.phase) {
      case 'focus':
        return T.tvFocus;
      case 'breath':
        return breathText(pub, undefined, nameOf);
      case 'play':
        if (isRestless) return T.restless;
        if (isDelighted) return pairText(pub.pair!);
        return holders.length === 1 ? T.onlyOne(nameOf(holders[0])) : T.tvPlay;
      case 'slip':
        return slipText(pub.slip!, undefined, nameOf);
      case 'vote':
        return T.wantsStar(nameOf(pub.vote!.proposerId));
      case 'star':
        return T.starFalls;
      case 'level_done':
        return afterLevelText(pub);
      case 'game_over':
        return verdictText(pub.result!, pub.levels);
    }
  };

  const half = Math.ceil(pub.seatOrder.length / 2);
  const column = (ids: string[], side: 'left' | 'right') => (
    <ul className="flex min-w-0 flex-col justify-around">
      {ids.map((id) => (
        <Player key={id} id={id} side={side} pub={pub} seats={seats} />
      ))}
    </ul>
  );

  return (
    <TvPlay
      title={isOver ? name : [name, pick(T.level(pub.level, pub.levels)), pick(T.cardsEach(pub.level))].join(' · ')}
      headline={pick(headline())}
      deadline={pub.phase === 'focus' || pub.phase === 'vote' ? pub.phaseDeadline : undefined}
      paused={room.status === 'paused'}
    >
      <Light pub={pub} showRoom />
      {isOver ? (
        <End pub={pub} seats={seats} isHost={isHost} onEmit={onEmit} />
      ) : (
        <div className="flex h-full flex-col gap-3">
          <div className="grid min-h-0 flex-1 grid-cols-[1fr_27rem_1fr] gap-6">
            {column(pub.seatOrder.slice(0, half), 'left')}
            <Centre
              pub={pub}
              seats={seats}
              holders={holders.length}
              isRestless={isRestless}
              isDelighted={isDelighted}
            />
            {column(pub.seatOrder.slice(half), 'right')}
          </div>
          <Footer pub={pub} />
        </div>
      )}
    </TvPlay>
  );
};

const Centre: React.FC<{
  pub: SilencePublicState;
  seats: Seats;
  holders: number;
  isRestless: boolean;
  isDelighted: boolean;
}> = ({ pub, seats, holders, isRestless, isDelighted }) => {
  const { pick } = useI18n();
  const ring = (mood: RingMood, children: React.ReactNode) => (
    <Ring mood={mood} deadline={pub.phaseDeadline} isGlowing={isDelighted}>
      {children}
    </Ring>
  );
  switch (pub.phase) {
    case 'focus':
      return ring(
        'calm',
        <>
          <Fingerprint className="h-[36cqh] w-[36cqh] text-ivory" strokeWidth={1.2} />
          <span className="title-display mt-[3cqh] text-[8cqh] leading-tight text-gold-soft">
            {pick(T.holdingCount(pub.holdingIds.length, pub.seatOrder.length))}
          </span>
        </>,
      );
    case 'vote':
      return ring(
        'still',
        <>
          <StarIcon className="h-[36cqh] w-[36cqh] text-gold-bright" />
          <span className="title-display mt-[3cqh] text-[8cqh] text-ivory">{pick(T.agreed(pub.vote!.agreedIds.length, holders))}</span>
        </>,
      );
    case 'star':
      return ring('still', <StarIcon className="h-[48cqh] w-[48cqh] text-gold-bright" />);
    case 'slip':
      return ring(
        'dark',
        <>
          <span className="title-display text-[42cqh] leading-none text-slate-500 tabular-nums">{pub.slip!.cause.card}</span>
          <span className="mt-[2cqh] text-[6.5cqh] font-bold text-rose-200">{pick(pub.candles > 0 ? T.candleOut : T.lastCandleOut)}</span>
        </>,
      );
    case 'level_done':
      return ring(
        'bright',
        <>
          <Check className="h-[26cqh] w-[26cqh] text-ivory" strokeWidth={1.6} />
          <span className="title-display text-[12cqh] leading-tight text-ivory">{pick(levelDoneText(pub))}</span>
          {pub.reward && (
            <span className="mt-[2cqh] flex items-center gap-[2cqw] text-[6cqh] font-bold text-gold-soft">
              {pub.reward === 'star' ? <StarIcon className="h-[11cqh] w-[11cqh]" /> : <CandleIcon className="h-[14cqh]" />}
              {pick(REWARD[pub.reward])}
            </span>
          )}
        </>,
      );
    default:
      return ring(pub.phase === 'breath' ? 'breath' : isRestless ? 'restless' : 'calm', <Pile pub={pub} seats={seats} />);
  }
};

/** So that a full hand laid open stays on one line where three or four people sit above each other. */
const OPEN_SIZE: Record<number, string> = { 6: 'h-13', 7: 'h-11', 8: 'h-9.5' };

/** A face at the edge and the hand reaching towards the middle, backs up until a card is laid aside. */
const Player: React.FC<{ id: string; side: 'left' | 'right'; pub: SilencePublicState; seats: Seats }> = ({
  id,
  side,
  pub,
  seats: { seatOf, nameOf },
}) => {
  const { pick } = useI18n();
  const cards = pub.handCounts[id];
  const open = laidAside(pub).filter(({ playerId }) => playerId === id);
  const openSize = (pub.seatOrder.length > 4 && OPEN_SIZE[cards + open.length]) || 'h-16';
  const isCause = pub.phase === 'slip' && pub.slip!.cause.playerId === id;
  const isIdle = cards + open.length === 0 && !isCause && pub.phase !== 'level_done';
  const isMarked = hasActed(pub, id);
  const ring = isCause ? 'border-4 border-rose-300' : isMarked ? 'border-4 border-gold-bright' : 'border-2 border-white/20';
  return (
    <li className={`flex min-w-0 items-center gap-4 ${side === 'right' ? 'flex-row-reverse' : ''} ${isIdle ? 'opacity-60' : ''}`}>
      <span className="relative shrink-0">
        <Face seat={seatOf(id)} className="h-20 w-20" ring={ring} />
        {isMarked && (
          <span className="absolute -right-1.5 -bottom-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-gold text-ink">
            <ActedIcon pub={pub} className="h-6 w-6" />
          </span>
        )}
      </span>
      <div className={`flex min-w-0 flex-1 flex-col gap-1.5 ${side === 'right' ? 'items-end' : 'items-start'}`}>
        <p className="flex max-w-full items-baseline gap-3 text-xl drop-shadow-[0_0_0.4rem_black]">
          <span className="truncate font-bold text-ivory">{nameOf(id)}</span>
          <span className="shrink-0 text-base text-slate-300">
            {pick(T.cardsLeft(cards))}
            {pub.awayIds.includes(id) && ` · ${pick(T.playedByAi)}`}
          </span>
        </p>
        <div className={`flex min-h-16 flex-wrap items-center gap-1.5 ${side === 'right' ? 'justify-end' : ''}`}>
          {open.map(({ card }) => (
            <TurnedCard key={card} pub={pub} card={card} className={openSize} />
          ))}
          {cards > 0 && (
            <span className="flex pl-7">
              {Array.from({ length: cards }, (_, i) => (
                <img
                  key={i}
                  src="/images/card-back.webp"
                  alt=""
                  className="-ml-7 h-14 w-10 max-w-none rounded-md border border-gold/50 object-cover shadow-lg"
                />
              ))}
            </span>
          )}
        </div>
      </div>
    </li>
  );
};

/** What the table still has, and how far it has come. */
const Footer: React.FC<{ pub: SilencePublicState }> = ({ pub }) => {
  const { pick } = useI18n();
  return (
    <div className="grid h-18 shrink-0 grid-cols-[1fr_auto_1fr] items-end gap-6">
      <div className="flex items-end gap-4">
        <Candles pub={pub} label={pick(T.candles(pub.candles))} most={10} className="gap-1" candleClass={pub.candles > 6 ? 'h-14 w-6' : 'h-16 w-8'} />
        <span className="text-base whitespace-nowrap text-slate-300">{pick(T.candles(pub.candles))}</span>
      </div>
      <LevelTrack pub={pub} />
      <div className="flex items-end justify-end gap-4">
        <span className="text-base whitespace-nowrap text-slate-300">{pick(T.stars(pub.stars))}</span>
        <span className="flex gap-1 text-gold-bright">
          {Array.from({ length: pub.stars }, (_, i) => (
            <StarIcon key={i} className={pub.stars > 3 ? 'h-8 w-8' : 'h-11 w-11'} />
          ))}
        </span>
      </div>
    </div>
  );
};

const LevelTrack: React.FC<{ pub: SilencePublicState }> = ({ pub }) => {
  const done = pub.phase === 'level_done' ? pub.level : pub.level - 1;
  return (
    <ol className="flex items-center gap-2" aria-hidden>
      {Array.from({ length: pub.levels }, (_, i) => i + 1).map((level) => {
        const look =
          level <= done
            ? 'border-gold bg-gold text-ink'
            : level === pub.level
              ? 'border-gold-bright text-gold-soft'
              : 'border-white/20 text-slate-400';
        return (
          <li key={level} className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-base font-bold ${look}`}>
            {level <= done ? <Check className="h-5 w-5" strokeWidth={3} /> : level}
          </li>
        );
      })}
    </ol>
  );
};

const End: React.FC<{ pub: SilencePublicState; seats: Seats } & Pick<SilenceProps, 'isHost' | 'onEmit'>> = ({
  pub,
  seats,
  isHost,
  onEmit,
}) => {
  const { pick } = useI18n();
  const { won, levelsDone, points } = pub.result!;
  return (
    <div className="grid h-full grid-cols-[20rem_minmax(0,1fr)] gap-10">
      <div className="flex flex-col items-center justify-center text-center">
        <LevelsDone done={levelsDone} of={pub.levels} className="text-[10rem]" />
        <p className="mt-2 text-2xl text-ivory">{pick(T.levelsDone)}</p>
        <p className="mt-4 text-xl font-bold text-gold-soft">{pick(pointsEach(points))}</p>
        <div className="mt-8">
          <MatchEndActions isHost={isHost} onEmit={onEmit} />
        </div>
      </div>
      <div className={`flex min-h-0 flex-col justify-center ${won ? 'gap-10' : 'gap-4'}`}>
        {won && <Team pub={pub} seats={seats} large />}
        <Moments pub={pub} seats={seats} large />
        <HandsLeft pub={pub} seats={seats} large />
      </div>
    </div>
  );
};
