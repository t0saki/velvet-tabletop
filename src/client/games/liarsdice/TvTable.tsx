import React from 'react';
import type { PlayerSeat } from '../../../shared/types.js';
import type { LiarsdicePublicState } from '../../../shared/types/liarsdice.js';
import { useI18n } from '../../i18n/useI18n.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import type { LiarsdiceProps } from '../LiarsdiceView.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import { DiceCup, DiceRow, Die, TimeoutMark } from './Dice.js';
import { T, averageText, stakesText, wildText } from './text.js';

/** Seats run clockwise: left, across the top, right, back along the bottom. */
const TOP_AND_BOTTOM: Record<number, readonly [top: number, bottom: number]> = {
  2: [0, 0],
  3: [1, 0],
  4: [1, 1],
  5: [2, 1],
  6: [2, 2],
  7: [3, 2],
  8: [3, 3],
  9: [4, 3],
  10: [4, 4],
};

const LADDER_ROWS = 9;
/** Up to this many players the seats can be drawn larger. */
const ROOMY_UP_TO = 6;

export const TvTable: React.FC<LiarsdiceProps> = ({ room, pub, isHost, onEmit, reveal: stage }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);

  const headline = () => {
    const { reveal, verdict } = pub;
    switch (pub.phase) {
      case 'shake':
        return T.everybodyShakes;
      case 'bidding':
        return (pub.bids.length ? T.turn : T.first)(nameOf(pub.currentPlayerId));
      case 'reveal':
        return T.called(nameOf(reveal?.callerId), nameOf(reveal?.bid.playerId), reveal!.bid);
      case 'verdict':
        return verdict!.eliminated
          ? T.goesOut(nameOf(verdict!.loserId))
          : T.loses(nameOf(verdict!.loserId), verdict!.lost);
      case 'game_over':
        return T.winner(nameOf(pub.rankings?.[0]?.playerId));
    }
  };

  const frame = (children: React.ReactNode) => (
    <TvPlay
      title={
        pub.phase === 'game_over'
          ? pick(T.results)
          : [T.round(pub.round), T.onTable(pub.totalDice), stakesText(pub)].map(pick).join(' · ')
      }
      headline={pick(headline())}
      deadline={pub.reveal ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {children}
    </TvPlay>
  );

  if (pub.phase === 'game_over') {
    return frame(
      <div className="flex h-full flex-col gap-6">
        <Places pub={pub} seatOf={seatOf} />
        <MatchEndActions isHost={isHost} onEmit={onEmit} />
      </div>,
    );
  }

  const [top, bottom] = TOP_AND_BOTTOM[pub.seatOrder.length] ?? [4, 4];
  const [left, ...others] = pub.seatOrder;
  const seat = (id: string) => <Seat key={id} id={id} pub={pub} seat={seatOf(id)} lifted={stage.lifted} />;
  const row = (ids: string[]) =>
    ids.length > 0 && (
      <div className={`flex px-6 ${ids.length === 2 ? 'justify-around' : 'justify-evenly'}`}>{ids.map(seat)}</div>
    );

  return frame(
    <div className="grid h-full grid-cols-[1fr_17rem] gap-6">
      <div className="flex min-h-0 flex-col justify-between rounded-[5rem] border-4 border-gold/30 bg-[radial-gradient(ellipse_at_50%_35%,rgb(112_22_45/0.75),rgb(48_8_20/0.88))] py-4 shadow-2xl">
        {row(others.slice(0, top))}
        <div className="flex min-h-0 flex-1 items-center justify-between px-5">
          {seat(left)}
          <Centre pub={pub} counted={stage.counted} nameOf={nameOf} />
          {seat(others[top])}
        </div>
        {row(others.slice(top + 1, top + 1 + bottom).reverse())}
      </div>
      <Ladder pub={pub} seatOf={seatOf} />
    </div>,
  );
};

