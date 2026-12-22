import type { LocalizedText } from './common.js';

// ------------------------------------------------------------------ cards

/**
 * One of the 108 cards: 0-53 is the first deck, 54-107 the second. Within a deck the suits follow
 * each other (spades, hearts, clubs, diamonds; 2 up to the ace), then the small and the big joker.
 */
export type GuandanCard = number;

export const GD_DECK_SIZE = 108;
export const GD_HAND_SIZE = 27;
export const GD_ACE = 14;
export const GD_SMALL_JOKER = 15;
export const GD_BIG_JOKER = 16;

const HEARTS = 1;
const CARDS_PER_DECK = 54;
const CARDS_PER_SUIT = 13;

/** 0 spades, 1 hearts, 2 clubs, 3 diamonds, 4 jokers. */
export const gdSuit = (card: GuandanCard): number =>
  Math.floor((card % CARDS_PER_DECK) / CARDS_PER_SUIT);

/** 2 to 14 (ace), 15 and 16 for the jokers. This is the printed rank; see gdPower for its strength. */
export function gdRank(card: GuandanCard): number {
  const index = card % CARDS_PER_DECK;
  return index >= 52 ? index - 37 : (index % CARDS_PER_SUIT) + 2;
}

export const gdIsJoker = (card: GuandanCard): boolean => gdRank(card) >= GD_SMALL_JOKER;

/** The heart of the level rank stands for any card except a joker. */
export const gdIsWild = (card: GuandanCard, level: number): boolean =>
  gdSuit(card) === HEARTS && gdRank(card) === level;

const LEVEL_POWER = 15;

/** Strength of a rank outside sequences: 2 to ace, then the level rank, then the jokers. */
export function gdPowerOfRank(rank: number, level: number): number {
  if (rank >= GD_SMALL_JOKER) return rank + 1;
  return rank === level ? LEVEL_POWER : rank;
}

export const gdPower = (card: GuandanCard, level: number): number =>
  gdPowerOfRank(gdRank(card), level);

export function gdRankOfPower(power: number, level: number): number {
  if (power === LEVEL_POWER) return level;
  return power > LEVEL_POWER ? power - 1 : power;
}

/** Strongest first; equal strength is ordered by suit. */
export const gdSortHand = (cards: readonly GuandanCard[], level: number): GuandanCard[] =>
  [...cards].sort((a, b) => gdPower(b, level) - gdPower(a, level) || gdSuit(a) - gdSuit(b) || a - b);

// ----------------------------------------------------------- combinations

export type GuandanKind =
  | 'single'
  | 'pair'
  | 'triple'
  | 'fullHouse'
  | 'straight'
  | 'tube'
  | 'plate'
  | 'bomb'
  | 'straightFlush'
  | 'jokerBomb';

/** One way to read a set of cards. */
export interface GuandanReading {
  kind: GuandanKind;
  size: number;
  /** What decides between two of a kind: the strength (gdPower), or in a sequence the top card. */
  rank: number;
}

const FIVE_CARD_BOMB = 5;
const BOMB_SIZE: Partial<Record<GuandanKind, (size: number) => number>> = {
  bomb: (size) => size,
  // Between five and six of a rank
  straightFlush: () => FIVE_CARD_BOMB + 0.5,
  jokerBomb: () => Infinity,
};

/** 0 for ordinary combinations; otherwise the larger one wins, before looking at the rank. */
export const gdBombSize = ({ kind, size }: Pick<GuandanReading, 'kind' | 'size'>): number =>
  BOMB_SIZE[kind]?.(size) ?? 0;

export function gdBeats(play: GuandanReading, table: GuandanReading | null): boolean {
  if (!table) return true;
  const mine = gdBombSize(play);
  const theirs = gdBombSize(table);
  if (mine !== theirs) return mine > theirs;
  return play.kind === table.kind && play.rank > table.rank;
}

/** The printed ranks of a run, such as [14, 2, 3] for one that starts with a low ace. */
export const gdRun = (low: number, length: number): number[] =>
  Array.from({ length }, (_, i) => (low + i === 1 ? GD_ACE : low + i));

const SEQUENCES = [
  { kind: 'straight', length: 5, each: 1 },
  { kind: 'tube', length: 3, each: 2 },
  { kind: 'plate', length: 2, each: 3 },
] as const;

