import React from 'react';
import {
  liftsFines,
  liftsStandings,
  liftsTotal,
  type LiftsPublicState,
  type LiftsRide,
} from '../../../shared/types/lifts.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { Points } from '../../ui/results.js';
import type { SeatOf, Seats } from '../../ui/useSeats.js';
import { Cab } from './Cab.js';
import { Ticket } from './Guest.js';
import { T } from './text.js';

/** After a deal: who has how many fines. At the end also the places and their points. */
export const Standings: React.FC<{
  pub: LiftsPublicState;
  seatOf: SeatOf;
  me?: string;
  /** For the TV. */
  big?: boolean;
}> = ({ pub, seatOf, me, big = false }) => {
  const { pick } = useI18n();
  const order = pub.rankings?.map((r) => r.playerId) ?? liftsStandings(pub.seatOrder, pub.fines);
  const totals = order.map((id) => liftsTotal(pub.fines, id));
  const thisDeal = pub.fines[pub.fines.length - 1];
  const twoColumns = big && order.length > 5;
  return (
    <ol
      className={big ? `grid auto-cols-fr grid-flow-col content-center gap-x-6 gap-y-3 ${twoColumns ? '' : 'mx-auto w-full max-w-[42rem]'}` : 'space-y-1.5'}
      style={big ? { gridTemplateRows: `repeat(${twoColumns ? Math.ceil(order.length / 2) : order.length}, auto)` } : undefined}
    >
      {order.map((id, i) => {
        const place = totals.indexOf(totals[i]) + 1;
        return (
          <li
            key={id}
            className={`flex items-center border ${
              big ? 'h-17 gap-3 rounded-3xl px-4 text-xl' : 'min-h-12 gap-2.5 rounded-2xl px-3 text-sm'
            } ${place === 1 ? 'border-gold bg-gold/15' : 'border-white/10 bg-panel/85'}`}
          >
            <span className={`title-display text-center text-gold-soft ${big ? 'w-7 text-2xl' : 'w-5 text-lg'}`}>{place}</span>
            <Face seat={seatOf(id)} className={big ? 'h-11 w-11' : 'h-9 w-9'} />
            <span className={`min-w-0 flex-1 truncate ${id === me ? 'font-bold text-gold-soft' : ''}`}>{seatOf(id)?.name}</span>
            {pub.rankings ? (
              <Points value={pub.rankings[i].points} className={big ? 'text-base' : 'text-xs'} />
            ) : (
              pub.fines.length > 1 && (
                <span className={`text-slate-300 tabular-nums ${big ? 'text-base' : 'text-xs'}`}>
                  {pick(T.thisDeal)} +{thisDeal[id]}
                </span>
              )
            )}
            <Ticket fines={totals[i]} className={`shrink-0 ${big ? 'text-2xl' : 'text-base'}`} />
          </li>
        );
      })}
    </ol>
  );
};

/** The lift somebody had to pay most for, with everybody who was in it. */
export const WorstRide: React.FC<{ ride: LiftsRide; room: number; nameOf: Seats['nameOf']; big?: boolean }> = ({
  ride,
  room,
  nameOf,
  big = false,
}) => {
  const { pick } = useI18n();
  return (
    <section className={big ? 'text-center' : 'velvet-panel px-4 pt-3 pb-4 text-center'}>
      <h3 className={`title-display text-gold-soft ${big ? 'text-3xl' : 'text-lg'}`}>{pick(T.worstRide)}</h3>
      <p className={`mb-3 text-slate-200 ${big ? 'mt-1 text-xl' : 'text-sm'}`}>
        {pick(T.worstRideBy(nameOf(ride.playerId), ride.card, liftsFines(ride.paid)))}
      </p>
      <div className={`mx-auto ${big ? 'h-64 w-72' : 'h-36 w-60 text-xs'}`}>
        <Cab guests={ride.paid} room={room} newcomer={ride} alarmed />
      </div>
    </section>
  );
};
