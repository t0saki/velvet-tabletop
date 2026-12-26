import React, { useEffect, useState } from 'react';
import { Minus } from 'lucide-react';
import { ISLES_RESOURCES, cardCount, noCards, type IslesCards } from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import { ResourceIcon, TERRAIN_COLORS } from './look.js';
import { RESOURCE_NAMES, T } from './text.js';

/** New buttons do not react for a moment, so a tap meant for what was there before does nothing. */
export const Guarded: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div inert={!ready} className={`space-y-2 transition-opacity duration-200 ${ready ? '' : 'opacity-60'}`}>
      {children}
    </div>
  );
};

/** The five kinds of cards in a row, always in the same order. `coming` is what the last throw brings. */
export const Hand: React.FC<{ cards: IslesCards; coming?: IslesCards | null }> = ({ cards, coming }) => {
  const { pick } = useI18n();
  return (
    <ul className="grid grid-cols-5 gap-1.5">
      {ISLES_RESOURCES.map((r) => (
        <li
          key={r}
          aria-label={`${pick(RESOURCE_NAMES[r])} ${cards[r]}`}
          className={`relative flex h-10 items-center justify-center gap-1 rounded-lg border ${
            coming?.[r] ? 'border-gold-bright ring-2 ring-gold/60' : 'border-ink/70'
          } ${cards[r] > 0 || coming?.[r] ? '' : 'opacity-40 saturate-50'}`}
          style={{ background: TERRAIN_COLORS[r] }}
        >
          <ResourceIcon kind={r} className="h-7 w-7" />
          <span className="min-w-3.5 text-lg font-black tabular-nums text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.9)]">
            {cards[r]}
          </span>
          {coming && coming[r] > 0 && (
            <span className="animate-card-deal absolute -top-2.5 -right-1 rounded-full bg-gold-bright px-1.5 text-sm font-black text-ink">
              +{coming[r]}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
};

/** Choose some cards: tap a kind to take one more, the button below it to put one back. */
export const CardPicker: React.FC<{
  value: IslesCards;
  /** How many of each kind there are to choose from. */
  limit: IslesCards;
  /** How many cards in all. */
  most?: number;
  /** Also say how many are left of each kind. */
  showLeft?: boolean;
  onChange: (value: IslesCards) => void;
}> = ({ value, limit, most = Infinity, showLeft, onChange }) => {
  const { pick } = useI18n();
  const full = cardCount(value) >= most;
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {ISLES_RESOURCES.map((r) => {
        const chosen = value[r] > 0;
        return (
          <div key={r} className="space-y-1">
            <button
              type="button"
              aria-label={`${pick(RESOURCE_NAMES[r])} ${value[r]}`}
              disabled={value[r] >= limit[r] || full}
              onClick={() => onChange({ ...value, [r]: value[r] + 1 })}
              className={`relative flex h-14 w-full flex-col items-center justify-center rounded-lg border-2 text-white ${
                chosen ? 'border-gold-bright' : 'border-ink/70 disabled:opacity-35 disabled:saturate-50'
              }`}
              style={{ background: TERRAIN_COLORS[r] }}
            >
              <ResourceIcon kind={r} className="h-7 w-7" />
              <span className="text-2xs leading-tight font-bold [text-shadow:0_1px_2px_rgb(0_0_0/0.9)]">
                {showLeft ? `× ${limit[r] - value[r]}` : pick(RESOURCE_NAMES[r])}
              </span>
              {chosen && (
                <span className="absolute -top-2 -right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-gold-bright px-1 text-sm font-black text-ink">
                  {value[r]}
                </span>
              )}
            </button>
            <button
              type="button"
              aria-label={pick(T.less(r))}
              onClick={() => onChange({ ...value, [r]: value[r] - 1 })}
              className={`btn-ghost flex h-11 w-full items-center justify-center !rounded-lg ${chosen ? '' : 'invisible'}`}
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const upTo = (n: number): IslesCards => {
  const cards = noCards();
  for (const r of ISLES_RESOURCES) cards[r] = n;
  return cards;
};
