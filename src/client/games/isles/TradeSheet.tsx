import React, { useState } from 'react';
import {
  ISLES_MAPS,
  ISLES_RESOURCES,
  cardCount,
  exchangeRates,
  noCards,
  type IslesCards,
  type IslesMove,
  type IslesPlayerPublic,
  type IslesPublicState,
  type IslesResource,
  type IslesTerms,
} from '../../../shared/types/isles.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Sheet } from '../../ui/Sheet.js';
import { CardPicker, upTo } from './Hand.js';
import { CardList, ResourceIcon, TERRAIN_COLORS } from './look.js';
import { RESOURCE_NAMES, T } from './text.js';

/** More of one kind than this is hardly ever asked for. */
const MOST_WANTED = 4;

/** A kind cannot be on both sides: choosing it here takes it away over there. */
const without = (cards: IslesCards, other: IslesCards): IslesCards => {
  const rest = noCards();
  for (const r of ISLES_RESOURCES) rest[r] = other[r] > 0 ? 0 : cards[r];
  return rest;
};

const TermsPicker: React.FC<{
  hand: IslesCards;
  give: IslesCards;
  want: IslesCards;
  onChange: (give: IslesCards, want: IslesCards) => void;
}> = ({ hand, give, want, onChange }) => {
  const { pick } = useI18n();
  return (
    <>
      <h3 className="mb-2.5 text-sm font-bold text-gold">{pick(T.iGive)}</h3>
      <CardPicker value={give} limit={hand} showLeft onChange={(next) => onChange(next, without(want, next))} />
      <h3 className="mt-1 mb-2.5 text-sm font-bold text-gold">{pick(T.iWant)}</h3>
      <CardPicker value={want} limit={upTo(MOST_WANTED)} onChange={(next) => onChange(without(give, next), next)} />
    </>
  );
};

const Summary: React.FC<{ give: IslesCards; want: IslesCards }> = ({ give, want }) => {
  const { pick } = useI18n();
  if (cardCount(give) === 0 || cardCount(want) === 0) {
    return <p className="flex min-h-9 items-center justify-center text-sm text-slate-300">{pick(T.chooseTerms)}</p>;
  }
  return (
    <p className="flex min-h-9 flex-wrap items-center justify-center gap-1.5 text-base">
      <CardList cards={give} />
      <span className="px-1 text-gold-soft">⇄</span>
      <CardList cards={want} />
    </p>
  );
};

