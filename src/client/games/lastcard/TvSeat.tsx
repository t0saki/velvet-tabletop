import React from 'react';
import type { LastcardEvent, LastcardPublicState } from '../../../shared/types/lastcard.js';
import type { PlayerSeat } from '../../../shared/types.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import { CardBack } from './cards.js';
import { seatMark } from './marks.js';
import { SIGN_MS } from './motion.js';
import { T } from './text.js';

/** From the second deal on, the points so far need some of the space. */
const BACKS_SHOWN = { first: 7, later: 3 };
/** Up to this many players the seats can be drawn larger. */
export const isRoomy = (players: number) => players <= 6;

export const TvSeat: React.FC<{
  id: string;
  pub: LastcardPublicState;
  seat: PlayerSeat | undefined;
  fresh: LastcardEvent[];
}> = ({ id, pub, seat, fresh }) => {
  const { pick } = useI18n();
  const cards = pub.counts[id];
  const active = pub.currentPlayerId === id;
  const exposed = pub.exposedId === id;
  const later = pub.deal > 1;
  // A call is stamped on the table as a whole, and a single card drawn is seen flying
  const mark = seatMark(fresh.filter((e) => e.type !== 'call' && (e.type !== 'draw' || e.forced)), id);
  const roomy = isRoomy(pub.seatOrder.length);
  const look = exposed
    ? 'border-rose-400 bg-rose-950/90'
    : active
      ? 'border-gold-bright bg-ink/90 shadow-[0_0_2.2rem_rgb(231_200_91/0.5)]'
      : 'border-white/12 bg-ink/75';

  return (
    <div
      className={`relative ${roomy ? 'w-66' : 'w-57'} rounded-2xl border-2 px-3 py-2 transition-[border-color,box-shadow] duration-300 ${look}`}
      style={exposed ? { animation: 'lc-shake 0.5s ease-in-out infinite' } : undefined}
    >
      <div className="flex items-center gap-3">
        <Face seat={seat} className={roomy ? 'h-18 w-18' : 'h-14 w-14'} />
        <div className="min-w-0 flex-1">
          <p className={`truncate leading-tight font-bold ${roomy ? 'text-xl' : 'text-lg'} ${active ? 'text-gold-soft' : 'text-ivory'}`}>
            {seat?.name}
          </p>
          <div className="flex h-10 items-center gap-2">
            <span className={`title-display ${roomy ? 'text-4xl' : 'text-3xl'} leading-none text-ivory tabular-nums`}>{cards}</span>
            <span className="flex min-w-0 flex-1">
              {Array.from({ length: Math.min(later ? BACKS_SHOWN.later : BACKS_SHOWN.first, cards) }, (_, i) => (
                <span key={i} className={`block h-7 w-5 shrink-0 ${i ? '-ml-2.5' : ''}`}>
                  <CardBack />
                </span>
              ))}
            </span>
            {later && <span className="shrink-0 text-base text-slate-300">{pick(T.penaltyShort(pub.totals[id]))}</span>}
          </div>
        </div>
      </div>
      {cards === 1 && !exposed && (
        <span className="title-display animate-card-deal absolute -top-6 right-2 rounded-lg border-2 border-gold bg-ink px-2.5 text-lg text-gold-soft">
          {pick(T.call)}
        </span>
      )}
      {pub.idleIds.includes(id) && (
        <span className="absolute -bottom-3 left-3 rounded-full bg-ink px-2.5 text-base text-amber-200">{pick(T.noAnswer)}</span>
      )}
      {mark && (
        <span
          key={mark.id}
          className={`title-display absolute inset-y-0 right-0 flex items-center justify-center rounded-2xl bg-ink/95 text-4xl whitespace-nowrap ${roomy ? 'left-23' : 'left-19'} ${mark.bad ? 'text-rose-300' : 'text-gold-soft'}`}
          style={{ animation: `lc-cover ${SIGN_MS}ms ease-out backwards` }}
        >
          <span style={{ animation: `lc-mark ${SIGN_MS}ms ease-out backwards` }}>{pick(mark.text)}</span>
        </span>
      )}
    </div>
  );
};