const Seat: React.FC<{
  id: string;
  pub: LiarsdicePublicState;
  seat: PlayerSeat | undefined;
  lifted: number;
}> = ({ id, pub, seat, lifted }) => {
  const { pick } = useI18n();
  const { reveal, verdict } = pub;
  const left = pub.diceLeft[id];
  const hand = reveal?.dice[id];
  const open = hand !== undefined && reveal!.order.indexOf(id) < lifted;
  const active = pub.phase === 'bidding' && pub.currentPlayerId === id;
  const lost = verdict?.loserId === id;
  const isOut = left === 0 && !hand;
  const roomy = pub.seatOrder.length <= ROOMY_UP_TO;
  const waiting = pub.phase === 'shake' && !pub.shakenIds.includes(id);
  const look = lost
    ? 'border-rose-400 bg-rose-950/70'
    : active
      ? 'border-gold-bright bg-black/45 shadow-[0_0_2rem_rgb(212_175_55/0.45)]'
      : 'border-transparent';

  return (
    <div className={`flex ${roomy ? 'w-60' : 'w-46'} flex-col items-center gap-1 rounded-3xl border-2 px-2 py-1.5 ${look} ${isOut ? 'opacity-40' : ''}`}>
      <div className="flex max-w-full items-center gap-2">
        <Face seat={seat} className={roomy ? 'h-11 w-11' : 'h-9 w-9'} />
        <span className={`min-w-0 truncate font-bold text-ivory ${roomy ? 'text-xl' : 'text-base'}`}>{seat?.name}</span>
      </div>
      <div className={`relative flex w-full items-center justify-center ${roomy ? 'h-23' : 'h-20'}`}>
        {isOut ? (
          <span className="text-base text-slate-300">{pick(T.out)}</span>
        ) : (
          <>
            {lost && (
              <span className="title-display animate-card-deal absolute top-0 text-2xl leading-none text-rose-200">
                {verdict.eliminated ? pick(T.out) : `−${verdict.lost}`}
              </span>
            )}
            {open && (
              <span className="animate-card-deal absolute inset-x-0 bottom-3">
                <DiceRow
                  dice={hand}
                  bid={reveal!.bid}
                  onesWild={pub.onesWild}
                  dieClass={roomy ? 'h-9.5 w-9.5' : hand.length > 4 ? 'h-7.5 w-7.5' : 'h-8.5 w-8.5'}
                />
              </span>
            )}
            <span
              className={`transition-all duration-500 ${open ? '-translate-y-10 opacity-0' : waiting ? 'opacity-55' : ''}`}
            >
              <DiceCup
                key={`${pub.round}-${waiting}`}
                className={roomy ? 'h-22' : 'h-19'}
                shaking={pub.phase === 'shake' && !waiting}
                label={<span className={roomy ? 'text-3xl' : 'text-2xl'}>{hand?.length ?? left}</span>}
              />
            </span>
          </>
        )}
      </div>
    </div>
  );
};