export const TradeSheet: React.FC<{
  pub: IslesPublicState;
  me: IslesPlayerPublic;
  hand: IslesCards;
  /** What the player was missing when they came here. */
  wanted: IslesCards;
  onMove: (move: IslesMove) => void;
  onClose: () => void;
}> = ({ pub, me, hand, wanted, onMove, onClose }) => {
  const { pick } = useI18n();
  const [tab, setTab] = useState<'players' | 'bank'>('players');
  const [terms, setTerms] = useState<IslesTerms>({ give: noCards(), want: wanted });
  const [swap, setSwap] = useState<{ give: IslesResource | null; get: IslesResource | null }>({
    give: null,
    get: ISLES_RESOURCES.find((r) => wanted[r] > 0) ?? null,
  });
  const rates = exchangeRates(ISLES_MAPS[pub.island.size], pub.island, me);
  const { give, get } = swap;
  const bankReady = give !== null && get !== null && give !== get && hand[give] >= rates[give] && pub.bank[get] > 0;
  const offerReady = cardCount(terms.give) > 0 && cardCount(terms.want) > 0 && pub.offersLeft > 0;

  return (
    <Sheet
      open
      onClose={onClose}
      title={pick(T.tradeTitle)}
      footer={
        tab === 'players' ? (
          <div className="space-y-2">
            <Summary give={terms.give} want={terms.want} />
            <button
              type="button"
              disabled={!offerReady}
              onClick={() => onMove({ type: 'offer', ...terms })}
              className="btn-gold min-h-13 w-full text-base"
            >
              {pick(T.ask)}
            </button>
            <p className="text-center text-xs text-slate-400">
              {pick(pub.offersLeft > 0 ? T.offersLeft(pub.offersLeft) : T.noOffersLeft)}
            </p>
          </div>
        ) : (
          <button
            type="button"
            disabled={!bankReady}
            onClick={() => bankReady && onMove({ type: 'bank', give, get })}
            className="btn-gold min-h-13 w-full px-2 text-base"
          >
            {bankReady ? pick(T.bankSwap(give, rates[give], get)) : pick(T.swap)}
          </button>
        )
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-white/5 p-1" role="tablist">
        {(['players', 'bank'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-11 rounded-xl text-sm font-bold ${tab === id ? 'bg-gold/25 text-gold-soft' : 'text-slate-300'}`}
          >
            {pick(id === 'players' ? T.withPlayers : T.withBank)}
          </button>
        ))}
      </div>
      {tab === 'players' ? (
        <TermsPicker hand={hand} give={terms.give} want={terms.want} onChange={(g, w) => setTerms({ give: g, want: w })} />
      ) : (
        <>
          <h3 className="mb-2 text-sm font-bold text-gold">{pick(T.bankGives)}</h3>
          <KindRow
            value={give}
            blocked={(r) => hand[r] < rates[r]}
            label={(r) => `${rates[r]} : 1`}
            onChange={(r) => setSwap({ give: r, get: get === r ? null : get })}
          />
          <h3 className="mt-4 mb-2 text-sm font-bold text-gold">{pick(T.bankTakes)}</h3>
          <KindRow
            value={get}
            blocked={(r) => pub.bank[r] === 0 || r === give}
            label={(r) => pick(RESOURCE_NAMES[r])}
            onChange={(r) => setSwap({ give, get: r })}
          />
          <p className="my-4 text-sm text-slate-300">{pick(T.bankHint)}</p>
        </>
      )}
    </Sheet>
  );
};

/** One of the five kinds. */
export const KindRow: React.FC<{
  value: IslesResource | null;
  blocked: (r: IslesResource) => boolean;
  label: (r: IslesResource) => string;
  onChange: (r: IslesResource) => void;
}> = ({ value, blocked, label, onChange }) => (
  <div className="grid grid-cols-5 gap-1.5">
    {ISLES_RESOURCES.map((r) => (
      <button
        key={r}
        type="button"
        aria-pressed={value === r}
        disabled={blocked(r)}
        onClick={() => onChange(r)}
        className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-lg border-2 text-white disabled:opacity-35 disabled:saturate-50 ${
          value === r ? 'border-gold-bright ring-2 ring-gold/60' : 'border-ink/70'
        }`}
        style={{ background: TERRAIN_COLORS[r] }}
      >
        <ResourceIcon kind={r} className="h-7 w-7" />
        <span className="text-xs leading-tight font-bold [text-shadow:0_1px_2px_rgb(0_0_0/0.9)]">{label(r)}</span>
      </button>
    ))}
  </div>
);

/** Another player's offer with changes. The sheet speaks from this player's side, the move from the asking one's. */
export const CounterSheet: React.FC<{
  offer: IslesTerms;
  hand: IslesCards;
  onMove: (move: IslesMove) => void;
  onClose: () => void;
}> = ({ offer, hand, onMove, onClose }) => {
  const { pick } = useI18n();
  const affordable = noCards();
  for (const r of ISLES_RESOURCES) affordable[r] = Math.min(hand[r], offer.want[r]);
  const [mine, setMine] = useState({ give: affordable, want: offer.give });
  const ready = cardCount(mine.give) > 0 && cardCount(mine.want) > 0;
  return (
    <Sheet
      open
      onClose={onClose}
      title={pick(T.counterTitle)}
      footer={
        <div className="space-y-2">
          <Summary give={mine.give} want={mine.want} />
          <button
            type="button"
            disabled={!ready}
            onClick={() => onMove({ type: 'counter', give: mine.want, want: mine.give })}
            className="btn-gold min-h-13 w-full text-base"
          >
            {pick(T.sendCounter)}
          </button>
        </div>
      }
    >
      <TermsPicker hand={hand} give={mine.give} want={mine.want} onChange={(give, want) => setMine({ give, want })} />
    </Sheet>
  );
};
