import React from 'react';
import { Check } from 'lucide-react';
import type { LiftsPublicState } from '../../../shared/types/lifts.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import { GuestCard } from './Guest.js';
import { LiftTile } from './LiftTile.js';
import { PlayedCard } from './PlayedCard.js';
import { T, progressText } from './text.js';
import type { Boarding } from './useBoarding.js';

interface TableProps {
  pub: LiftsPublicState;
  boarding: Boarding;
}

/** The card a player is thinking about; `lift` is null when it is too low for all of them. */
interface Planned {
  card: number;
  lift: number | null;
}

/** Up to five cards share one row and grow; more of them stand in two even rows. */
export function cardRows(cards: number): { className: string; style?: React.CSSProperties } {
  if (cards <= 5) return { className: 'flex justify-center gap-2 pt-1' };
  return {
    className: 'grid justify-center gap-2 pt-1',
    // Always as wide as a fifth of the row, so that they keep their size
    style: { gridTemplateColumns: `repeat(${Math.ceil(cards / 2)}, calc((100% - 2rem) / 5))` },
  };
}

/** All four lifts with everybody in them, small enough to stay above the hand. */
export const LiftTiles: React.FC<TableProps & { preview: Planned | null }> = ({ pub, boarding, preview }) => {
  const { pick } = useI18n();
  return (
    <section>
      <p className="mb-1 flex justify-between px-1 text-2xs whitespace-nowrap text-slate-300">
        <span className="font-bold text-gold">{pick(progressText(pub))}</span>
        <span>{pick(T.holds(pub.liftRoom))}</span>
      </p>
      <div className="grid grid-cols-4 gap-1.5">
        {boarding.lifts.map((_, i) => (
          <LiftTile
            key={i}
            index={i}
            boarding={boarding}
            room={pub.liftRoom}
            planned={preview?.lift === i ? preview.card : null}
            offered={preview !== null && preview.lift === null}
          />
        ))}
      </div>
    </section>
  );
};

/** Everybody with their fines, and who has chosen. */
export const PlayerStrip: React.FC<TableProps & { seatOf: SeatOf; me: string | undefined }> = ({ pub, boarding, seatOf, me }) => (
  <ul className={`flex justify-center ${pub.seatOrder.length > 8 ? 'gap-0.5' : 'gap-1'}`}>
    {pub.seatOrder.map((id) => {
      const total = boarding.totalOf(id);
      const active = boarding.current?.playerId === id;
      return (
        <li
          key={id}
          className={`flex max-w-15 min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg py-0.5 ${active ? 'bg-gold/25' : ''}`}
        >
          <span className="relative">
            <Face
              seat={seatOf(id)}
              className={pub.seatOrder.length > 8 ? 'h-6 w-6' : 'h-7 w-7'}
              ring={id === me ? 'border-2 border-gold-bright' : 'border border-white/30'}
            />
            {pub.chosenIds.includes(id) && (
              <Check className="absolute -right-1.5 -bottom-1 h-3.5 w-3.5 rounded-full bg-emerald-600 p-0.5 text-white" strokeWidth={4} />
            )}
          </span>
          <span
            key={total}
            className={`animate-card-deal text-xs leading-none font-bold tabular-nums ${id === me ? 'text-gold-soft' : 'text-slate-200'}`}
          >
            {total}
          </span>
        </li>
      );
    })}
  </ul>
);

/** This turn's cards, lowest first, in the place of the hand. */
export const PlayedCards: React.FC<TableProps & { seatOf: SeatOf; me: string | undefined }> = ({ pub, boarding, seatOf, me }) => (
  <ul {...cardRows(pub.played.length)}>
    {pub.played.map((played) => (
      <li key={played.playerId} className="max-w-24 min-w-0 flex-1">
        <span className="block text-base">
          <PlayedCard played={played} pub={pub} boarding={boarding} />
        </span>
        <span
          className={`mt-1 flex items-center justify-center gap-1 text-2xs ${
            played.playerId === me ? 'font-bold text-gold-soft' : 'text-slate-200'
          }`}
        >
          <Face seat={seatOf(played.playerId)} className="h-4 w-4" />
          <span className="min-w-0 truncate">{seatOf(played.playerId)?.name}</span>
        </span>
      </li>
    ))}
  </ul>
);

/** What is left in the hand, so that people can think ahead while they watch. */
export const HandToCome: React.FC<{ hand: readonly number[] }> = ({ hand }) => {
  const { pick } = useI18n();
  return (
    <section className="pt-1 opacity-75">
      <h3 className="mb-1 px-1 text-2xs text-slate-300">{pick(T.yourCards)}</h3>
      <div className="grid grid-cols-9 gap-1">
        {hand.map((card) => (
          <GuestCard key={card} card={card} plain />
        ))}
      </div>
    </section>
  );
};
