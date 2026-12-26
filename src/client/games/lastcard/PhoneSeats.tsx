import React from 'react';
import type { LastcardEvent, LastcardPublicState } from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { seatMark } from './marks.js';
import { SIGN_MS } from './motion.js';
import { T } from './text.js';

/** The others round the table, starting with the neighbour who follows this player in seat order. */
export function othersOf({ seatOrder }: LastcardPublicState, me: string | undefined): string[] {
  const at = me ? seatOrder.indexOf(me) : -1;
  return [...seatOrder.slice(at + 1), ...seatOrder.slice(0, Math.max(0, at))];
}

const ONE_ROW = 5;

export const PhoneSeats: React.FC<{
  pub: LastcardPublicState;
  me: string | undefined;
  seats: Seats;
  fresh: LastcardEvent[];
}> = ({ pub, me, seats, fresh }) => {
  const others = othersOf(pub, me);
  const columns = others.length <= ONE_ROW ? others.length : Math.ceil(others.length / 2);
  return (
    <ul className="grid gap-x-1 gap-y-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {others.map((id) => (
        <Other key={id} id={id} pub={pub} seats={seats} fresh={fresh} />
      ))}
    </ul>
  );
};

const Other: React.FC<{ id: string; pub: LastcardPublicState; seats: Seats; fresh: LastcardEvent[] }> = ({
  id,
  pub,
  seats,
  fresh,
}) => {
  const { pick } = useI18n();
  const cards = pub.counts[id];
  const active = pub.currentPlayerId === id && pub.phase !== 'deal_end';
  const exposed = pub.exposedId === id;
  const mark = seatMark(fresh, id);
  const badge =
    exposed || cards === 1 ? 'bg-rose-600 text-white' : active ? 'bg-gold-bright text-ink' : 'bg-paper text-ink';
  return (
    <li className="relative flex min-w-0 flex-col items-center gap-0.5">
      <span className="relative">
        <Face
          seat={seats.seatOf(id)}
          className={`h-10 w-10 ${pub.idleIds.includes(id) ? 'opacity-60' : ''}`}
          ring={active ? 'ring-2 ring-gold-bright ring-offset-2 ring-offset-ink' : 'border border-white/25'}
        />
        <span
          aria-label={pick(T.cards(cards))}
          className={`absolute -right-2.5 -bottom-1 flex h-6 min-w-4.5 items-center justify-center rounded-[0.3rem] border border-ink px-1 text-sm leading-none font-black tabular-nums ${badge}`}
        >
          {cards}
        </span>
      </span>
      <span className={`max-w-full truncate text-2xs ${active ? 'font-bold text-gold-soft' : 'text-slate-300'}`}>
        {seats.nameOf(id)}
      </span>
      {mark && (
        <span
          key={mark.id}
          className={`absolute top-1.5 rounded-lg px-1.5 py-0.5 text-sm font-black whitespace-nowrap ${mark.bad ? 'bg-rose-700 text-white' : 'bg-gold-bright text-ink'}`}
          style={{ animation: `lc-mark ${SIGN_MS}ms ease-out backwards` }}
        >
          {pick(mark.text)}
        </span>
      )}
    </li>
  );
};