/** Every combination these cards can form, the strongest first. Empty when they form none. */
export function gdReadings(cards: readonly GuandanCard[], level: number): GuandanReading[] {
  const size = cards.length;
  const wilds = cards.filter((c) => gdIsWild(c, level)).length;
  const naturals = cards.filter((c) => !gdIsWild(c, level));
  const counts = new Map<number, number>();
  for (const c of naturals) counts.set(gdRank(c), (counts.get(gdRank(c)) ?? 0) + 1);
  const ranks = [...counts.keys()];
  const jokers = naturals.filter(gdIsJoker).length;
  const found: GuandanReading[] = [];

  if (ranks.length === 0 && (size === 1 || size === 2)) {
    // Wild cards on their own are what is printed on them
    found.push({ kind: size === 1 ? 'single' : 'pair', size, rank: LEVEL_POWER });
  } else if (ranks.length === 1 && (jokers === 0 || (wilds === 0 && size <= 2))) {
    const kind = size === 1 ? 'single' : size === 2 ? 'pair' : size === 3 ? 'triple' : 'bomb';
    found.push({ kind, size, rank: gdPowerOfRank(ranks[0], level) });
  } else if (jokers === 4 && size === 4) {
    found.push({ kind: 'jokerBomb', size, rank: 0 });
  }

  if (size === 5) {
    for (const rank of ranks) {
      if (isFullHouse(rank, counts, wilds)) {
        found.push({ kind: 'fullHouse', size, rank: gdPowerOfRank(rank, level) });
      }
    }
  }

  if (jokers === 0) {
    const flush = new Set(naturals.map(gdSuit)).size === 1;
    for (const { kind, length, each } of SEQUENCES) {
      if (size !== length * each) continue;
      for (let low = 1; low + length - 1 <= GD_ACE; low++) {
        const run = gdRun(low, length);
        const fits = ranks.every((r) => run.includes(r) && counts.get(r)! <= each);
        if (!fits) continue;
        const rank = low + length - 1;
        if (kind === 'straight' && flush) found.push({ kind: 'straightFlush', size, rank });
        // One suit without a wild card can only be a straight flush
        if (kind !== 'straight' || !flush || wilds > 0) found.push({ kind, size, rank });
      }
    }
  }
  return found.sort((a, b) => gdBombSize(b) - gdBombSize(a) || b.rank - a.rank);
}

function isFullHouse(triple: number, counts: ReadonlyMap<number, number>, wilds: number): boolean {
  const inTriple = counts.get(triple) ?? 0;
  if (triple >= GD_SMALL_JOKER || inTriple > 3) return false;
  const others = [...counts].filter(([rank]) => rank !== triple);
  if (others.length > 1) return false;
  if (others.length === 0) return wilds === 2 && inTriple === 3;
  const [[pairRank, inPair]] = others;
  return inPair <= 2 && (inPair === 2 || pairRank < GD_SMALL_JOKER) && inTriple + inPair + wilds === 5;
}

/** The ways these cards can be played now, the strongest first. `table` is null when leading. */
export const gdPlayable = (
  cards: readonly GuandanCard[],
  level: number,
  table: GuandanReading | null,
): GuandanReading[] => gdReadings(cards, level).filter((r) => gdBeats(r, table));

export interface GuandanPlacedCard {
  card: GuandanCard;
  /** The rank a wild card stands for, when that is not its own. */
  as?: number;
}

/** Puts the cards of a combination in the order people lay them down, wild cards in their place. */
export function gdLayOut(
  cards: readonly GuandanCard[],
  reading: GuandanReading,
  level: number,
): GuandanPlacedCard[] {
  const wilds = cards.filter((c) => gdIsWild(c, level));
  const naturals = gdSortHand(cards.filter((c) => !gdIsWild(c, level)), level);
  return slotsOf(naturals, reading, level).map((rank) => {
    const at = naturals.findIndex((c) => gdRank(c) === rank);
    if (at >= 0) return { card: naturals.splice(at, 1)[0] };
    const card = wilds.pop()!;
    return rank === level ? { card } : { card, as: rank };
  });
}

function slotsOf(naturals: readonly GuandanCard[], { kind, size, rank }: GuandanReading, level: number): number[] {
  if (kind === 'jokerBomb') return naturals.map(gdRank);
  const sequence = SEQUENCES.find((s) => s.kind === (kind === 'straightFlush' ? 'straight' : kind));
  if (sequence) {
    const { length, each } = sequence;
    return gdRun(rank - length + 1, length).flatMap((r) => Array<number>(each).fill(r));
  }
  const main = gdRankOfPower(rank, level);
  if (kind !== 'fullHouse') return Array<number>(size).fill(main);
  const inPair = naturals.map(gdRank).find((r) => r !== main);
  const pair = inPair ?? (main !== level ? level : main === GD_ACE ? GD_ACE - 1 : GD_ACE);
  return [main, main, main, pair, pair];
}

/** Straight flushes that can be laid down side by side, using at most one wild card in each. */
export function gdStraightFlushes(hand: readonly GuandanCard[], level: number): GuandanCard[][] {
  const wilds = hand.filter((c) => gdIsWild(c, level));
  let rest = hand.filter((c) => !gdIsWild(c, level));
  const found: GuandanCard[][] = [];
  for (const missing of [0, 1]) {
    for (let low = 10; low >= 1; low--) {
      for (let suit = 0; suit < 4; suit++) {
        for (;;) {
          const cards = gdRun(low, 5).flatMap(
            (rank) => rest.find((c) => gdSuit(c) === suit && gdRank(c) === rank) ?? [],
          );
          if (cards.length !== 5 - missing || wilds.length < missing) break;
          found.push([...cards, ...wilds.splice(0, missing)]);
          rest = rest.filter((c) => !cards.includes(c));
        }
      }
    }
  }
  return found;
}

