import {
  GD_ACE,
  GD_BIG_JOKER,
  GD_DECK_SIZE,
  GD_SMALL_JOKER,
  gdBeats,
  gdBombSize,
  gdIsWild,
  gdPower,
  gdPowerOfRank,
  gdRank,
  gdReadings,
  gdReturnChoices,
  gdRun,
  gdStraightFlushes,
  gdSuit,
  gdTributeChoices,
  type GuandanCard,
  type GuandanKind,
  type GuandanReading,
} from '../../shared/types/guandan.js';

interface GuandanMove {
  cards: GuandanCard[];
  reading: GuandanReading;
}

/** What one seat may know: its own hand and everything that happened on the table. */
export interface GuandanKnowledge {
  hand: readonly GuandanCard[];
  level: number;
  /** Everything played in this deal so far. */
  discards: readonly GuandanCard[];
  table: {
    reading: GuandanReading;
    by: 'partner' | 'enemy';
    /** Cards of whoever leads next if nobody beats it. */
    leaderLeft: number;
  } | null;
  partnerLeft: number;
  /** Card counts of the opponents who are still in. */
  enemiesLeft: readonly number[];
  /** The opponent acting next, if that one can still answer in this trick. */
  nextEnemyLeft: number | null;
  /** The partner can still answer in this trick. */
  partnerToAct: boolean;
}

// ------------------------------------------------------------ all moves

type Pools = ReadonlyMap<number, readonly GuandanCard[]>;

/** Cards of each rank without the wild ones; those that could belong to a flush come last. */
function poolsOf(naturals: readonly GuandanCard[]): Pools {
  const neighbours = (card: GuandanCard) =>
    naturals.filter((c) => gdSuit(c) === gdSuit(card) && Math.abs(gdRank(c) - gdRank(card)) <= 4).length;
  const pools = new Map<number, GuandanCard[]>();
  for (const card of naturals) pools.set(gdRank(card), [...(pools.get(gdRank(card)) ?? []), card]);
  for (const pool of pools.values()) {
    if (pool.length > 1) pool.sort((a, b) => neighbours(a) - neighbours(b));
  }
  return pools;
}

/**
 * Everything this hand can play, one choice of cards for each result, with as few wild cards as
 * possible. Of the pairs that fit into a full house only the two cheapest are listed.
 */
export function movesOf(hand: readonly GuandanCard[], level: number): GuandanMove[] {
  const wilds = hand.filter((c) => gdIsWild(c, level));
  const pools = poolsOf(hand.filter((c) => !gdIsWild(c, level)));
  const has = (rank: number) => pools.get(rank)?.length ?? 0;
  const moves: GuandanMove[] = [];
  const add = (kind: GuandanKind, rank: number, cards: GuandanCard[]) =>
    moves.push({ cards, reading: { kind, size: cards.length, rank } });

  /** `n` cards of a rank, filled up with wild cards from `skip` on; null when that is impossible. */
  const take = (rank: number, n: number, skip = 0): GuandanCard[] | null => {
    const own = (pools.get(rank) ?? []).slice(0, n);
    const missing = n - own.length;
    if (missing === 0) return own;
    if (rank >= GD_SMALL_JOKER || missing > wilds.length - skip) return null;
    return own.length > 0 || rank === level ? [...own, ...wilds.slice(skip, skip + missing)] : null;
  };
  const wildsIn = (cards: readonly GuandanCard[]) => cards.filter((c) => gdIsWild(c, level)).length;

  for (let rank = 2; rank <= GD_BIG_JOKER; rank++) {
    const power = gdPowerOfRank(rank, level);
    const most = rank >= GD_SMALL_JOKER ? has(rank) : has(rank) + wilds.length;
    for (let n = 1; n <= most; n++) {
      const cards = take(rank, n);
      if (cards) add(n === 1 ? 'single' : n === 2 ? 'pair' : n === 3 ? 'triple' : 'bomb', power, cards);
    }
    const triple = rank < GD_SMALL_JOKER ? take(rank, 3) : null;
    if (!triple) continue;
    const pairs: { cost: number; cards: GuandanCard[] }[] = [];
    for (let other = 2; other <= GD_BIG_JOKER; other++) {
      const pair = other === rank ? null : take(other, 2, wildsIn(triple));
      if (!pair) continue;
      const cost = wildsIn(pair) * 40 + Math.max(0, has(other) - 2) * 20 + gdPowerOfRank(other, level);
      pairs.push({ cost, cards: pair });
    }
    pairs.sort((a, b) => a.cost - b.cost);
    for (const { cards } of pairs.slice(0, 2)) add('fullHouse', power, [...triple, ...cards]);
  }

  const jokers = [...(pools.get(GD_SMALL_JOKER) ?? []), ...(pools.get(GD_BIG_JOKER) ?? [])];
  if (jokers.length === 4) add('jokerBomb', 0, jokers);

  const addRuns = (kind: GuandanKind, length: number, each: number) => {
    for (let low = 1; low + length - 1 <= GD_ACE; low++) {
      const own = gdRun(low, length).map((rank) => (pools.get(rank) ?? []).slice(0, each));
      const cards = own.flat();
      const missing = length * each - cards.length;
      if (missing > wilds.length) continue;
      if (kind === 'straight' && missing === 0 && !mixSuits(cards, pools)) continue;
      add(kind, low + length - 1, [...cards, ...wilds.slice(0, missing)]);
    }
  };
  addRuns('straight', 5, 1);
  addRuns('tube', 3, 2);
  addRuns('plate', 2, 3);
  for (const { cards, top } of straightFlushesIn(pools, wilds)) add('straightFlush', top, cards);
  return moves;
}

