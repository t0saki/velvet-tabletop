import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  ownedTiles,
  saleValue,
  salesValue,
  suggestSales,
  type MonopolyPlayerPublic,
  type MonopolyPublicState,
  type MonopolySale,
} from '../../../shared/types/monopoly.js';
import { useI18n } from '../../i18n/useI18n.js';
import { DeedChip } from './look.js';
import { T, debtText, type NameOf } from './text.js';

/** What this player is about to sell for the debt on the table; starts from a sensible suggestion. */
export function useSales(pub: MonopolyPublicState, me: MonopolyPlayerPublic | undefined) {
  const owing = pub.debt && me?.playerId === pub.activePlayerId ? pub.turn : null;
  const [draft, setDraft] = useState<{ turn: number | null; sales: MonopolySale[] }>({ turn: null, sales: [] });
  if (draft.turn !== owing) {
    const needed = pub.debt && me ? pub.debt.amount - me.cash : 0;
    setDraft({ turn: owing, sales: owing === null ? [] : suggestSales(pub.properties, me!.playerId, needed) });
  }
  const { sales } = draft;
  const missing = pub.debt && me ? pub.debt.amount - me.cash - salesValue(sales) : 0;
  const change = (sale: MonopolySale) =>
    setDraft({
      ...draft,
      sales: [...sales.filter((s) => s.tile !== sale.tile), ...(sale.floors > 0 || sale.land ? [sale] : [])],
    });
  return { sales, missing, sum: salesValue(sales), change };
}

export const SellPicker: React.FC<{
  pub: MonopolyPublicState;
  me: MonopolyPlayerPublic;
  sales: MonopolySale[];
  nameOf: NameOf;
  onChange: (sale: MonopolySale) => void;
}> = ({ pub, me, sales, nameOf, onChange }) => {
  const { pick } = useI18n();
  return (
    <section className="velvet-panel p-3">
      {pub.debt && <p className="mb-1 text-sm font-bold text-ivory">{pick(T.youOwe(debtText(pub.debt, nameOf)))}</p>}
      <p className="mb-2 text-xs text-slate-300">{pick(T.halfPrice)}</p>
      <ul className="space-y-2">
        {ownedTiles(pub.properties, me.playerId).map((tile) => {
          const holding = pub.properties[tile.index];
          const sale = sales.find((s) => s.tile === tile.index) ?? { tile: tile.index, floors: 0, land: false };
          const less = sale.land ? { ...sale, land: false } : { ...sale, floors: sale.floors - 1 };
          const more = sale.floors < holding.floors ? { ...sale, floors: sale.floors + 1 } : { ...sale, land: true };
          const label = sale.land ? T.sellAll(saleValue(sale)) : sale.floors > 0 ? T.sellFloors(sale.floors, saleValue(sale)) : T.keep;
          const picked = sale.land || sale.floors > 0;
          return (
            <li key={tile.index} className={`flex items-center gap-2 rounded-xl border p-1.5 ${picked ? 'border-gold bg-gold/10' : 'border-white/10'}`}>
              <DeedChip tile={tile} holding={holding} className="h-7 w-7 text-xs" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{pick(tile.name)}</p>
                <p className={`text-xs ${picked ? 'text-gold-soft' : 'text-slate-400'}`}>{pick(label)}</p>
              </div>
              <button type="button" aria-label={pick(T.sellLess)} disabled={!picked} onClick={() => onChange(less)} className="btn-ghost flex h-11 w-11 items-center justify-center">
                <Minus className="h-4 w-4" />
              </button>
              <button type="button" aria-label={pick(T.sellMore)} disabled={sale.land} onClick={() => onChange(more)} className="btn-ghost flex h-11 w-11 items-center justify-center">
                <Plus className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