const Centre: React.FC<{
  pub: LiarsdicePublicState;
  counted: number;
  nameOf: (id: string | null) => string;
}> = ({ pub, counted, nameOf }) => {
  const { pick } = useI18n();
  const last = pub.bids.at(-1);
  const { reveal } = pub;
  const box = 'flex min-w-0 flex-1 flex-col items-center justify-center gap-2 px-4 text-center';

  if (pub.phase === 'shake') {
    const living = Object.values(pub.diceLeft).filter((n) => n > 0).length;
    return (
      <div className={box}>
        <p className="title-display text-4xl text-ivory">{pick(T.shaken(pub.shakenIds.length, living))}</p>
        <p className="text-xl text-gold-soft">{pick(T.willStart(nameOf(pub.currentPlayerId)))}</p>
        {pub.round >= pub.suddenDeathFrom && (
          <p className="title-display text-3xl text-rose-300">{pick(stakesText(pub))}</p>
        )}
      </div>
    );
  }

  if (reveal) {
    const settled = pub.phase === 'verdict';
    const holds = reveal.matches >= reveal.bid.count;
    return (
      <div className={box}>
        <p className="text-xl text-slate-200">
          {pick(
            settled
              ? T.called(nameOf(reveal.callerId), nameOf(reveal.bid.playerId), reveal.bid)
              : reveal.timedOut
                ? T.autoCall
                : T.counting,
          )}
        </p>
        <p className="flex items-center gap-5">
          <span
            className={`title-display text-8xl leading-none tabular-nums ${
              counted >= reveal.bid.count ? 'text-gold-bright' : 'text-ivory'
            }`}
          >
            {counted}
          </span>
          <span className="title-display text-5xl text-slate-300 tabular-nums">/ {reveal.bid.count}</span>
          <Die face={reveal.bid.face} className="h-20 w-20" />
        </p>
        <p className="title-display min-h-10 text-3xl leading-tight text-gold-soft">
          {settled && (
            <span className="animate-card-deal inline-block">
              {pick((holds ? T.holds : T.tooHigh)(reveal.matches, reveal.bid))}
            </span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className={box}>
      {last ? (
        <>
          <p className="max-w-full truncate text-xl text-slate-200">
            {pick(T.bidBy(nameOf(last.playerId)))}
            {last.timedOut && <span className="ml-3 text-amber-200">{pick(T.timedOut)}</span>}
          </p>
          <p key={pub.turn} className="animate-card-deal flex items-center gap-5">
            <span className="title-display text-8xl leading-none text-ivory">{last.count}</span>
            <span className="text-3xl text-slate-200">{pick(T.unit)}</span>
            <Die face={last.face} className="h-24 w-24" />
          </p>
        </>
      ) : (
        <>
          <p className="title-display text-4xl text-ivory">{pick(T.noBid)}</p>
          {pub.openingCount > 1 && (
            <p className="text-xl text-slate-200">{pick(T.opening(pub.openingCount))}</p>
          )}
        </>
      )}
      <p className="mt-1 flex flex-wrap items-center justify-center gap-x-4 text-base text-slate-200">
        <span className={pub.onesWild ? 'font-bold text-gold-soft' : 'font-bold'}>
          {pick(wildText(pub))}
        </span>
        <span>{pick(averageText(pub))}</span>
      </p>
    </div>
  );
};

const Ladder: React.FC<{ pub: LiarsdicePublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const { pick } = useI18n();
  const shown = pub.bids.slice(-LADDER_ROWS).reverse();
  const hidden = pub.bids.length - shown.length;
  return (
    <section className="velvet-panel flex min-h-0 flex-col px-5 py-4">
      <h3 className="mb-3 text-base font-bold text-gold">{pick(T.ladder)}</h3>
      {shown.length === 0 && <p className="text-base text-slate-300">{pick(T.noBid)}</p>}
      <ol className="min-h-0 flex-1 space-y-1.5">
        {shown.map((bid, i) => (
          <li
            key={pub.bids.length - i}
            className={`animate-card-deal flex h-11 items-center gap-2 rounded-xl px-2 ${
              i === 0 ? 'border border-gold/60 bg-gold/15 text-ivory' : 'text-slate-300'
            }`}
          >
            <Face seat={seatOf(bid.playerId)} className="h-8 w-8" />
            <span className="min-w-0 flex-1 truncate text-base">
              {seatOf(bid.playerId)?.name}
            </span>
            {bid.timedOut && <TimeoutMark />}
            <span className="title-display text-2xl tabular-nums">{bid.count}</span>
            <Die face={bid.face} className="h-7 w-7" />
          </li>
        ))}
      </ol>
      {hidden > 0 && <p className="text-base text-slate-400">{pick(T.earlier(hidden))}</p>}
    </section>
  );
};

const Places: React.FC<{ pub: LiarsdicePublicState; seatOf: SeatOf }> = ({ pub, seatOf }) => {
  const [winner, ...rest] = pub.rankings ?? [];
  if (!winner) return null;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[22rem_1fr] items-center gap-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Face seat={seatOf(winner.playerId)} className="h-52 w-52" />
        <p className="title-display max-w-full truncate text-4xl text-gold-soft">
          {seatOf(winner.playerId)?.name}
        </p>
        <Points value={winner.points} className="text-xl" />
      </div>
      <ol
        className="grid auto-cols-fr grid-flow-col content-center gap-x-6 gap-y-3"
        style={{ gridTemplateRows: `repeat(${Math.min(5, rest.length)}, auto)` }}
      >
        {rest.map(({ playerId, place, points }) => (
          <li key={playerId} className="velvet-panel flex h-17 items-center gap-4 px-5">
            <span className="title-display w-8 text-center text-2xl text-gold-soft">{place}</span>
            <Face seat={seatOf(playerId)} className="h-11 w-11" />
            <span className="min-w-0 flex-1 truncate text-xl">{seatOf(playerId)?.name}</span>
            <Points value={points} className="text-xl" />
          </li>
        ))}
      </ol>
    </div>
  );
};