/** Swaps one card so that the straight is no flush. False when every card is of one suit. */
function mixSuits(cards: GuandanCard[], pools: Pools): boolean {
  if (new Set(cards.map(gdSuit)).size > 1) return true;
  for (let i = 0; i < cards.length; i++) {
    const other = pools.get(gdRank(cards[i]))?.find((c) => gdSuit(c) !== gdSuit(cards[i]));
    if (other === undefined) continue;
    cards[i] = other;
    return true;
  }
  return false;
}

function straightFlushesIn(pools: Pools, wilds: readonly GuandanCard[]): { cards: GuandanCard[]; top: number }[] {
  const found: { cards: GuandanCard[]; top: number }[] = [];
  for (let low = 1; low + 4 <= GD_ACE; low++) {
    for (let suit = 0; suit < 4; suit++) {
      const own = gdRun(low, 5).flatMap((rank) => pools.get(rank)?.find((c) => gdSuit(c) === suit) ?? []);
      const missing = 5 - own.length;
      if (missing <= wilds.length) found.push({ cards: [...own, ...wilds.slice(0, missing)], top: low + 4 });
    }
  }
  return found;
}

// ------------------------------------------------------- judging a hand

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Rough chance that a combination takes the trick if nobody uses a bomb. */
function holdChance(kind: GuandanKind, rank: number): number {
  switch (kind) {
    case 'single':
      return [0.1, 0.2, 0.35, 0.6, 0.8, 0.97][rank - 12] ?? 0;
    case 'pair':
      return [0.12, 0.2, 0.32, 0.5, 0.78, 0.95, 1][rank - 11] ?? 0;
    case 'triple':
    case 'fullHouse':
      return clamp((rank - 6) / 9) * 0.9;
    case 'straight':
      return clamp((rank - 6) / 8) * 0.75;
    case 'tube':
    case 'plate':
      return 0.3 + clamp(rank / GD_ACE) * 0.5;
    default:
      return 1;
  }
}

const BOMB_WORTH = 0.5;

/** How many turns it takes to get rid of a combination, given that a strong one wins its trick. */
function turnsFor(kind: GuandanKind, rank: number, size: number): number {
  const bomb = gdBombSize({ kind, size });
  if (bomb > 0) return -BOMB_WORTH - Math.min(4, bomb - 4) * 0.12;
  const awkward = kind === 'single' || kind === 'pair' ? Math.max(0, 9 - rank) * 0.02 : 0;
  return 1 + awkward - 0.9 * holdChance(kind, rank);
}

interface Group {
  kind: GuandanKind;
  rank: number;
}

interface Plan {
  turns: number;
  groups: Group[];
}