// ---------------------------------------------------------------- tribute

/** The highest card, never a wild one. Cards of equal strength leave the giver a choice of suit. */
export function gdTributeChoices(hand: readonly GuandanCard[], level: number): GuandanCard[] {
  const [best, ...others] = gdSortHand(hand.filter((c) => !gdIsWild(c, level)), level);
  return [best, ...others.filter((c) => gdPower(c, level) === gdPower(best, level))];
}

const HIGHEST_RETURN = 10;

/** Any card with a printed rank up to ten; without one, the lowest card. Weakest first. */
export function gdReturnChoices(hand: readonly GuandanCard[], level: number): GuandanCard[] {
  const upwards = gdSortHand(hand, level).reverse();
  const small = upwards.filter((c) => gdRank(c) <= HIGHEST_RETURN);
  if (small.length > 0) return small;
  return upwards.filter((c) => gdPower(c, level) === gdPower(upwards[0], level));
}

// ------------------------------------------------------------------ match

export interface GuandanOptions {
  matchLength: 'single' | 'short' | 'full';
  turnSeconds: number;
}

/** 0: first and third seat, 1: second and fourth. */
export type GuandanTeam = 0 | 1;
export const gdTeamOfSeat = (seatIndex: number): GuandanTeam => (seatIndex % 2 === 0 ? 0 : 1);

/** A team that has failed this often at level A goes back to where it started. */
export const GD_MAX_ACE_FAILURES = 3;

export type GuandanPhase = 'tribute' | 'return' | 'play' | 'deal_end' | 'game_over';

export interface GuandanPlay {
  playerId: string;
  reading: GuandanReading;
  cards: GuandanPlacedCard[];
  timedOut?: true;
}

/** What lies in front of a player in the current trick. */
export type GuandanSlot = GuandanPlay | { playerId: string; pass: true; timedOut?: true };

export interface GuandanGift {
  fromId: string;
  /** Known once every giver has put down a card. */
  toId: string | null;
  card: GuandanCard | null;
  back: GuandanCard | null;
  giveTimedOut?: true;
  backTimedOut?: true;
}

export interface GuandanTribute {
  gifts: GuandanGift[];
  /** Holders of both big jokers, who do not have to give anything. */
  refusedBy: string[];
}

export interface GuandanResult {
  /** First to last. After a double win the last two did not finish. */
  places: string[];
  team: GuandanTeam;
  gain: 1 | 2 | 3;
  before: [number, number];
  after: [number, number];
  /** This deal was played at level A by that team, and it did not get through. */
  aceFailedBy: GuandanTeam | null;
  /** ... for the last time: it starts over. */
  sentBack: boolean;
}

export interface GuandanPublicState {
  phase: GuandanPhase;
  matchLength: GuandanOptions['matchLength'];
  seatOrder: string[];
  deal: number;
  /** The level rank of this deal. */
  level: number;
  levels: [number, number];
  startLevel: number;
  /** The team whose level is being played; null in the first deal. */
  declarer: GuandanTeam | null;
  aceFailures: [number, number];
  cardsLeft: Record<string, number>;
  finishedIds: string[];
  turn: number;
  currentPlayerId: string | null;
  slots: Record<string, GuandanSlot>;
  /** Whose combination has to be beaten; null while somebody is leading. */
  topPlayerId: string | null;
  /** Leading because the partner went out with the last winning combination. */
  tookOverLead: boolean;
  /** Nobody has played in this deal yet. */
  opening: boolean;
  tribute: GuandanTribute | null;
  /** Who still has to act in the tribute, or has not confirmed the result yet. */
  pendingIds: string[];
  result: GuandanResult | null;
  /** What the others still held when the deal ended. */
  leftHands: Record<string, GuandanCard[]> | null;
  winner: GuandanTeam | null;
  points: Record<string, number> | null;
  phaseDeadline?: number;
}

export interface GuandanPrivateState {
  playerId: string;
  hand: GuandanCard[];
  /** Suggestions for this turn, the most sensible first. Empty when only passing is possible. */
  hints: GuandanCard[][];
}

export const GD_KIND_NAMES: Record<GuandanKind, LocalizedText> = {
  single: { zh: '单张', en: 'Single' },
  pair: { zh: '对子', en: 'Pair' },
  triple: { zh: '三张', en: 'Triple' },
  fullHouse: { zh: '三带二', en: 'Full house' },
  straight: { zh: '顺子', en: 'Straight' },
  tube: { zh: '三连对', en: 'Tube' },
  plate: { zh: '钢板', en: 'Plate' },
  bomb: { zh: '炸弹', en: 'Bomb' },
  straightFlush: { zh: '同花顺', en: 'Straight flush' },
  jokerBomb: { zh: '四王', en: 'Four jokers' },
};
