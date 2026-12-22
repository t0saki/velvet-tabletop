import React from 'react';
import { Crown } from 'lucide-react';
import {
  gdIsJoker,
  gdIsWild,
  gdRank,
  gdSuit,
  GD_BIG_JOKER,
  type GuandanCard,
  type GuandanPlacedCard,
} from '../../../shared/types/guandan.js';
import { useI18n } from '../../i18n/useI18n.js';
import { T, levelText, rankText } from './text.js';

const SUIT_PATHS = [
  // Spade, heart, club, diamond
  'M50 4C40 24 8 42 8 64c0 14 10 22 21 22 7 0 13-3 17-9-1 9-4 15-10 19h28c-6-4-9-10-10-19 4 6 10 9 17 9 11 0 21-8 21-22C92 42 60 24 50 4Z',
  'M50 94C40 78 6 58 6 32 6 17 17 8 28 8c10 0 18 6 22 16C54 14 62 8 72 8c11 0 22 9 22 24 0 26-34 46-44 62Z',
  'M50 5a20 20 0 0 0-17 31 20 20 0 1 0 12 34c-1 12-4 20-10 25h30c-6-5-9-13-10-25a20 20 0 1 0 12-34A20 20 0 0 0 50 5Z',
  'M50 3 88 50 50 97 12 50Z',
];

const Suit: React.FC<{ suit: number; className?: string }> = ({ suit, className = '' }) => (
  <svg viewBox="0 0 100 100" aria-hidden className={`shrink-0 fill-current ${className}`}>
    <path d={SUIT_PATHS[suit]} />
  </svg>
);

const isRed = (card: GuandanCard) =>
  gdIsJoker(card) ? gdRank(card) === GD_BIG_JOKER : gdSuit(card) === 1 || gdSuit(card) === 3;

/**
 * A card that fills its parent; all sizes follow the font size. The level rank is marked in gold. The corner runs along the edge
 * that stays visible: `row` when the next card covers it from below, `column` from the right.
 */
export const CardFace: React.FC<{
  card: GuandanCard;
  level: number;
  /** The rank a wild card stands for. */
  as?: number;
  corner?: 'row' | 'column';
  selected?: boolean;
  /** Only the corner is visible, so nothing else is drawn. */
  covered?: boolean;
}> = ({ card, level, as, corner = 'column', selected, covered }) => {
  const { pick, lang } = useI18n();
  const rank = gdRank(card);
  const joker = gdIsJoker(card);
  const wild = gdIsWild(card, level);
  const row = corner === 'row';
  const pip = row ? 'h-[1.25em] w-[1.25em]' : 'h-[1.45em] w-[1.45em]';
  const rankLook = [
    joker ? (lang === 'zh' ? 'text-[0.72em] leading-[1.35]' : 'text-[0.6em] leading-[1.6]') : 'tracking-[-0.06em]',
    rank === 10 ? 'text-[0.86em] leading-[1.16] tracking-[-0.12em]' : '',
    rank === level ? 'rounded-[0.2em] bg-gold/60 px-[0.1em]' : '',
  ].join(' ');
  return (
    <span
      className={`relative block h-full w-full overflow-hidden rounded-[0.35em] border font-black shadow-[0_0.1em_0.4em_rgb(0_0_0/0.45)] ${
        isRed(card) ? 'text-[#b3202e]' : 'text-[#1b2230]'
      } ${
        selected
          ? 'border-gold bg-gold-soft ring-2 ring-gold-bright'
          : 'border-[#b9ae95] bg-linear-to-br from-paper to-[#ece5d5]'
      }`}
    >
      <span
        className={`absolute top-[0.16em] left-[0.14em] flex items-center gap-[0.1em] leading-none ${row ? '' : 'w-[1.25em] flex-col'}`}
      >
        <span className={rankLook}>
          {joker && !row
            ? [...pick(rankText(rank))].map((letter, i) => (
                <span key={i} className="block text-center leading-[1.05]">
                  {letter}
                </span>
              ))
            : pick(rankText(rank))}
        </span>
        {!joker && !(wild && row) && <Suit suit={gdSuit(card)} className="h-[0.78em] w-[0.78em]" />}
        {wild && (
          <span className="flex h-[1.1em] min-w-[1.1em] items-center justify-center rounded-full bg-[#9b1c2a] text-gold-soft">
            <span className="text-[0.68em] leading-none">{as ? levelText(as) : pick(T.wildMark)}</span>
          </span>
        )}
      </span>
      {!covered && (
        <span className="absolute right-[0.25em] bottom-[0.22em]">
          {joker ? <Crown aria-hidden className={pip} /> : <Suit suit={gdSuit(card)} className={pip} />}
        </span>
      )}
    </span>
  );
};

/** Cards side by side in one row, overlapping as much as `maxWidth` asks for. Lengths in rem. */
export const CardFan: React.FC<{
  cards: readonly GuandanPlacedCard[];
  level: number;
  width: number;
  maxWidth: number;
  className?: string;
}> = ({ cards, level, width, maxWidth, className = '' }) => {
  const step = Math.min(width * 0.58, (maxWidth - width) / Math.max(1, cards.length - 1));
  return (
    <span className={`flex ${className}`} style={{ fontSize: `${width / 3}rem` }}>
      {cards.map(({ card, as }, i) => (
        <span
          key={card}
          className="block shrink-0"
          style={{ width: `${width}rem`, height: `${width * 1.42}rem`, marginLeft: i ? `${step - width}rem` : 0 }}
        >
          <CardFace card={card} level={level} as={as} />
        </span>
      ))}
    </span>
  );
};

export const CardBack: React.FC<{ className?: string; children?: React.ReactNode }> = ({ className = '', children }) => (
  <span
    className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-gold/60 bg-cover bg-center ${className}`}
    style={{ backgroundImage: 'url(/images/card-back.webp)' }}
  >
    {children}
  </span>
);
