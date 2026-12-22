import type { LocalizedText } from '../../shared/types/common.js';
import type { CardSuit, PlayingCard } from '../../shared/types/texas.js';
import { compareEvaluatedHands, formatRank, type EvaluatedHand } from '../../shared/pokerEvaluator.js';
import { randomInt, shuffle } from '../lib/random.js';

const SUITS: readonly CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

const FULL_DECK: readonly PlayingCard[] = SUITS.flatMap((suit) =>
  Array.from({ length: 13 }, (_, i) => ({ rank: i + 2, suit })),
);

export const newDeck = (): PlayingCard[] => shuffle(FULL_DECK);

const sameCard = (a: PlayingCard, b: PlayingCard) => a.rank === b.rank && a.suit === b.suit;

export const cardsExcept = (seen: readonly PlayingCard[]): PlayingCard[] =>
  FULL_DECK.filter((c) => !seen.some((s) => sameCard(s, c)));

// ---------------------------------------------------------------- names

const RANK_WORDS: Record<number, string> = {
  2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine',
  10: 'ten', 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace',
};
const one = (rank: number) => RANK_WORDS[rank];
const many = (rank: number) => `${RANK_WORDS[rank]}${rank === 6 ? 'es' : 's'}`;

/** How many ranks belong to the hand itself; the rest of the tiebreakers are kickers. */
const OWN_RANKS = [1, 1, 2, 1, 1, 1, 2, 1, 1];
const FLUSH = 5;

function baseName({ category, tiebreakers: [a, b] }: EvaluatedHand): LocalizedText {
  const A = formatRank(a);
  switch (category) {
    case 0:
      return { zh: `高牌 ${A}`, en: `High card ${one(a)}` };
    case 1:
      return { zh: `一对 ${A}`, en: `Pair of ${many(a)}` };
    case 2:
      return { zh: `两对 ${A} 和 ${formatRank(b)}`, en: `Two pair, ${many(a)} and ${many(b)}` };
    case 3:
      return { zh: `三条 ${A}`, en: `Three ${many(a)}` };
    case 4:
      return { zh: `顺子，${A} 最大`, en: `Straight, ${one(a)} high` };
    case 5:
      return { zh: `同花，${A} 最大`, en: `Flush, ${one(a)} high` };
    case 6:
      return { zh: `葫芦，三张 ${A} 带一对 ${formatRank(b)}`, en: `Full house, ${many(a)} over ${many(b)}` };
    case 7:
      return { zh: `四条 ${A}`, en: `Four ${many(a)}` };
    default:
      return a === 14
        ? { zh: '皇家同花顺', en: 'Royal flush' }
        : { zh: `同花顺，${A} 最大`, en: `Straight flush, ${one(a)} high` };
  }
}

/** "ace-jack-nine", for cards that are read out one after the other. */
const inARow = (ranks: readonly number[]) => ranks.map(one).join('-');

/**
 * The hand in words. Against `rivals` with nearly the same hand it names as many kickers as it
 * takes to see who is ahead, so nobody wonders why one "two pair" beats another.
 */
export function nameHand(hand: EvaluatedHand, rivals: readonly EvaluatedHand[] = []): LocalizedText {
  const own = OWN_RANKS[hand.category];
  const kickers = hand.tiebreakers.slice(own);
  let shown = hand.category >= 1 && hand.category <= 3 && kickers.length ? 1 : 0;
  for (const rival of rivals) {
    if (rival.category !== hand.category || compareEvaluatedHands(rival, hand) === 0) continue;
    const differsAt = hand.tiebreakers.findIndex((rank, i) => rank !== rival.tiebreakers[i]);
    shown = Math.max(shown, differsAt - own + 1);
  }
  const name = baseName(hand);
  if (shown <= 0) return name;
  if (hand.category === FLUSH) {
    // All five cards are the flush, so none of them is a kicker.
    const top = hand.tiebreakers.slice(0, own + shown);
    return { zh: `同花，${top.map(formatRank).join(' ')} 最大`, en: `Flush, ${inARow(top)} high` };
  }
  const named = kickers.slice(0, shown);
  return {
    zh: `${name.zh}，踢脚 ${named.map(formatRank).join('、')}`,
    en: `${name.en}, ${inARow(named)} ${named.length > 1 ? 'kickers' : 'kicker'}`,
  };
}

/** Two cards and no board yet. */
export function nameHoleCards([x, y]: readonly PlayingCard[]): LocalizedText {
  const [hi, lo] = x.rank >= y.rank ? [x, y] : [y, x];
  if (hi.rank === lo.rank) {
    return { zh: `口袋对子 ${formatRank(hi.rank)}`, en: `Pocket ${many(hi.rank)}` };
  }
  const suited = hi.suit === lo.suit;
  const word = one(hi.rank);
  return {
    zh: `${formatRank(hi.rank)} 和 ${formatRank(lo.rank)}，${suited ? '同花色' : '不同花色'}`,
    en: `${word[0].toUpperCase()}${word.slice(1)} and ${one(lo.rank)}, ${suited ? 'suited' : 'offsuit'}`,
  };
}

// ---------------------------------------------------------------- odds

const straightHigh = (mask: number): number => {
  const withLowAce = mask & (1 << 14) ? mask | 2 : mask;
  const run = withLowAce & (withLowAce << 1) & (withLowAce << 2) & (withLowAce << 3) & (withLowAce << 4);
  return run ? 31 - Math.clz32(run) : 0;
};

