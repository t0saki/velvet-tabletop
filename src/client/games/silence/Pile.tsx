import React from 'react';
import type { SilencePublicState } from '../../../shared/types/silence.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { T } from './text.js';

/** The number to beat and who put it there. Sized by the ring around it. */
export const Pile: React.FC<{ pub: SilencePublicState; seats: Seats }> = ({ pub, seats: { seatOf, nameOf } }) => {
  const { pick } = useI18n();
  const last = pub.pile.at(-1);
  if (!last) {
    return (
      <span className="title-display text-[13cqh] text-slate-300">
        {pick(pub.phase === 'breath' ? T.breatheIn : T.range)}
      </span>
    );
  }
  return (
    <span key={last.card} className="flex flex-col items-center" style={{ animation: 'silence-land 420ms cubic-bezier(0.22, 1, 0.36, 1) both' }}>
      <span
        className="title-display leading-none tracking-tight text-ivory tabular-nums"
        style={{ fontSize: last.card > 99 ? '38cqh' : '50cqh' }}
      >
        {last.card}
      </span>
      <span className="mt-[1.5cqh] flex max-w-[60cqw] items-center gap-[2cqw] text-[max(8cqh,0.7rem)] leading-tight text-slate-300">
        <Face seat={seatOf(last.playerId)} className="h-[11cqh] w-[11cqh]" />
        <span className="truncate">{nameOf(last.playerId)}</span>
      </span>
    </span>
  );
};
