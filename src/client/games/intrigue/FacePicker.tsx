import React from 'react';
import type { IntriguePublicState } from '../../../shared/types/intrigue.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { Face } from '../../ui/Face.js';
import type { Seats } from '../../ui/useSeats.js';
import { CardBack, CoinCount } from './parts.js';

/** People to choose from, each with what they still have: that is what the choice is about. */
export const FacePicker: React.FC<{
  ids: readonly string[];
  picked: string | null;
  pub: IntriguePublicState;
  seats: Seats;
  onPick: (id: string) => void;
}> = ({ ids, picked, pub, seats, onPick }) => (
  <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${ids.length > 3 ? 3 : Math.max(2, ids.length)}, minmax(0, 1fr))` }}>
    {ids.map((id) => {
      const { coins, cards } = pub.players[id];
      const on = id === picked;
      return (
        <button
          key={id}
          type="button"
          aria-pressed={on}
          onClick={() => {
            soundEngine.haptic();
            onPick(id);
          }}
          className={`min-h-16 min-w-0 rounded-xl border px-2 py-1.5 text-left ${on ? 'border-gold bg-gold/25' : 'border-white/12 bg-white/5'}`}
        >
          <span className="flex items-center gap-1.5">
            <Face seat={seats.seatOf(id)} className="h-7 w-7" />
            <span className="min-w-0 flex-1 truncate text-xs font-bold text-ivory">{seats.nameOf(id)}</span>
          </span>
          <span className="mt-1.5 flex items-center justify-between">
            <CoinCount coins={coins} className="text-sm" />
            <span className="flex gap-1">
              {Array.from({ length: cards }, (_, i) => (
                <CardBack key={i} className="h-5 !rounded-[2px]" />
              ))}
            </span>
          </span>
        </button>
      );
    })}
  </div>
);