/** turnsFor is asked thousands of times per move. The index is the rank. */
const turnTable = (kind: GuandanKind, size: number) =>
  Array.from({ length: gdPowerOfRank(GD_BIG_JOKER, 0) + 1 }, (_, rank) => turnsFor(kind, rank, size));
const TURNS = {
  single: turnTable('single', 1),
  pair: turnTable('pair', 2),
  triple: turnTable('triple', 3),
  fullHouse: turnTable('fullHouse', 5),
};

const RUNS = (
  [
    { kind: 'straight', length: 5, each: 1 },
    { kind: 'tube', length: 3, each: 2 },
    { kind: 'plate', length: 2, each: 3 },
  ] as const
).flatMap(({ kind, length, each }) =>
  Array.from({ length: GD_ACE - length + 1 }, (_, i) => {
    const top = i + length;
    return { kind, each, run: gdRun(i + 1, length), top, turns: turnsFor(kind, top, length * each) };
  }),
);
const MAX_RUNS = 3;
const MAX_FLUSHES = 5;

/** Splits a hand into as few and as strong combinations as it can find. */
function planOf(hand: readonly GuandanCard[], level: number): Plan {
  const wilds = hand.filter((c) => gdIsWild(c, level));
  const naturals = hand.filter((c) => !gdIsWild(c, level));
  const best: Plan = { turns: Infinity, groups: [] };
  const search = (flushes: readonly (readonly GuandanCard[])[]) => {
    const used = flushes.flat();
    const counts = new Array<number>(GD_BIG_JOKER + 1).fill(0);
    for (const c of naturals) if (!used.includes(c)) counts[gdRank(c)] += 1;
    splitRuns(
      {
        level,
        best,
        counts,
        wilds: wilds.filter((c) => !used.includes(c)).length,
        groups: flushes.map((cards) => ({ kind: 'straightFlush', rank: gdReadings(cards, level)[0].rank })),
      },
      0,
      flushes.length * turnsFor('straightFlush', 0, 5),
    );
  };

  search([]);
  const flushes = straightFlushesIn(poolsOf(naturals), wilds);
  const missing = ({ cards }: { cards: GuandanCard[] }) => cards.filter((c) => gdIsWild(c, level)).length;
  flushes.sort((a, b) => missing(a) - missing(b) || b.top - a.top);
  for (const { cards } of flushes.slice(0, MAX_FLUSHES)) search([cards]);
  const together = flushes.length > 1 ? gdStraightFlushes(hand, level) : [];
  if (together.length > 1) search(together);
  return best;
}

interface Search {
  level: number;
  best: Plan;
  /** What is left to split, by printed rank; restored after every branch. */
  counts: number[];
  wilds: number;
  groups: Group[];
}

function splitRuns(at: Search, from: number, turns: number): void {
  splitRanks(at, turns);
  if (at.groups.length >= MAX_RUNS) return;
  const { counts } = at;
  for (let i = from; i < RUNS.length; i++) {
    const { kind, run, top, each, turns: cost } = RUNS[i];
    let gap = -1;
    let missing = 0;
    for (const rank of run) {
      if (counts[rank] >= each) continue;
      missing += 1;
      gap = rank;
    }
    // A wild card may fill one gap in a straight; elsewhere it is worth more in a bomb
    if (missing > 1 || (missing === 1 && (kind !== 'straight' || at.wilds === 0))) continue;
    for (const rank of run) if (rank !== gap) counts[rank] -= each;
    at.wilds -= missing;
    at.groups.push({ kind, rank: top });
    splitRuns(at, i, turns + cost);
    at.groups.pop();
    at.wilds += missing;
    for (const rank of run) if (rank !== gap) counts[rank] += each;
  }
}

const RANKS = Array.from({ length: GD_ACE - 1 }, (_, i) => i + 2);

