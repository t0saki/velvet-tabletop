import React from 'react';
import type { LastcardPublicState } from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import type { Seats } from '../../ui/useSeats.js';
import { Card, ColorSymbol, INKS } from './cards.js';
import { ColorLight } from './motion.js';
import { T, eventText, wantedText } from './text.js';

/** The middle of the table on a phone: the card to match, what fits on it, and what just happened. */
export const Pile: React.FC<{
  pub: LastcardPublicState;
  seats: Seats;
  /** Leaves more room for a large hand. */
  small: boolean;
}> = ({ pub, seats, small }) => {
  const { pick } = useI18n();
  const { debt, color, closed } = pub;
  const last = pub.events.at(-1);
  return (
    <section className="velvet-panel relative flex items-center gap-4 overflow-hidden px-4 py-2">
      <ColorLight color={color} className="-inset-10" />
      <span
        key={pub.top}
        className={`relative block shrink-0 drop-shadow-lg ${
          small ? 'h-18 w-[3.1rem]' : 'h-29 w-20 [@media(max-height:600px)]:h-24 [@media(max-height:600px)]:w-[4.15rem]'
        }`}
        style={{ '--tilt': '-3deg', animation: 'lc-land 0.34s ease-out both' } as React.CSSProperties}
      >
        <Card card={pub.top} as={color} />
      </span>
      <div className={`relative min-w-0 flex-1 ${small ? 'space-y-0.5' : 'space-y-1.5'}`}>
        {debt ? (
          <p key={debt.amount} className="animate-card-deal flex items-center gap-2.5">
            <span className="title-display text-4xl leading-none text-rose-200">+{debt.amount}</span>
            <span className="text-sm font-bold text-rose-50">{pick(wantedText(pub))}</span>
          </p>
        ) : (
          <p key={color} className="animate-card-deal flex items-center gap-2">
            <span className="rounded-full border border-paper p-1.5 text-paper" style={{ backgroundColor: INKS[color].field }}>
              <ColorSymbol color={color} className="h-5 w-5" />
            </span>
            <span className="text-base leading-tight font-bold text-ivory max-[340px]:text-sm">{pick(wantedText(pub))}</span>
          </p>
        )}
        <p
          className={`text-sm leading-snug text-slate-100 ${small ? 'min-h-5 truncate' : 'line-clamp-2 min-h-9'}`}
          aria-live="polite"
        >
          {last && pick(eventText(last, seats.nameOf))}
        </p>
        <p className={`text-xs text-slate-300 ${small && !closed ? 'hidden' : ''}`}>
          {closed ? (
            <span className="font-bold text-rose-200">{pick(T.closedRule)}</span>
          ) : (
            <>
              {pick(T.deal(pub.deal, pub.options.deals))} · {pick(T.drawPile)} {pub.drawPile}
            </>
          )}
        </p>
      </div>
    </section>
  );
};
