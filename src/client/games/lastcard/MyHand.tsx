import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LastcardCard } from '../../../shared/types/lastcard.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Card } from './cards.js';
import { T, cardName } from './text.js';

const GAP = 6;
/** Fingers need this much, in CSS pixels. */
const MIN_WIDTH = 44;
const MAX_WIDTH = 84;
/** The last few cards are what everybody is waiting for. */
const MAX_WIDTH_OF_FEW = 106;
const MIN_WIDTH_OF_FEW = 66;
const FEW = 3;
const RATIO = { min: 1.08, max: 1.46 };
/**
 * The dock with one row of buttons, and some air. The hand must not change size with the dock,
 * so this is not measured. With one or two cards left there is a second row, about the call.
 */
const DOCK = 138;
const CALL_ROW = 54;
const FEWEST_COLUMNS = 4;
/** A row that is covered this far can no longer be read. */
const HIDDEN_PART = 24;

/** As large as the space between the table and the dock allows. */
function fit(cards: number, width: number, height: number) {
  if (cards <= FEW) {
    const byWidth = Math.min(MAX_WIDTH_OF_FEW, (width - GAP * (FEW - 1)) / FEW);
    const cardWidth = Math.max(MIN_WIDTH_OF_FEW, Math.min(byWidth, height / RATIO.max));
    return { columns: Math.max(1, cards), cardWidth, ratio: RATIO.max };
  }
  const most = Math.max(FEWEST_COLUMNS, Math.floor((width + GAP) / (MIN_WIDTH + GAP)));
  for (let columns = FEWEST_COLUMNS; ; columns++) {
    const cardWidth = Math.min(MAX_WIDTH, (width - GAP * (columns - 1)) / columns);
    const rows = Math.ceil(cards / columns);
    const cardHeight = (height - GAP * (rows - 1)) / Math.max(1, rows);
    if (columns < most && cardHeight < cardWidth * RATIO.min) continue;
    const ratio = Math.min(RATIO.max, Math.max(RATIO.min, cardHeight / cardWidth));
    return { columns, cardWidth, ratio };
  }
}

/** The space the hand has, and whether part of it is out of sight behind the dock. */
function useSpace(box: React.RefObject<HTMLDivElement | null>, cards: number) {
  const [space, setSpace] = useState({ width: 296, height: 200, more: false });
  const dock = cards <= 2 ? DOCK + CALL_ROW : DOCK;
  useLayoutEffect(() => {
    const measure = () => {
      if (!box.current) return;
      const width = box.current.clientWidth;
      const { top, bottom } = box.current.getBoundingClientRect();
      const height = Math.round(window.innerHeight - dock - top - window.scrollY);
      const more = bottom > window.innerHeight - dock + HIDDEN_PART;
      setSpace((now) =>
        now.width === width && now.height === height && now.more === more ? now : { width, height, more },
      );
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
    };
  });
  return space;
}

const NEW_MS = 2_600;
const NONE: ReadonlySet<LastcardCard> = new Set();

/** The cards that have just come into the hand. A hand that is new as a whole needs no marks. */
function useNewCards(hand: readonly LastcardCard[]): ReadonlySet<LastcardCard> {
  const before = useRef(hand);
  const [fresh, setFresh] = useState(NONE);
  useEffect(() => {
    const known = new Set(before.current);
    before.current = hand;
    const added = hand.filter((card) => !known.has(card));
    if (added.length > 0) setFresh(added.length < hand.length ? new Set(added) : NONE);
  }, [hand]);
  useEffect(() => {
    if (fresh.size === 0) return;
    const timer = setTimeout(() => setFresh(NONE), NEW_MS);
    return () => clearTimeout(timer);
  }, [fresh]);
  return fresh;
}

export const MyHand: React.FC<{
  hand: readonly LastcardCard[];
  raised: LastcardCard | null;
  /** The cards that may be played now, or null while there is nothing to decide. */
  playable: ReadonlySet<LastcardCard> | null;
  onTap: (card: LastcardCard) => void;
}> = ({ hand, raised, playable, onTap }) => {
  const { pick } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const space = useSpace(box, hand.length);
  const fresh = useNewCards(hand);
  const { columns, cardWidth, ratio } = fit(hand.length, space.width, space.height);
  return (
    <>
      <div
        ref={box}
        role="group"
        aria-label={pick(T.myHand)}
        className="grid justify-center select-none"
        style={{ gap: GAP, gridTemplateColumns: `repeat(${columns}, ${cardWidth}px)` }}
      >
        {hand.map((card) => (
          <CardButton
            key={card}
            card={card}
            ratio={ratio}
            raised={card === raised}
            isNew={fresh.has(card)}
            dim={playable !== null && !playable.has(card)}
            onTap={onTap}
          />
        ))}
      </div>
      {space.more && hand.length > FEW && (
        <p
          className="pointer-events-none fixed right-3 z-20"
          style={{ bottom: 'calc(var(--dock-h, 8rem) + 0.4rem)' }}
        >
          <span className="flex items-center gap-1 rounded-full border border-gold/60 bg-ink/95 px-3 py-1 text-xs font-bold text-gold-soft">
            <ChevronDown className="h-4 w-4" />
            {pick(T.cards(hand.length))}
          </span>
        </p>
      )}
    </>
  );
};

const CardButton: React.FC<{
  card: LastcardCard;
  ratio: number;
  raised: boolean;
  isNew: boolean;
  dim: boolean;
  onTap: (card: LastcardCard) => void;
}> = ({ card, ratio, raised, isNew, dim, onTap }) => {
  const { pick } = useI18n();
  return (
    <button
      type="button"
      aria-pressed={raised}
      aria-label={pick(cardName(card))}
      data-card={card}
      onClick={() => onTap(card)}
      className={`animate-card-deal relative block rounded-lg ${dim ? 'brightness-40 saturate-60' : ''}`}
      style={{ aspectRatio: `1 / ${ratio}` }}
    >
      <span
        className={`block h-full rounded-lg transition-transform duration-150 ${
          raised ? '-translate-y-1.5 scale-105 shadow-[0_0_0_3px_var(--color-gold-bright),0_10px_18px_rgb(0_0_0/0.6)]' : ''
        }`}
      >
        <Card card={card} ratio={ratio} />
      </span>
      {isNew && (
        <span className="absolute -top-1 -right-1 rounded-md border border-ink bg-gold-bright px-1.5 text-2xs font-black text-ink">
          {pick(T.justDrawn)}
        </span>
      )}
    </button>
  );
};
