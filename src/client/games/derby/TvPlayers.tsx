import React from 'react';
import { useI18n } from '../../i18n/useI18n.js';
import { Face } from '../../ui/Face.js';
import type { SeatOf } from '../../ui/useSeats.js';
import type { DerbyProps } from '../DerbyView.js';
import { Slips } from './pieces.js';
import { T } from './text.js';

/** Everybody with their coins and slips: in turn order, and by coins while the bets are opened. */
export const TvPlayers: React.FC<Pick<DerbyProps, 'pub' | 'stage'> & { seatOf: SeatOf }> = ({ pub, stage, seatOf }) => {
  const { pick } = useI18n();
  const { seatOrder } = pub;
  const byCoins = [...seatOrder].sort((a, b) => stage.coins[b] - stage.coins[a]);
  const rowOf = (id: string) => (pub.phase === 'finale' ? byCoins : seatOrder).indexOf(id);
  const share = 100 / Math.max(5, seatOrder.length);
  const isTight = seatOrder.length > 6;
  return (
    <ul className="relative min-h-0">
      {seatOrder.map((id) => {
        const slips = pub.slips[id];
        // A full table and slips on almost every tortoise: only then is there no room for everything.
        const isCrowded = isTight && new Set(slips.map((slip) => slip.tortoise)).size > 3;
        const isActive = (pub.phase === 'turn' || pub.phase === 'moving') && pub.currentPlayerId === id;
        return (
          <li
            key={id}
            className="absolute inset-x-0 pb-2 transition-[top] duration-500"
            style={{ top: `${rowOf(id) * share}%`, height: `${share}%` }}
          >
            <div
              className={`flex h-full items-center gap-3 rounded-2xl border-2 px-3 ${
                isActive ? 'border-gold-bright bg-gold/15 shadow-[0_0_1.5rem_rgb(212_175_55/0.35)]' : 'border-white/10 bg-panel/85'
              }`}
            >
              <Face seat={seatOf(id)} className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg leading-tight font-bold text-ivory">{seatOf(id)?.name}</p>
                {!pub.legResult && slips.length > 0 && (
                  <div className={`flex items-center ${isCrowded ? 'gap-0.5' : 'gap-1'} ${isTight ? '' : 'flex-wrap'}`}>
                    <Slips slips={slips} className={isTight && slips.length > 3 ? 'text-xs' : 'text-base'} />
                  </div>
                )}
              </div>
              <p className="shrink-0 text-right leading-none">
                <span key={stage.coins[id]} className="title-display animate-card-deal inline-block text-3xl text-gold-bright tabular-nums">
                  {stage.coins[id]}
                </span>
                {!isCrowded && <span className="ml-1 text-base text-slate-300">{pick(T.coinWord(stage.coins[id]))}</span>}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
};
