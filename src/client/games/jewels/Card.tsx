import React from 'react';
import {
  JEWELS_CARDS,
  JEWELS_COLORS,
  type JewelsCard,
  type JewelsColor,
  type JewelsLevel,
} from '../../../shared/types/jewels.js';
import { Gem, LevelIcon, colorOf } from './look.js';

const ART: Record<JewelsLevel, string> = {
  1: 'url(/images/jewels/mine.webp)',
  2: 'url(/images/jewels/workshop.webp)',
  3: 'url(/images/jewels/boutique.webp)',
};

/** The picture fades out towards the price. */
const PRICE_FADE = 'linear-gradient(90deg, rgb(0 0 0 / 0.1) 12%, black 62%)';

/** The colour of the card's gem, dark enough for ivory numbers on top. */
const bandOf = (color: JewelsColor) => `color-mix(in srgb, ${colorOf(color)} 78%, var(--color-ink))`;

/**
 * One card, for phones and the TV: everything inside is measured by the card's own width.
 * Top: its points and the gem it saves. Bottom left: the price.
 */
export const CardFace: React.FC<{
  cardId: number;
  className?: string;
  /** Gems of the price this player still lacks; the others are dimmed. */
  lacking?: readonly JewelsColor[];
  /** Something for the free corner at the bottom right. */
  note?: React.ReactNode;
}> = ({ cardId, className = '', lacking, note }) => {
  const { level, color, points, cost } = JEWELS_CARDS[cardId];
  return (
    <span className={`@container relative block overflow-hidden rounded-[0.6rem] bg-cover-ink text-left ${className}`}>
      {/* The picture covers the drawn sign; until it has loaded, or if it never does, the sign is there. */}
      <LevelIcon level={level} className="absolute right-[4cqw] bottom-[8cqw] h-[38cqw] w-[38cqw] text-ivory/20" />
      <span className="absolute inset-x-0 top-[31cqw] bottom-0" aria-hidden>
        <span
          className="absolute right-0 aspect-square h-full bg-size-[112%] bg-center opacity-55 @min-[7rem]:opacity-95"
          style={{ backgroundImage: ART[level], maskImage: PRICE_FADE }}
        />
      </span>
      <span
        className="absolute inset-x-0 top-0 flex h-[31cqw] items-center justify-between px-[6cqw]"
        style={{ background: bandOf(color) }}
      >
        <span
          className={`title-display text-[27cqw] leading-none ${color === 'pearl' ? 'text-ink' : 'text-ivory'}`}
        >
          {points > 0 && points}
        </span>
        <Gem token={color} silent className="h-[25cqw] w-[25cqw]" />
      </span>
      <span className="absolute bottom-[4cqw] left-[4cqw] grid grid-flow-col grid-rows-[repeat(2,auto)] content-end gap-[2.5cqw]">
        {JEWELS_COLORS.filter((c) => cost[c] > 0).map((c) => (
          <Gem
            key={c}
            token={c}
            count={cost[c]}
            className={`h-[29cqw] w-[29cqw] ${lacking && !lacking.includes(c) ? 'opacity-50' : ''}`}
          />
        ))}
      </span>
      {note}
    </span>
  );
};

/** A reserved card where there is no room for its price: its colour, and its points or its gem. */
export const ReservedTag: React.FC<{ card: JewelsCard; className: string }> = ({ card: { color, points }, className }) => (
  <span
    className={`flex items-center justify-center rounded-[0.4rem] border border-ivory/50 ${className}`}
    style={{ background: bandOf(color) }}
  >
    {points > 0 ? (
      <span className={`title-display text-xl leading-none ${color === 'pearl' ? 'text-ink' : 'text-ivory'}`}>{points}</span>
    ) : (
      <Gem token={color} silent className="h-3/5 w-3/5" />
    )}
  </span>
);