/** The end of a branch: whatever is not in a sequence is played by rank. */
function splitRanks({ counts, wilds, level, groups: runs, best }: Search, before: number): void {
  let turns = before;
  let bombs = 0;
  // Filled from weak to strong
  const singles: number[] = [];
  const pairs: number[] = [];
  const triples: number[] = [];
  const bombRanks: number[] = [];
  const sort = (rank: number) => {
    const n = counts[rank];
    if (n === 0) return;
    const power = gdPowerOfRank(rank, level);
    if (n === 1) singles.push(power);
    else if (n === 2) pairs.push(power);
    else if (n === 3) triples.push(power);
    else {
      turns += turnsFor('bomb', power, n);
      bombRanks.push(power);
      bombs += 1;
    }
  };
  for (const rank of RANKS) if (rank !== level) sort(rank);
  sort(level);
  const fourJokers = counts[GD_SMALL_JOKER] === 2 && counts[GD_BIG_JOKER] === 2;
  if (fourJokers) turns += turnsFor('jokerBomb', 0, 4);
  else {
    sort(GD_SMALL_JOKER);
    sort(GD_BIG_JOKER);
  }

  let free = wilds;
  while (free > 0 && triples.length > 0) {
    // The weakest triple gains the most from becoming a bomb
    const power = triples.shift()!;
    turns += turnsFor('bomb', power, 4);
    bombRanks.push(power);
    bombs += 1;
    free -= 1;
  }
  const levelPower = gdPowerOfRank(level, level);
  if (free > 0 && bombs > 0) turns -= 0.12 * free;
  else if (free === 2) pairs.push(levelPower);
  else if (free === 1) {
    if (singles[0] <= GD_ACE) {
      pairs.push(singles.shift()!);
      pairs.sort((a, b) => a - b);
    } else singles.push(levelPower);
  }

  const carried = Math.min(triples.length, pairs.filter((p) => p <= GD_ACE).length);
  triples.forEach((power, i) => (turns += TURNS[i < carried ? 'fullHouse' : 'triple'][power]));
  for (let i = carried; i < pairs.length; i++) turns += TURNS.pair[pairs[i]];
  for (const power of singles) turns += TURNS.single[power];
  if (turns >= best.turns) return;

  const group = (kind: GuandanKind) => (rank: number) => ({ kind, rank });
  best.turns = turns;
  best.groups = [
    ...runs,
    ...bombRanks.map(group('bomb')),
    ...(fourJokers ? [group('jokerBomb')(0)] : []),
    ...triples.map((rank, i) => group(i < carried ? 'fullHouse' : 'triple')(rank)),
    ...pairs.slice(carried).map(group('pair')),
    ...singles.map(group('single')),
  ];
}

// -------------------------------------------------------------- choosing

const without = (hand: readonly GuandanCard[], cards: readonly GuandanCard[]) =>
  hand.filter((c) => !cards.includes(c));

const isBomb = (reading: GuandanReading) => gdBombSize(reading) > 0;

/** No card that is still out can beat it, bombs aside. */
function isUnbeaten({ kind, size, rank }: GuandanReading, know: GuandanKnowledge): boolean {
  if (kind === 'straight' || kind === 'tube' || kind === 'plate') return rank === GD_ACE;
  if (isBomb({ kind, size, rank })) return true;
  const need = kind === 'fullHouse' ? 3 : size;
  const known = new Set([...know.hand, ...know.discards]);
  const out = new Map<number, number>();
  for (let card = 0; card < GD_DECK_SIZE; card++) {
    const power = gdPower(card, know.level);
    if (power > rank && !known.has(card)) out.set(power, (out.get(power) ?? 0) + 1);
  }
  return ![...out.values()].some((n) => n >= need);
}

interface Judged extends GuandanMove {
  score: number;
}

const byScore = (a: Judged, b: Judged) => b.score - a.score;

