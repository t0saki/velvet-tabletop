import React from 'react';
import type { LocalizedText } from '../../../shared/types/common.js';
import type { CardSuit, PlayingCard } from '../../../shared/types/texas.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Card } from './Cards.js';

const SUITS: Record<string, CardSuit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };

const hand = (text: string): PlayingCard[] =>
  text.split(' ').map((c) => ({ rank: Number(c.slice(0, -1)), suit: SUITS[c.slice(-1)] }));

/** Strongest first. */
const RANKS: Array<{ name: LocalizedText; what: LocalizedText; sample: PlayingCard[] }> = [
  { name: { zh: '皇家同花顺', en: 'Royal flush' }, what: { zh: '同花色的 A K Q J 10', en: 'A K Q J 10 of one suit' }, sample: hand('14s 13s 12s 11s 10s') },
  { name: { zh: '同花顺', en: 'Straight flush' }, what: { zh: '同花色，五张连着', en: 'Five in a row, one suit' }, sample: hand('9h 8h 7h 6h 5h') },
  { name: { zh: '四条', en: 'Four of a kind' }, what: { zh: '四张一样大', en: 'Four of the same rank' }, sample: hand('12s 12h 12d 12c 4s') },
  { name: { zh: '葫芦', en: 'Full house' }, what: { zh: '三张加一对', en: 'Three of a kind and a pair' }, sample: hand('13s 13h 13d 5c 5s') },
  { name: { zh: '同花', en: 'Flush' }, what: { zh: '五张同花色', en: 'Five of one suit' }, sample: hand('14d 11d 8d 5d 2d') },
  { name: { zh: '顺子', en: 'Straight' }, what: { zh: '五张连着，A 可以当 1', en: 'Five in a row; an ace may count as one' }, sample: hand('10s 9d 8h 7c 6s') },
  { name: { zh: '三条', en: 'Three of a kind' }, what: { zh: '三张一样大', en: 'Three of the same rank' }, sample: hand('9s 9h 9c 13d 3s') },
  { name: { zh: '两对', en: 'Two pair' }, what: { zh: '两个对子', en: 'Two different pairs' }, sample: hand('11s 11d 6h 6c 14s') },
  { name: { zh: '一对', en: 'Pair' }, what: { zh: '两张一样大', en: 'Two of the same rank' }, sample: hand('10h 10c 14d 7s 3h') },
  { name: { zh: '高牌', en: 'High card' }, what: { zh: '什么都没凑成，比最大的牌', en: 'Nothing fits; the highest card counts' }, sample: hand('14h 12s 9d 6c 3s') },
];

export const HandRanks: React.FC = () => {
  const { pick } = useI18n();
  return (
    <div className="pb-2">
      <p className="mb-3 text-sm text-slate-300">
        {pick({
          zh: '用底牌和公共牌凑出最好的五张，从大到小：',
          en: 'Make the best five from your two cards and the board. Strongest first:',
        })}
      </p>
      <ol className="space-y-2">
        {RANKS.map(({ name, what, sample }) => (
          <li key={name.en} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-ivory">{pick(name)}</div>
              <div className="text-xs text-slate-400">{pick(what)}</div>
            </div>
            <span className="flex shrink-0 gap-1">
              {sample.map((card) => (
                <Card key={`${card.rank}${card.suit}`} card={card} className="w-7" />
              ))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
