import React from 'react';
import { Check } from 'lucide-react';
import { liftsFines, type LiftsPublicState } from '../../../shared/types/lifts.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { MatchEndActions } from '../../ui/MatchEndActions.js';
import { TvPlay } from '../../ui/PlayLayout.js';
import { useSeats, type SeatOf } from '../../ui/useSeats.js';
import type { LiftsProps } from '../LiftsView.js';
import { Cab } from './Cab.js';
import { CardBack, Ticket } from './Guest.js';
import { RED_LABEL } from './look.js';
import { PlayedCard } from './PlayedCard.js';
import { Standings, WorstRide } from './Results.js';
import { LIFT_NAMES, T, goalText, headlineOf, progressText } from './text.js';
import type { Boarding } from './useBoarding.js';

export const TvTable: React.FC<LiftsProps> = ({ room, pub, isHost, onEmit, boarding }) => {
  const { pick } = useI18n();
  const { seatOf, nameOf } = useSeats(room);
  const over = pub.phase === 'game_over';
  const frame = (children: React.ReactNode) => (
    <TvPlay
      title={over ? pick(T.results) : `${pick(progressText(pub))} · ${pick(goalText(pub))}`}
      headline={pick(headlineOf(pub, boarding, nameOf))}
      deadline={pub.phase === 'boarding' ? undefined : pub.phaseDeadline}
      paused={room.status === 'paused'}
    >
      {children}
    </TvPlay>
  );

  if (over || pub.phase === 'deal_over') {
    return frame(
      <div className="flex h-full flex-col gap-5">
        <div className={`grid min-h-0 flex-1 items-center gap-10 ${pub.worstRide ? 'grid-cols-[1fr_22rem]' : ''}`}>
          <Standings pub={pub} seatOf={seatOf} big />
          {pub.worstRide && <WorstRide ride={pub.worstRide} room={pub.liftRoom} nameOf={nameOf} big />}
        </div>
        {over && <MatchEndActions isHost={isHost} onEmit={onEmit} />}
      </div>,
    );
  }

  return frame(
    <div className="flex h-full flex-col gap-4">
      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-4 gap-8 pr-4">
        {boarding.lifts.map((guests, i) => (
          <Lift key={i} index={i} guests={guests} pub={pub} boarding={boarding} />
        ))}
      </div>
      <PlayedRow pub={pub} boarding={boarding} seatOf={seatOf} />
      <Ranking pub={pub} boarding={boarding} seatOf={seatOf} />
    </div>,
  );
};

const Lift: React.FC<{ index: number; guests: number[]; pub: LiftsPublicState; boarding: Boarding }> = ({
  index,
  guests,
  pub,
  boarding,
}) => {
  const { pick } = useI18n();
  const { squeezing, current, stage } = boarding;
  const here = current?.lift === index ? current : null;
  const full = guests.length >= pub.liftRoom;
  const alarmed = squeezing?.lift === index && stage === 'shake';
  return (
    // Whoever walks in or pays must pass in front of the neighbouring lifts
    <section className={`flex min-h-0 flex-col ${here ? 'relative z-10' : ''}`}>
      <div className="flex items-end justify-between px-2 pb-1.5">
        <span className="title-display flex h-10 w-10 items-center justify-center rounded-xl border-2 border-gold bg-ink/80 text-2xl text-gold-soft">
          {LIFT_NAMES[index]}
        </span>
        <span className="flex items-baseline gap-2">
          <span className="text-base text-slate-200">{pick(T.above)}</span>
          <span key={guests.at(-1)} className="title-display animate-card-deal text-5xl leading-none text-ivory tabular-nums">
            {guests.at(-1)}
          </span>
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <Cab
          guests={here ? guests.filter((card) => card !== here.card) : guests}
          room={pub.liftRoom}
          newcomer={here}
          alarmed={alarmed}
          paying={here && stage === 'pay' && here.kind !== 'join' ? { playerId: here.playerId, cards: here.paid } : null}
        />
      </div>
      <div className="flex h-10 items-center justify-between rounded-b-xl border-x-2 border-b-2 border-gold/50 bg-ink/85 px-3 text-base">
        <span className={full ? `rounded-md px-2 font-bold ${RED_LABEL}` : 'text-slate-200'}>
          {pick(full ? T.full : T.inside(guests.length, pub.liftRoom))}
        </span>
        <span className="flex items-center gap-2">
          {full && <span className="font-bold text-rose-200">{pick(T.nextPays(liftsFines(guests)))}</span>}
          {!full && <Ticket fines={liftsFines(guests)} className="text-base" />}
        </span>
      </div>
    </section>
  );
};

