import React from 'react';
import { Zap } from 'lucide-react';
import { KAIJU_CARDS, type KaijuCardId } from '../../../shared/types/kaiju.js';
import { useI18n } from '../../i18n/useI18n.js';
import { cardEffect, cardIcon, cardName } from './cards.js';
import { T } from './text.js';

/** The round seal of a lasting card, beside the monster that owns it. */
export const CardSeal: React.FC<{ card: KaijuCardId; className: string }> = ({ card, className }) => {
  const { pick } = useI18n();
  const Icon = cardIcon(card);
  return (
    <span
      role="img"
      aria-label={pick(cardName(card))}
      title={pick(cardName(card))}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-gold-soft ${className}`}
    >
      <Icon className="h-3/5 w-3/5" strokeWidth={2} />
    </span>
  );
};

export const Price: React.FC<{ value: number; short: boolean; className: string }> = ({ value, short, className }) => (
  <span className={`inline-flex items-center justify-center rounded-xl font-black tabular-nums ${short ? 'bg-white/10 text-slate-300' : 'bg-teal-800 text-teal-50'} ${className}`}>
    <Zap className="h-[0.8em] w-[0.8em] fill-current" strokeWidth={1.5} aria-hidden />
    {value}
  </span>
);

/** Name, kind and the one sentence of a card, for lists on the phone. A note says why it cannot be bought. */
export const CardLine: React.FC<{ card: KaijuCardId; note?: string }> = ({ card, note }) => {
  const { pick } = useI18n();
  const { lasts } = KAIJU_CARDS[card];
  return (
    <span className="min-w-0 flex-1 text-left">
      <span className="flex items-baseline gap-2">
        <span className="truncate text-sm font-bold text-ivory">{pick(cardName(card))}</span>
        {note ? (
          <span className="ml-auto shrink-0 text-2xs font-bold text-amber-200">{note}</span>
        ) : (
          <span className={`shrink-0 text-2xs ${lasts ? 'text-gold-soft' : 'text-slate-400'}`}>{pick(lasts ? T.lasts : T.once)}</span>
        )}
      </span>
      <span className="block text-xs leading-snug text-slate-200">{pick(cardEffect(card))}</span>
    </span>
  );
};
