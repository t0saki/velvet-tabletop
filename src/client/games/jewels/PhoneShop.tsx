import React from 'react';
import { Check, Star } from 'lucide-react';
import {
  JEWELS_CARDS,
  JEWELS_LEVELS,
  JEWELS_MAX_RESERVED,
  quoteFor,
  type JewelsPlayerPublic,
  type JewelsPublicState,
} from '../../../shared/types/jewels.js';
import { useI18n } from '../../i18n/useI18n.js';
import { CardFace } from './Card.js';
import { LevelIcon } from './look.js';
import { LEVEL_NAMES, T, TOKEN_NAMES } from './text.js';
import type { Planning } from './usePlan.js';

const GRID = 'grid grid-cols-[2.1rem_repeat(4,minmax(0,1fr))] gap-1.5';
/** Square on a very short phone, so that all three rows fit above the dock. */
const CARD_SHAPE = 'aspect-[4/5] [@media(max-height:600px)]:aspect-square';

interface ShopProps {
  pub: JewelsPublicState;
  /** Undefined for guests who only watch. */
  me: JewelsPlayerPublic | undefined;
  goalId: number | null;
  planning: Planning;
}

const CardButton: React.FC<Omit<ShopProps, 'pub'> & { cardId: number }> = ({ cardId, me, goalId, planning }) => {
  const { pick } = useI18n();
  const card = JEWELS_CARDS[cardId];
  const quote = me && quoteFor(card, me);
  const affordable = quote?.short === 0;
  const selected = planning.plan.kind === 'card' && planning.plan.cardId === cardId;
  const isGoal = goalId === cardId;
  const look = selected
    ? 'ring-3 ring-ivory'
    : affordable
      ? 'ring-2 ring-gold-bright shadow-[0_0_0.9rem_rgb(231_200_91/0.65)]'
      : 'ring-1 ring-white/15';
  const label = [
    pick(T.cardLabel(pick(LEVEL_NAMES[card.level]), card.points, pick(TOKEN_NAMES[card.color]))),
    quote && pick(affordable ? T.canBuy : T.isShort(quote.short)),
    isGoal && pick(T.goalMark),
  ];
  return (
    <button
      type="button"
      disabled={!me}
      aria-pressed={selected}
      aria-label={label.filter(Boolean).join(', ')}
      onClick={() => planning.tapCard(cardId)}
      className={`animate-card-deal relative rounded-[0.6rem] ${look}`}
    >
      <CardFace
        cardId={cardId}
        lacking={affordable ? undefined : quote?.lacking}
        className={`w-full ${CARD_SHAPE}`}
        note={
          quote && (
            <span
              className={`absolute right-0 bottom-0 flex w-[32cqw] min-w-6 flex-col items-center rounded-tl-lg py-0.5 leading-none font-bold ${
                affordable ? 'bg-gold-bright text-ink' : 'bg-ink/75 text-slate-200'
              }`}
            >
              {affordable ? (
                <Check className="my-0.5 h-4 w-4" strokeWidth={3.5} />
              ) : (
                <>
                  {/* The English word is too wide for the smallest phones. */}
                  <span className="text-3xs font-normal max-[359px]:[:lang(en)_&]:hidden">{pick(T.short)}</span>
                  <span className="text-sm leading-none tabular-nums">{quote.short}</span>
                </>
              )}
            </span>
          )
        }
      />
      {isGoal && (
        <Star className="absolute top-1 left-1/2 h-4 w-4 -translate-x-1/2 fill-gold-bright text-ink" strokeWidth={1.5} />
      )}
    </button>
  );
};

/** Three rows of open cards, each with its deck at the left. */
export const PhoneShop: React.FC<ShopProps> = (props) => {
  const { pub, me, planning } = props;
  const { pick } = useI18n();
  return (
    <section className="space-y-1.5">
      {[...JEWELS_LEVELS].reverse().map((level) => {
        const selected = planning.plan.kind === 'deck' && planning.plan.level === level;
        const left = pub.deckLeft[level];
        return (
          <div key={level} className={GRID}>
            <button
              type="button"
              disabled={!me || left === 0}
              aria-pressed={selected}
              aria-label={`${pick(T.drawLabel(pick(LEVEL_NAMES[level])))}, ${pick(T.deckLeft(left))}`}
              onClick={() => planning.tapDeck(level)}
              className={`flex flex-col items-center justify-center gap-1 rounded-[0.6rem] border border-gold/35 bg-panel text-gold-soft disabled:opacity-40 ${
                selected ? 'ring-3 ring-ivory' : ''
              }`}
            >
              <LevelIcon level={level} className="h-5 w-5" />
              <span className="text-xs font-bold tabular-nums">{left}</span>
            </button>
            {pub.shop[level].map((cardId, slot) =>
              cardId === null ? (
                <span
                  key={`empty-${slot}`}
                  className={`flex items-center justify-center rounded-[0.6rem] border border-dashed border-white/15 text-3xs text-slate-400 ${CARD_SHAPE}`}
                >
                  {pick(T.empty)}
                </span>
              ) : (
                <CardButton key={cardId} {...props} cardId={cardId} />
              ),
            )}
          </div>
        );
      })}
    </section>
  );
};

export const MyReserved: React.FC<Omit<ShopProps, 'pub'> & { reserved: readonly number[] }> = ({ reserved, ...props }) => {
  const { pick } = useI18n();
  if (reserved.length === 0) return null;
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-bold text-gold">
        {pick(T.myReserved)} {reserved.length}/{JEWELS_MAX_RESERVED}
      </h3>
      <div className={GRID}>
        <span />
        {reserved.map((cardId) => (
          <CardButton key={cardId} {...props} cardId={cardId} />
        ))}
      </div>
    </section>
  );
};