/** One place per player. While people choose they sit as at the table, afterwards in the order of the cards. */
const PlayedRow: React.FC<{ pub: LiftsPublicState; boarding: Boarding; seatOf: SeatOf }> = ({ pub, boarding, seatOf }) => {
  const count = pub.seatOrder.length;
  return (
    <div className="relative mx-auto h-40 w-full" style={{ maxWidth: `${count * 10}rem` }}>
      {pub.seatOrder.map((id, seatAt) => {
        const at = pub.played.findIndex((p) => p.playerId === id);
        const mine = pub.played[at];
        const active = pub.phase === 'pick_lift' ? at === 0 && boarding.turnedUp > 0 : boarding.current?.playerId === id;
        return (
          <div
            key={id}
            className="absolute inset-y-0 flex flex-col items-center gap-1 transition-transform duration-400"
            style={{ width: `${100 / count}%`, transform: `translateX(${(mine ? at : seatAt) * 100}%)` }}
          >
            <span className="relative w-23 text-2xl">
              {mine ? (
                <PlayedCard played={mine} pub={pub} boarding={boarding} />
              ) : pub.chosenIds.includes(id) ? (
                <span className="animate-card-deal block">
                  <CardBack />
                  <Check className="absolute -right-2 -bottom-2 h-7 w-7 rounded-full bg-emerald-600 p-1 text-white" strokeWidth={3} />
                </span>
              ) : (
                <span className="block aspect-[72/93] w-full rounded-[14%/11%] border-2 border-dashed border-white/25" />
              )}
            </span>
            <span
              className={`flex max-w-full items-center gap-1.5 rounded-full px-1.5 text-base font-bold ${active ? 'bg-gold text-ink' : 'text-ivory'}`}
            >
              <Face seat={seatOf(id)} className="h-7 w-7" />
              <span className="min-w-0 truncate">{seatOf(id)?.name}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
};

/** Fewest fines on the left. The places slide when they change. */
const Ranking: React.FC<{ pub: LiftsPublicState; boarding: Boarding; seatOf: SeatOf }> = ({ pub, boarding, seatOf }) => {
  const { pick } = useI18n();
  const order = [...pub.seatOrder].sort((a, b) => boarding.totalOf(a) - boarding.totalOf(b));
  const best = boarding.totalOf(order[0]);
  return (
    <div className="velvet-panel flex h-13 items-center gap-3 rounded-2xl! px-4">
      <span className="shrink-0 text-base font-bold whitespace-nowrap text-gold">{pick(T.standings)}</span>
      <div className="relative h-full flex-1">
        {pub.seatOrder.map((id) => {
          const total = boarding.totalOf(id);
          return (
            <span
              key={id}
              className="absolute inset-y-0 flex items-center justify-center gap-2 transition-transform duration-700"
              style={{ width: `${100 / order.length}%`, transform: `translateX(${order.indexOf(id) * 100}%)` }}
            >
              <Face
                seat={seatOf(id)}
                className="h-9 w-9"
                ring={total === best ? 'border-2 border-gold-bright' : 'border border-white/25'}
              />
              <span
                key={total}
                className={`title-display animate-card-deal text-2xl tabular-nums ${total === best ? 'text-gold-soft' : 'text-ivory'}`}
              >
                {total}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
};