function judgeLeads(know: GuandanKnowledge): Judged[] {
  const { hand, level } = know;
  const plan = planOf(hand, level);
  const planned = new Set(plan.groups.map((g) => `${g.kind}${g.rank}`));
  const candidates = movesOf(hand, level).filter(
    ({ cards, reading }) =>
      cards.length === hand.length ||
      planned.has(`${reading.kind}${reading.rank}`) ||
      reading.kind === 'straightFlush',
  );
  return candidates
    .map((move) => {
      const { reading } = move;
      const rest = without(hand, move.cards);
      if (rest.length === 0) return { ...move, score: 100 };
      const after = planOf(rest, level);
      const sure = isUnbeaten(reading, know);
      const hold = sure ? 1 : holdChance(reading.kind, reading.rank);
      let score = plan.turns - after.turns + reading.size * 0.02;
      // Two combinations left and one of them always wins: that one first
      if (sure && after.groups.length === 1) score += 5;
      if (know.enemiesLeft.includes(reading.size)) score -= (reading.size === 1 ? 2 : 1) * (1 - hold);
      if (know.partnerLeft === reading.size && reading.size <= 2 && hand.length > 4) {
        score += 1 - hold;
      }
      return { ...move, score };
    })
    .sort(byScore);
}

const urgencyOf = (cardsLeft: number) =>
  cardsLeft <= 3 ? 0.9 : cardsLeft <= 6 ? 0.55 : cardsLeft <= 10 ? 0.3 : 0;

/** Passing scores 0. */
function judgeAnswers(know: GuandanKnowledge, table: NonNullable<GuandanKnowledge['table']>): Judged[] {
  const { hand, level } = know;
  const now = planOf(hand, level);
  const tableHold = holdChance(table.reading.kind, table.reading.rank);
  const nextMayFinish = know.nextEnemyLeft === table.reading.size;
  return movesOf(hand, level)
    .filter(({ reading }) => gdBeats(reading, table.reading))
    .map((move) => {
      const { reading } = move;
      const rest = without(hand, move.cards);
      if (rest.length === 0) return { ...move, score: 100 };
      const after = planOf(rest, level);
      const gain = now.turns - after.turns;
      const hold = isUnbeaten(reading, know) ? 1 : holdChance(reading.kind, reading.rank);
      const nearlyOut = after.groups.length <= 1 && hold === 1;
      let score = gain + 0.35 * hold - 0.3;
      if (nearlyOut) score += 2;
      if (table.by === 'partner') {
        const mayCover = !isBomb(reading) && !isBomb(table.reading) && know.partnerLeft > 5;
        if (!nearlyOut) score -= mayCover && tableHold < 0.2 && hold < 0.5 ? 0.5 : 4;
        if (nextMayFinish && !isBomb(reading)) score += 4.5 * Math.max(0, hold - tableHold);
        return { ...move, score };
      }
      const urgency = Math.max(urgencyOf(table.leaderLeft), nextMayFinish ? 0.9 : 0);
      score += urgency * (isBomb(reading) ? 1.3 : hold);
      if (know.partnerToAct && isBomb(reading) && urgency < 0.9) score -= 0.15;
      return { ...move, score };
    })
    .sort(byScore);
}

/** What an experienced player would do; null means pass. */
export function chooseGuandanMove(know: GuandanKnowledge): GuandanMove | null {
  if (!know.table) return judgeLeads(know)[0];
  const best = judgeAnswers(know, know.table)[0];
  return best && best.score > 0 ? best : null;
}

/** Every sensible way to play now, the best first and bombs after everything else. */
export function guandanHints(know: GuandanKnowledge): GuandanCard[][] {
  const judged = know.table ? judgeAnswers(know, know.table) : judgeLeads(know);
  const finishing = judged.filter((m) => m.score === 100);
  const others = judged.filter((m) => m.score !== 100);
  return [
    ...finishing,
    ...others.filter((m) => !isBomb(m.reading)),
    ...others.filter((m) => isBomb(m.reading)),
  ].map((m) => m.cards);
}

const leastMissed = (hand: readonly GuandanCard[], choices: readonly GuandanCard[], level: number) => {
  const cost = (card: GuandanCard) =>
    planOf(without(hand, [card]), level).turns + (gdIsWild(card, level) ? 2 : 0);
  return choices
    .map((card) => ({ card, cost: cost(card) }))
    .reduce((best, next) => (next.cost < best.cost ? next : best)).card;
};

export const chooseTribute = (hand: readonly GuandanCard[], level: number): GuandanCard =>
  leastMissed(hand, gdTributeChoices(hand, level), level);

export const chooseReturn = (hand: readonly GuandanCard[], level: number): GuandanCard =>
  leastMissed(hand, gdReturnChoices(hand, level), level);
