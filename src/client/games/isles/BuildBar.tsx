import React from 'react';
import { ScrollText } from 'lucide-react';
import {
  ISLES_COSTS,
  ISLES_RESOURCES,
  cardCount,
  holdsCards,
  missingCards,
  type IslesBuildable,
  type IslesCards,
} from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Sheet } from '../../ui/Sheet.js';
import { ResourceIcon } from './look.js';
import { Road, Town, Village } from './pieces.js';
import { BUILD_HINTS, BUILD_NAMES, T, cardsText } from './text.js';

export const BUILDABLES = Object.keys(ISLES_COSTS) as IslesBuildable[];

export const BuildIcon: React.FC<{ what: IslesBuildable; color: number; className?: string }> = ({ what, color, className = 'h-6 w-6' }) => {
  if (what === 'chance') return <ScrollText aria-hidden className={className} />;
  const Piece = { road: Road, village: Village, town: Town }[what];
  return (
    <svg viewBox={what === 'town' ? '-48 -62 96 96' : '-42 -42 84 84'} aria-hidden className={className}>
      <g transform={what === 'road' ? 'rotate(-30)' : undefined}>
        <Piece color={color} />
      </g>
    </svg>
  );
};

/** A price, card by card. What is still missing is only an empty frame. */
export const Price: React.FC<{ what: IslesBuildable; hand?: IslesCards; iconClass?: string }> = ({ what, hand, iconClass = 'h-3 w-3 min-[360px]:h-3.5 min-[360px]:w-3.5' }) => (
  <span className="flex items-center justify-center">
    {ISLES_RESOURCES.flatMap((r) =>
      Array.from({ length: ISLES_COSTS[what][r] }, (_, i) => (
        <span
          key={`${r}${i}`}
          className={hand && hand[r] <= i ? 'rounded-sm opacity-35 outline-1 outline-white/70 outline-dashed -outline-offset-1' : ''}
        >
          <ResourceIcon kind={r} className={iconClass} />
        </span>
      )),
    )}
  </span>
);

/** The four things to build. Every one can be tapped: those out of reach explain what is missing. */
export const BuildBar: React.FC<{
  color: number;
  hand: IslesCards;
  ready: readonly IslesBuildable[];
  freeRoads: number;
  onChoose: (what: IslesBuildable) => void;
}> = ({ color, hand, ready, freeRoads, onChoose }) => {
  const { pick } = useI18n();
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {BUILDABLES.map((what) => {
        const isReady = ready.includes(what);
        return (
          <button
            key={what}
            type="button"
            onClick={() => onChoose(what)}
            className={`flex min-h-15 flex-col items-center justify-center gap-1 rounded-xl border px-0.5 ${
              isReady ? 'border-gold-bright bg-gold/20 text-gold-soft' : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <span className="flex items-center gap-0.5 text-xs font-bold min-[360px]:gap-1 min-[360px]:text-sm">
              <BuildIcon
                what={what}
                color={color}
                className={`h-4 w-4 min-[360px]:h-5 min-[360px]:w-5 ${isReady ? '' : 'opacity-60'}`}
              />
              {pick(BUILD_NAMES[what])}
            </span>
            {what === 'road' && freeRoads > 0 ? (
              <span className="text-xs font-bold">
                {pick(T.free)} ×{freeRoads}
              </span>
            ) : (
              <Price what={what} hand={hand} />
            )}
          </button>
        );
      })}
    </div>
  );
};

/** Why something cannot be built right now, and what to do about it. */
export const BuildInfo: React.FC<{
  what: IslesBuildable;
  color: number;
  hand: IslesCards;
  /** Missing for the asking between turns, when nobody trades. */
  onTrade?: (missing: IslesCards) => void;
  onClose: () => void;
}> = ({ what, color, hand, onTrade, onClose }) => {
  const { pick } = useI18n();
  const cost = ISLES_COSTS[what];
  const missing = missingCards(hand, cost);
  const reason = holdsCards(hand, cost) ? T.noRoom[what] : T.stillMissing(cardsText(missing));
  return (
    <Sheet open onClose={onClose} title={pick(BUILD_NAMES[what])}>
      <div className="space-y-4 pb-3 text-center">
        <p className="flex items-center justify-center gap-3 text-left text-sm text-slate-200">
          <BuildIcon what={what} color={color} className="h-12 w-12 shrink-0 text-gold-soft" />
          {pick(BUILD_HINTS[what])}
        </p>
        <Price what={what} hand={hand} iconClass="h-9 w-9 m-0.5" />
        <p className="text-base font-bold text-amber-200">{pick(reason)}</p>
        {onTrade && cardCount(missing) > 0 && (
          <button type="button" onClick={() => onTrade(missing)} className="btn-gold min-h-13 w-full text-base">
            {pick(T.askForIt)}
          </button>
        )}
      </div>
    </Sheet>
  );
};
