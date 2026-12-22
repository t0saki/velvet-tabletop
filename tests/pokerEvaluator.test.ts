import { describe, expect, it } from 'vitest';
import type { PlayingCard } from '../src/shared/gameTypes.js';
import { compareEvaluatedHands, evaluateTexasHand } from '../src/shared/pokerEvaluator.js';

const c = (rank: number, suit: PlayingCard['suit']): PlayingCard => ({ rank, suit });

describe('poker evaluator', () => {
  it('evaluates all 9 hand categories including Royal Flush and A-2-3-4-5 wheel straight', () => {
    const royal = evaluateTexasHand([
      c(14, 'spades'),
      c(13, 'spades'),
      c(12, 'spades'),
      c(11, 'spades'),
      c(10, 'spades'),
      c(2, 'hearts'),
      c(3, 'clubs'),
    ]);
    expect(royal.category).toBe(8);
    expect(royal.tiebreakers).toEqual([14]);

    const quads = evaluateTexasHand([
      c(9, 'spades'),
      c(9, 'hearts'),
      c(9, 'diamonds'),
      c(9, 'clubs'),
      c(14, 'spades'),
      c(4, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(quads.category).toBe(7);

    const fullHouse = evaluateTexasHand([
      c(13, 'spades'),
      c(13, 'hearts'),
      c(13, 'diamonds'),
      c(5, 'clubs'),
      c(5, 'spades'),
      c(2, 'hearts'),
      c(7, 'clubs'),
    ]);
    expect(fullHouse.category).toBe(6);

    const flush = evaluateTexasHand([
      c(14, 'hearts'),
      c(10, 'hearts'),
      c(8, 'hearts'),
      c(5, 'hearts'),
      c(2, 'hearts'),
      c(13, 'spades'),
      c(13, 'clubs'),
    ]);
    expect(flush.category).toBe(5);

    const wheel = evaluateTexasHand([
      c(14, 'spades'),
      c(2, 'hearts'),
      c(3, 'diamonds'),
      c(4, 'clubs'),
      c(5, 'spades'),
      c(12, 'hearts'),
      c(9, 'clubs'),
    ]);
    expect(wheel.category).toBe(4);
    expect(wheel.tiebreakers[0]).toBe(5);

    const sixHighStraight = evaluateTexasHand([
      c(6, 'spades'),
      c(2, 'hearts'),
      c(3, 'diamonds'),
      c(4, 'clubs'),
      c(5, 'spades'),
      c(12, 'hearts'),
      c(9, 'clubs'),
    ]);
    expect(compareEvaluatedHands(sixHighStraight, wheel)).toBeGreaterThan(0);

    const trips = evaluateTexasHand([
      c(8, 'spades'),
      c(8, 'hearts'),
      c(8, 'clubs'),
      c(14, 'diamonds'),
      c(11, 'spades'),
      c(3, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(trips.category).toBe(3);

    const twoPair = evaluateTexasHand([
      c(12, 'spades'),
      c(12, 'hearts'),
      c(6, 'diamonds'),
      c(6, 'clubs'),
      c(14, 'spades'),
      c(3, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(twoPair.category).toBe(2);

    const onePair = evaluateTexasHand([
      c(11, 'spades'),
      c(11, 'hearts'),
      c(14, 'diamonds'),
      c(9, 'clubs'),
      c(5, 'spades'),
      c(3, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(onePair.category).toBe(1);

    const highCard = evaluateTexasHand([
      c(14, 'spades'),
      c(12, 'hearts'),
      c(10, 'diamonds'),
      c(7, 'clubs'),
      c(4, 'spades'),
      c(3, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(highCard.category).toBe(0);
  });

  it('breaks ties accurately with kickers', () => {
    const ak = evaluateTexasHand([
      c(14, 'spades'),
      c(13, 'hearts'),
      c(14, 'clubs'),
      c(9, 'diamonds'),
      c(6, 'spades'),
      c(4, 'hearts'),
      c(2, 'clubs'),
    ]);
    const aq = evaluateTexasHand([
      c(14, 'diamonds'),
      c(12, 'hearts'),
      c(14, 'clubs'),
      c(9, 'diamonds'),
      c(6, 'spades'),
      c(4, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(compareEvaluatedHands(ak, aq)).toBeGreaterThan(0);
  });

  it('returns exact bestFive 5-card subset of seven cards', () => {
    // 1) Flush beats pair of Queens: bestFive must be exact 5 hearts
    const flushOverPair = evaluateTexasHand([
      c(14, 'hearts'),
      c(12, 'spades'),
      c(13, 'hearts'),
      c(9, 'hearts'),
      c(6, 'hearts'),
      c(2, 'hearts'),
      c(12, 'clubs'),
    ]);
    expect(flushOverPair.category).toBe(5);
    expect(flushOverPair.bestFive).toHaveLength(5);
    expect(flushOverPair.bestFive.every((card) => card.suit === 'hearts')).toBe(true);
    expect(flushOverPair.bestFive.map((card) => card.rank)).toEqual([14, 13, 9, 6, 2]);

    // 2) One Pair with kickers drops unused 2d and 9c
    const pairWithKickers = evaluateTexasHand([
      c(14, 'spades'),
      c(2, 'diamonds'),
      c(14, 'hearts'),
      c(13, 'clubs'),
      c(12, 'spades'),
      c(11, 'diamonds'),
      c(9, 'clubs'),
    ]);
    expect(pairWithKickers.category).toBe(1);
    expect(pairWithKickers.bestFive).toEqual([
      c(14, 'spades'),
      c(14, 'hearts'),
      c(13, 'clubs'),
      c(12, 'spades'),
      c(11, 'diamonds'),
    ]);

    // 3) Playing the board Straight excludes low hole cards
    const playBoard = evaluateTexasHand([
      c(2, 'clubs'),
      c(3, 'diamonds'),
      c(9, 'spades'),
      c(8, 'hearts'),
      c(7, 'diamonds'),
      c(6, 'clubs'),
      c(5, 'spades'),
    ]);
    expect(playBoard.category).toBe(4);
    expect(playBoard.bestFive.map((card) => card.rank)).toEqual([9, 8, 7, 6, 5]);
  });
});
