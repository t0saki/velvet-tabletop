import React, { useState } from 'react';
import {
  cardCount,
  noCards,
  type IslesChanceCard,
  type IslesChanceKind,
  type IslesMove,
  type IslesPublicState,
  type IslesResource,
} from '../../../shared/types/isles.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Sheet } from '../../ui/Sheet.js';
import { CardPicker } from './Hand.js';
import { KindRow } from './TradeSheet.js';
import { CHANCE_TEXT, RESOURCE_NAMES, T, cardsText } from './text.js';

/** This player's own cards, equal ones together, and the choices some of them need. */
export const ChanceSheet: React.FC<{
  pub: IslesPublicState;
  chance: IslesChanceCard[];
  /** It is this player's turn, before or after rolling. */
  myTurn: boolean;
  onMove: (move: IslesMove) => void;
  onClose: () => void;
}> = ({ pub, chance, myTurn, onMove, onClose }) => {
  const { pick } = useI18n();
  const [two, setTwo] = useState(noCards);
  const [kind, setKind] = useState<IslesResource | null>(null);
  const kinds = [...new Set(chance.map((c) => c.kind))];

  const blockedBy = (k: IslesChanceKind): LocalizedText | null => {
    if (!myTurn) return T.notYourTurn;
    if (pub.cardPlayed) return T.usedOne;
    return chance.some((c) => c.kind === k && !c.fresh) ? null : T.fresh;
  };
  const use = (label: LocalizedText, move: IslesMove | null) => (
    <button type="button" disabled={!move} onClick={() => move && onMove(move)} className="btn-gold min-h-12 w-full px-3 text-base">
      {pick(label)}
    </button>
  );
  const controls = (k: IslesChanceKind) => {
    switch (k) {
      case 'landmark':
        return null;
      case 'guard':
      case 'roads':
        return use(T.useIt, { type: 'play', card: k });
      case 'harvest':
        return (
          <>
            <CardPicker value={two} limit={pub.bank} most={2} onChange={setTwo} />
            {cardCount(two) === 2
              ? use(T.take(cardsText(two)), { type: 'play', card: 'harvest', cards: two })
              : use(T.chooseTwo, null)}
          </>
        );
      case 'corner':
        return (
          <>
            <KindRow value={kind} blocked={() => false} label={(r) => pick(RESOURCE_NAMES[r])} onChange={setKind} />
            {kind ? use(T.collect(kind), { type: 'play', card: 'corner', resource: kind }) : use(T.chooseKind, null)}
          </>
        );
    }
  };

  return (
    <Sheet open onClose={onClose} title={pick(T.chanceTitle)}>
      <p className="mb-3 text-sm text-slate-300">{pick(chance.length > 0 ? T.chanceRule : T.noChance)}</p>
      <ul className="space-y-2.5 pb-3">
        {kinds.map((k) => {
          const count = chance.filter((c) => c.kind === k).length;
          const blocked = k === 'landmark' ? null : blockedBy(k);
          return (
            <li key={k} className="space-y-3 rounded-2xl border border-gold/30 bg-white/5 p-3">
              <div>
                <p className="title-display text-lg text-gold-soft">
                  {pick(CHANCE_TEXT[k].name)}
                  {count > 1 && <span className="ml-1.5 text-base text-slate-300">×{count}</span>}
                </p>
                <p className="text-sm text-slate-200">{pick(CHANCE_TEXT[k].effect)}</p>
              </div>
              {blocked ? <p className="text-sm font-bold text-amber-200">{pick(blocked)}</p> : controls(k)}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
};
