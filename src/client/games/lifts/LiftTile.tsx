import React, { useRef } from 'react';
import { liftsFine, liftsFines } from '../../../shared/types/lifts.js';
import { useI18n } from '../../i18n/useI18n.js';
import { FlyingTicket, WalkIn } from './Flying.js';
import { Ticket } from './Guest.js';
import { ALARM_BORDER } from './look.js';
import { useShake } from './motion.js';
import { LIFT_NAMES, T } from './text.js';
import type { Boarding } from './useBoarding.js';

const ROW = 'h-4.5 rounded text-xs leading-none font-bold tabular-nums [@media(max-height:600px)]:h-4';

/** One lift on a phone, small enough to stay above the hand: a line for every place in it. */
export const LiftTile: React.FC<{
  index: number;
  boarding: Boarding;
  room: number;
  /** The card a player is thinking about, if this is where it would go. */
  planned: number | null;
  /** That card is too low, so any lift may be the one to empty. */
  offered: boolean;
}> = ({ index, boarding, room, planned, offered }) => {
  const { pick } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const guests = boarding.lifts[index];
  const step = boarding.current?.lift === index ? boarding.current : null;
  const squeezing = step && boarding.squeezing;
  const alarmed = squeezing !== null && boarding.stage === 'shake';
  useShake(box, alarmed);

  const last = guests[guests.length - 1];
  const full = guests.length >= room;
  const look =
    alarmed || (planned !== null && full)
      ? `${ALARM_BORDER} bg-[#4a1512]/90`
      : planned !== null
        ? 'border-gold-bright bg-panel-raised'
        : offered
          ? `border-dashed ${ALARM_BORDER} bg-panel/90`
          : 'border-gold/35 bg-panel/90';
  const next = squeezing ? (
    <WalkIn from={squeezing.playerId} className="inline-block rounded bg-paper px-1 text-cover-ink">
      {squeezing.card}
    </WalkIn>
  ) : (
    planned
  );
  return (
    // Whoever walks in or pays must pass in front of everything else
    <div ref={box} className={`relative min-w-0 rounded-xl border-2 px-1 pt-1 pb-1.5 ${step ? 'z-10' : ''} ${look}`}>
      <p className="flex h-6 items-baseline justify-between px-0.5 leading-none">
        <span className="title-display text-sm text-gold-soft">{LIFT_NAMES[index]}</span>
        <span className={`title-display leading-6 text-ivory tabular-nums ${last > 99 ? 'text-xl' : 'text-2xl'}`}>
          <span className="mr-0.5 text-sm text-slate-300">&gt;</span>
          {last}
        </span>
      </p>
      <ul className="mt-1 space-y-0.5">
        {guests.map((card) => (
          <GuestRow key={card} card={card} arrived={step?.card === card} from={step?.kind === 'join' ? step.playerId : undefined} />
        ))}
        {Array.from({ length: room - guests.length }, (_, i) => (
          <li
            key={`empty-${i}`}
            className={`${ROW} flex items-center border border-dashed px-1 ${
              i === 0 && next !== null ? 'border-gold-bright text-gold-soft' : 'border-white/15'
            }`}
          >
            {i === 0 && next}
          </li>
        ))}
      </ul>
      {step && boarding.stage === 'pay' && (
        <ul aria-hidden className="absolute inset-x-1 top-8 space-y-0.5">
          {step.paid.map((card, i) => (
            <li key={card} className={`${ROW} flex items-center justify-end pr-1`}>
              <FlyingTicket card={card} to={step.playerId} delayMs={i * 55} className="text-xs shadow-lg" />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 flex h-4.5 items-center justify-between text-2xs leading-none font-bold">
        {full && next !== null ? (
          <span className="flex items-center text-rose-200">+{next}</span>
        ) : (
          <span className={full ? 'text-rose-200' : 'text-slate-300'}>{pick(full ? T.full : T.sum)}</span>
        )}
        <Ticket fines={liftsFines(guests)} className="text-2xs" />
      </p>
    </div>
  );
};

/** Somebody inside. */
const GuestRow: React.FC<{
  card: number;
  /** The guest who has just come in. */
  arrived: boolean;
  /** Whose card a guest walks in from, if nobody had to make room first. */
  from: string | undefined;
}> = ({ card, arrived, from }) => (
  <li>
    <WalkIn
      from={arrived ? from : undefined}
      className={`${ROW} flex items-center justify-between px-1 text-ivory ${
        arrived ? 'bg-panel-raised ring-1 ring-gold-bright' : 'bg-black/35'
      }`}
    >
      {card}
      <Ticket fines={liftsFine(card)} className="text-[0.6rem]" />
    </WalkIn>
  </li>
);
