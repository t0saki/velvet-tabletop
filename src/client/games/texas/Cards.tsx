import React from 'react';
import { formatRank } from '../../../shared/pokerEvaluator.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { CardSuit, PlayingCard } from '../../../shared/types/texas.js';
import { useI18n } from '../../i18n/useI18n.js';
import { T } from './text.js';

// Drawn, because some phones turn the suit characters into emoji.
const SUIT_PATHS: Record<CardSuit, string> = {
  spades: 'M50 5C62 27 92 42 92 64c0 14-10 22-21 22-7 0-13-3-17-8 1 8 4 13 10 17H36c6-4 9-9 10-17-4 5-10 8-17 8C18 86 8 78 8 64 8 42 38 27 50 5Z',
  hearts: 'M50 93C38 72 7 56 7 32 7 18 17 8 29 8c9 0 17 5 21 13C54 13 62 8 71 8c12 0 22 10 22 24 0 24-31 40-43 61Z',
  diamonds: 'M50 4 86 50 50 96 14 50Z',
  clubs: 'M50 6c12 0 21 9 21 20 0 6-2 11-6 15 3-2 6-2 9-2 12 0 21 9 21 21S86 81 74 81c-8 0-15-4-19-11 1 11 4 20 10 25H35c6-5 9-14 10-25-4 7-11 11-19 11C14 81 5 72 5 60s9-21 21-21c3 0 6 0 9 2-4-4-6-9-6-15C29 15 38 6 50 6Z',
};

const SUIT_NAMES: Record<CardSuit, LocalizedText> = {
  spades: { zh: '黑桃', en: 'spades' },
  hearts: { zh: '红桃', en: 'hearts' },
  diamonds: { zh: '方块', en: 'diamonds' },
  clubs: { zh: '梅花', en: 'clubs' },
};

const Suit: React.FC<{ suit: CardSuit; className: string }> = ({ suit, className }) => (
  <svg viewBox="0 0 100 100" aria-hidden className={`fill-current ${className}`}>
    <path d={SUIT_PATHS[suit]} />
  </svg>
);

/** Everything inside is sized by the card's width, so the same card works on a phone and a TV. */
const FRAME = '@container relative block aspect-[5/7] shrink-0 overflow-hidden rounded-[0.4em] select-none';

export const Card: React.FC<{
  card: PlayingCard;
  className?: string;
  /** Part of the winning hand, or left out of it. */
  mark?: 'best' | 'unused';
  delayMs?: number;
}> = ({ card, className = 'w-10', mark, delayMs }) => {
  const { pick } = useI18n();
  const suit = SUIT_NAMES[card.suit];
  const rank = formatRank(card.rank);
  const red = card.suit === 'hearts' || card.suit === 'diamonds';
  const look = mark === 'best' ? 'ring-[0.2em] ring-gold-bright' : mark === 'unused' ? 'brightness-50' : '';
  return (
    <span
      role="img"
      aria-label={pick({ zh: `${suit.zh} ${rank}`, en: `${rank} of ${suit.en}` })}
      className={`${FRAME} bg-paper shadow-lg transition-[filter] duration-500 ${red ? 'text-rose-700' : 'text-ink'} ${look} ${
        delayMs === undefined ? '' : 'animate-flip-in'
      } ${className}`}
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      <span
        className={`absolute top-[2cqw] left-[7cqw] title-display leading-none !tracking-tighter ${
          card.rank === 10 ? 'text-[50cqw]' : 'text-[58cqw]'
        }`}
      >
        {rank}
      </span>
      <Suit suit={card.suit} className="absolute right-[7cqw] bottom-[7cqw] w-[58cqw]" />
    </span>
  );
};

export const CardBack: React.FC<{ className?: string }> = ({ className = 'w-10' }) => (
  <img src="/images/card-back.webp" alt="" className={`${FRAME} object-cover shadow-lg ${className}`} />
);

const CardSlot: React.FC<{ className: string }> = ({ className }) => (
  <span className={`${FRAME} border border-gold/25 bg-black/20 ${className}`} />
);

const has = (cards: readonly PlayingCard[], card: PlayingCard) =>
  cards.some((c) => c.rank === card.rank && c.suit === card.suit);

export const markIn = (best: readonly PlayingCard[] | undefined, card: PlayingCard) =>
  best && (has(best, card) ? 'best' : 'unused');

/** The five places for community cards. A card animates only when it is dealt. */
export const Board: React.FC<{
  cards: PlayingCard[];
  best?: PlayingCard[];
  className: string;
  cardClass: string;
}> = ({ cards, best, className, cardClass }) => (
  <div className={className}>
    {[0, 1, 2, 3, 4].map((i) =>
      cards[i] ? (
        <Card
          key={`${cards[i].rank}${cards[i].suit}`}
          card={cards[i]}
          mark={markIn(best, cards[i])}
          delayMs={i < 3 ? i * 140 : 0}
          className={cardClass}
        />
      ) : (
        <CardSlot key={i} className={cardClass} />
      ),
    )}
  </div>
);

export const DealerButton: React.FC<{ className: string }> = ({ className }) => {
  const { pick } = useI18n();
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-paper font-black text-ink shadow ${className}`}
    >
      {pick(T.dealer)}
    </span>
  );
};