/** The `count` highest ranks in the mask, packed four bits each. */
function topRanks(mask: number, count: number): number {
  let packed = 0;
  let rest = mask;
  for (let i = 0; i < count; i++) {
    const rank = rest ? 31 - Math.clz32(rest) : 0;
    packed = packed * 16 + rank;
    rest &= ~(1 << rank);
  }
  return packed;
}

/**
 * Orders five to seven cards exactly like the evaluator, but as one number and a hundred times
 * faster, which is what makes playing out a few hundred boards per decision affordable.
 */
export function handScore(cards: readonly PlayingCard[]): number {
  const bySuit = { spades: 0, hearts: 0, diamonds: 0, clubs: 0 };
  let singles = 0;
  let pairs = 0;
  let trips = 0;
  let quads = 0;
  for (const { rank, suit } of cards) {
    const bit = 1 << rank;
    bySuit[suit] |= bit;
    quads |= trips & bit;
    trips |= pairs & bit;
    pairs |= singles & bit;
    singles |= bit;
  }
  const score = (category: number, ranks: number) => category * 0x100000 + ranks;

  let flush = 0;
  for (const suit of SUITS) {
    let bits = bySuit[suit];
    let n = 0;
    for (; bits; bits &= bits - 1) n++;
    if (n >= 5) flush = bySuit[suit];
  }
  if (flush) {
    const high = straightHigh(flush);
    if (high) return score(8, high);
  }
  if (quads) {
    const rank = topRanks(quads, 1);
    return score(7, rank * 16 + topRanks(singles & ~(1 << rank), 1));
  }
  const trip = topRanks(trips, 1);
  if (trip) {
    const pair = topRanks(pairs & ~(1 << trip), 1);
    if (pair) return score(6, trip * 16 + pair);
  }
  if (flush) return score(5, topRanks(flush, 5));
  const straight = straightHigh(singles);
  if (straight) return score(4, straight);
  if (trip) return score(3, trip * 256 + topRanks(singles & ~(1 << trip), 2));
  if (pairs) {
    const high = topRanks(pairs, 1);
    const low = topRanks(pairs & ~(1 << high), 1);
    if (low) {
      return score(2, high * 256 + low * 16 + topRanks(singles & ~(1 << high) & ~(1 << low), 1));
    }
    return score(1, high * 4096 + topRanks(singles & ~(1 << high), 3));
  }
  return score(0, topRanks(singles, 5));
}

/** Moves `count` random cards to the front of the pile. */
function drawToFront(pile: PlayingCard[], count: number): void {
  for (let i = 0; i < count; i++) {
    const j = i + randomInt(pile.length - i);
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
}

/** Every way to finish the board when at most two cards are missing, otherwise a sample. */
function waysToFinish(pile: PlayingCard[], missing: number): PlayingCard[][] {
  if (missing === 1) return pile.map((card) => [card]);
  if (missing === 2) return pile.flatMap((a, i) => pile.slice(i + 1).map((b) => [a, b]));
  return Array.from({ length: 400 }, () => {
    drawToFront(pile, missing);
    return pile.slice(0, missing);
  });
}

/**
 * Each face-up hand's share of the pot in percent, from cards everybody can see and with at least
 * one still to come. 0 and 100 are promises: they only appear when no card can change the result.
 */
export function winChances(hands: readonly PlayingCard[][], board: readonly PlayingCard[]): number[] {
  const missing = 5 - board.length;
  const boards = waysToFinish(cardsExcept([...board, ...hands.flat()]), missing);
  const shares = hands.map(() => 0);
  // A sample proves nothing, so then both ends stay open.
  const canLose = hands.map(() => missing > 2);
  const canWin = hands.map(() => missing > 2);
  for (const rest of boards) {
    const scores = hands.map((hand) => handScore([...hand, ...board, ...rest]));
    const best = Math.max(...scores);
    const winners = scores.filter((s) => s === best).length;
    scores.forEach((s, i) => {
      if (s === best) shares[i] += 1 / winners;
      canWin[i] ||= s === best;
      canLose[i] ||= s < best || winners > 1;
    });
  }
  return shares.map((share, i) => {
    const percent = Math.round((share / boards.length) * 100);
    return Math.min(canLose[i] ? 99 : 100, Math.max(canWin[i] ? 1 : 0, percent));
  });
}

/** How often this hand beats that many unknown hands, counting a split as its share. */
export function chanceAgainstUnknown(
  hole: readonly PlayingCard[],
  board: readonly PlayingCard[],
  opponents: number,
  trials = 120,
): number {
  const pile = cardsExcept([...hole, ...board]);
  const missing = 5 - board.length;
  let won = 0;
  for (let t = 0; t < trials; t++) {
    drawToFront(pile, missing + opponents * 2);
    const full = [...board, ...pile.slice(0, missing)];
    const mine = handScore([...hole, ...full]);
    let ties = 1;
    for (let o = 0; o < opponents && ties; o++) {
      const at = missing + o * 2;
      const theirs = handScore([pile[at], pile[at + 1], ...full]);
      if (theirs > mine) ties = 0;
      else if (theirs === mine) ties++;
    }
    if (ties) won += 1 / ties;
  }
  return won / trials;
}
