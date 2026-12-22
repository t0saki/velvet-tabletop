import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  gdRank,
  gdSortHand,
  gdStraightFlushes,
  type GuandanCard,
} from '../../../shared/types/guandan.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { CardFace } from './cards.js';

/** Up to this many columns stay in one row. */
const ONE_ROW = 8;
const CARD_REM = { min: 2.9, max: 5 };
const FONT_REM = { min: 1.06, max: 1.35 };
/** How much of a covered card stays visible. */
const STRIP_REM = { min: 1.2, max: 2 };
/** Columns with more cards than this push them closer together. */
const FULL_STRIPS = 3;
const ROW_GAP_REM = 0.5;
const COLUMN_GAP_REM = 0.25;
const MAX_COLUMN_REM = 3.4;
/** Air between the hand and the dock. */
const BELOW_REM = 0.5;
const SWIPE_STEP_PX = 10;

export type HandOrder = 'rank' | 'flush';

interface Column {
  key: string;
  cards: GuandanCard[];
  flush: boolean;
}

function columnsOf(hand: readonly GuandanCard[], level: number, order: HandOrder): Column[] {
  const flushes = order === 'flush' ? gdStraightFlushes(hand, level) : [];
  const inFlush = new Set(flushes.flat());
  const byRank = new Map<number, GuandanCard[]>();
  for (const card of gdSortHand(hand.filter((c) => !inFlush.has(c)), level)) {
    byRank.set(gdRank(card), [...(byRank.get(gdRank(card)) ?? []), card]);
  }
  return [
    ...flushes.map((cards) => ({ key: `flush-${cards[0]}`, cards, flush: true })),
    ...[...byRank].map(([rank, cards]) => ({ key: `rank-${rank}`, cards, flush: false })),
  ];
}

/** The space between the top of the hand and the dock in rem, so that a full hand needs no scrolling. */
function useRoomForCards(box: React.RefObject<HTMLDivElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 20, height: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      if (!box.current) return;
      const root = getComputedStyle(document.documentElement);
      const px = parseFloat(root.fontSize);
      const dock = parseFloat(root.getPropertyValue('--dock-h')) || 0;
      const top = box.current.getBoundingClientRect().top + window.scrollY;
      const round = (x: number) => Math.round(x * 10) / 10;
      const width = round(box.current.clientWidth / px);
      const height = round((window.innerHeight - dock - top) / px - BELOW_REM);
      setSize((now) => (now.width === width && now.height === height ? now : { width, height }));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  return size;
}

const between = ({ min, max }: { min: number; max: number }, x: number) => Math.min(max, Math.max(min, x));

/**
 * The hand in columns of equal rank. A tap selects a card, and a swipe does the same to every
 * card it crosses: down a column for a pair or a bomb, along the columns for a straight.
 */
export const Hand: React.FC<{
  hand: readonly GuandanCard[];
  level: number;
  order: HandOrder;
  selected: ReadonlySet<GuandanCard>;
  /** Cards that just came in with the tribute. */
  fresh: ReadonlySet<GuandanCard>;
  /** During the tribute only some cards may be given. */
  allowed?: ReadonlySet<GuandanCard>;
  onSelect: (cards: readonly GuandanCard[], on: boolean) => void;
}> = ({ hand, level, order, selected, fresh, allowed, onSelect }) => {
  const swipe = useRef<{ x: number; y: number; on: boolean; seen: Set<GuandanCard> } | null>(null);
  const columns = columnsOf(hand, level, order);
  const perRow = columns.length <= ONE_ROW ? columns.length : Math.ceil(columns.length / 2);
  const rows = columns.length <= ONE_ROW ? [columns] : [columns.slice(0, perRow), columns.slice(perRow)];

  const box = useRef<HTMLDivElement>(null);
  const space = useRoomForCards(box);
  const room = space.height - ROW_GAP_REM * (rows.length - 1);
  const strips = rows.reduce(
    (sum, row) => sum + Math.min(FULL_STRIPS, Math.max(...row.map((c) => c.cards.length), 1) - 1),
    0,
  );
  const stripRem = between(STRIP_REM, (room - CARD_REM.min * rows.length) / Math.max(1, strips));
  const columnRem = Math.min(MAX_COLUMN_REM, space.width / perRow - COLUMN_GAP_REM);
  const cardRem = between(CARD_REM, (room - stripRem * strips) / rows.length);
  // A wild ten needs 2.4 em across, and corner and suit sign 2.75 em from top to bottom
  const fontRem = Math.min(between(FONT_REM, stripRem / 1.12), columnRem / 2.4, cardRem / 2.75);

  const cardAt = (x: number, y: number): GuandanCard | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-card]');
    return el ? Number(el.dataset.card) : null;
  };
  const start = (e: React.PointerEvent) => {
    const card = cardAt(e.clientX, e.clientY);
    if (card === null) return;
    const on = !selected.has(card);
    swipe.current = { x: e.clientX, y: e.clientY, on, seen: new Set([card]) };
    e.currentTarget.setPointerCapture(e.pointerId);
    soundEngine.haptic();
    onSelect([card], on);
  };
  const move = (e: React.PointerEvent) => {
    const s = swipe.current;
    if (!s) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - s.x, e.clientY - s.y) / SWIPE_STEP_PX));
    const crossed: GuandanCard[] = [];
    for (let i = 1; i <= steps; i++) {
      const card = cardAt(s.x + ((e.clientX - s.x) * i) / steps, s.y + ((e.clientY - s.y) * i) / steps);
      if (card === null || s.seen.has(card)) continue;
      s.seen.add(card);
      crossed.push(card);
    }
    s.x = e.clientX;
    s.y = e.clientY;
    if (crossed.length > 0) onSelect(crossed, s.on);
  };
  const end = () => (swipe.current = null);

  return (
    <div
      ref={box}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
      className="touch-none space-y-2 select-none"
      style={{ fontSize: `${fontRem}rem` }}
    >
      {rows.map((row, i) => (
        <div
          key={i}
          className="grid items-end justify-center gap-x-1"
          style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, ${MAX_COLUMN_REM}rem))` }}
        >
          {row.map(({ key, cards, flush }) => {
            const strip = Math.min(stripRem, (stripRem * FULL_STRIPS) / Math.max(1, cards.length - 1));
            return (
              <div key={key} className={`relative rounded-lg ${flush ? 'outline-2 outline-offset-1 outline-gold/70' : ''}`}>
                {cards.map((card, k) => {
                  const isOn = selected.has(card);
                  return (
                    <button
                      key={card}
                      type="button"
                      data-card={card}
                      aria-pressed={isOn}
                      onClick={(e) => {
                        // Taps are handled by the pointer events; this is the keyboard
                        if (e.detail === 0) onSelect([card], !isOn);
                      }}
                      className={`relative block w-full rounded-[0.35em] transition-transform ${isOn ? '-translate-y-1' : ''} ${
                        allowed && !allowed.has(card) ? 'brightness-50' : ''
                      } ${fresh.has(card) ? 'shadow-[0_0_0_2px_var(--color-emerald-400)]' : ''}`}
                      style={{ height: `${cardRem}rem`, marginTop: k ? `${strip - cardRem}rem` : 0 }}
                    >
                      <CardFace card={card} level={level} corner="row" selected={isOn} covered={k < cards.length - 1} />
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};
