import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { movesOf } from '../src/server/data/guandanBots.js';
import {
  guandanGame as game,
  type GuandanAction,
  type GuandanState,
} from '../src/server/games/guandan.js';
import { randomInt, seedRandom, shuffle } from '../src/server/lib/random.js';
import {
  GD_DECK_SIZE,
  gdBeats,
  gdIsWild,
  gdLayOut,
  gdPlayable,
  gdPower,
  gdRank,
  gdReadings,
  gdReturnChoices,
  gdStraightFlushes,
  gdSuit,
  gdTributeChoices,
  type GuandanCard,
  type GuandanKind,
  type GuandanReading,
} from '../src/shared/types/guandan.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const NOW = 1_700_000_000_000;
const SEATS = makeSeats(4);
let restoreRandom: () => void;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  restoreRandom = seedRandom(7);
});
afterEach(() => {
  vi.useRealTimers();
  restoreRandom();
});

/** "S5 H10 jo JO": suit and rank; jo and JO are the small and the big joker. Repeats take the second deck. */
function cards(text: string): GuandanCard[] {
  const used = new Set<GuandanCard>();
  return text.split(' ').map((name) => {
    const index =
      name === 'jo' ? 52 : name === 'JO' ? 53 : 'SHCD'.indexOf(name[0]) * 13 + '2 3 4 5 6 7 8 9 10 J Q K A'.split(' ').indexOf(name.slice(1));
    const card = used.has(index) ? index + 54 : index;
    expect(used.has(card), `${name} three times`).toBe(false);
    used.add(card);
    return card;
  });
}

const kinds = (text: string, level: number) =>
  gdReadings(cards(text), level).map((r) => `${r.kind} ${r.rank}`);
const best = (text: string, level = 2) => gdReadings(cards(text), level)[0];
const beats = (a: string, b: string, level = 2) => gdBeats(best(a, level), best(b, level));

// ---------------------------------------------------------- an independent judge

interface Printed {
  rank: number;
  suit: number;
}

const STRAIGHTS = ['14,2,3,4,5', ...Array.from({ length: 9 }, (_, i) => [2, 3, 4, 5, 6].map((r) => r + i).join())];

/** What cards without any wild ones form, straight from the rule book. */
function naiveKinds(set: Printed[], level: number): string[] {
  const power = (rank: number) => (rank > 14 ? rank + 1 : rank === level ? 15 : rank);
  const ranks = set.map((c) => c.rank).sort((a, b) => a - b);
  const runs = (length: number, each: number, top: (first: number) => number) => {
    const found: number[] = [];
    for (let first = 1; first + length - 1 <= 14; first++) {
      const wanted = Array.from({ length: length * each }, (_, i) => {
        const r = first + Math.floor(i / each);
        return r === 1 ? 14 : r;
      }).sort((a, b) => a - b);
      if (wanted.join() === ranks.join()) found.push(top(first));
    }
    return found;
  };
  if (ranks.join() === '15,15,16,16') return ['jokerBomb 0'];
  if (new Set(ranks).size === 1) {
    if (ranks[0] > 14 && ranks.length > 2) return [];
    const kind = ['single', 'pair', 'triple'][ranks.length - 1] ?? 'bomb';
    return [`${kind} ${power(ranks[0])}`];
  }
  if (ranks.length === 5) {
    const [a, b, c, d, e] = ranks;
    if (a === c && d === e && c < 15) return [`fullHouse ${power(a)}`];
    if (a === b && c === e && c < 15) return [`fullHouse ${power(c)}`];
    const at = STRAIGHTS.findIndex((s) => s.split(',').map(Number).sort((x, y) => x - y).join() === ranks.join());
    if (at < 0) return [];
    const flush = new Set(set.map((x) => x.suit)).size === 1;
    return [`${flush ? 'straightFlush' : 'straight'} ${at + 5}`];
  }
  if (ranks.length === 6) {
    return [...runs(3, 2, (f) => f + 2).map((r) => `tube ${r}`), ...runs(2, 3, (f) => f + 1).map((r) => `plate ${r}`)];
  }
  return [];
}

/** Tries every card a wild one could stand for. */
function oracle(set: GuandanCard[], level: number): string[] {
  const print = (c: GuandanCard): Printed => ({ rank: gdRank(c), suit: gdSuit(c) });
  const wilds = set.filter((c) => gdIsWild(c, level)).length;
  const naturals = set.filter((c) => !gdIsWild(c, level)).map(print);
  if (naturals.length === 0) return naiveKinds(set.map(print), level);
  const any = Array.from({ length: 52 }, (_, c) => print(c));
  const fill = (n: number, from: number): Printed[][] =>
    n === 0 ? [[]] : any.slice(from).flatMap((c, i) => fill(n - 1, from + i).map((rest) => [c, ...rest]));
  const found = new Set<string>();
  for (const stand of fill(wilds, 0)) for (const k of naiveKinds([...naturals, ...stand], level)) found.add(k);
  return [...found].sort();
}

describe('combinations', () => {
  it('agrees with trying out every meaning of the wild cards', () => {
    const tally: Partial<Record<GuandanKind, number>> = {};
    for (let i = 0; i < 1_500; i++) {
      const level = 2 + randomInt(13);
      const low = 1 + randomInt(11);
      // Cards from a few neighbouring ranks, or hardly anything would ever fit
      const near = Array.from({ length: GD_DECK_SIZE }, (_, c) => c).filter((c) => {
        const rank = gdRank(c);
        if (gdIsWild(c, level)) return true;
        return (rank >= low && rank < low + (i % 5) + 1) || (low === 1 && rank === 14) || (i % 9 === 0 && rank > 14);
      });
      const pool = shuffle(i % 3 === 0 ? near.filter((c) => gdSuit(c) === i % 4 || gdIsWild(c, level)) : near);
      const wild = pool.filter((c) => gdIsWild(c, level)).slice(0, i % 25 === 0 ? 2 : i % 2);
      const set = [...wild, ...pool.filter((c) => !gdIsWild(c, level))].slice(0, 1 + randomInt(6));
      const found = gdReadings(set, level);
      expect(found.map((r) => `${r.kind} ${r.rank}`).sort(), `${set.map(gdRank)} level ${level}`).toEqual(oracle(set, level));
      for (const r of found) tally[r.kind] = (tally[r.kind] ?? 0) + 1;
    }
    for (const kind of ['single', 'pair', 'triple', 'fullHouse', 'straight', 'tube', 'plate', 'bomb', 'straightFlush'] as const) {
      expect(tally[kind], kind).toBeGreaterThan(10);
    }
  });

  it('knows the easily forgotten ones', () => {
    expect(kinds('SA H2 S3 C4 D5', 9)).toEqual(['straight 5']);
    expect(kinds('S10 HJ SQ CK DA', 9)).toEqual(['straight 14']);
    expect(kinds('SQ HK SA C2 D3', 9)).toEqual([]);
    expect(kinds('SA HA S2 C2 D3 S3', 9)).toEqual(['tube 3']);
    expect(kinds('SA HA CA C2 D2 S2', 9)).toEqual(['plate 2']);
    expect(kinds('SK HK SA CA D2 S2', 9)).toEqual([]);
    expect(kinds('jo JO', 9)).toEqual([]);
    expect(kinds('jo jo', 9)).toEqual(['pair 16']);
    expect(kinds('S5 H5 C5 jo jo', 9)).toEqual(['fullHouse 5']);
    expect(kinds('S5 H5 C5 jo JO', 9)).toEqual([]);
    expect(kinds('jo jo JO JO', 9)).toEqual(['jokerBomb 0']);
    expect(kinds('S5 H5 C5 D5 S5 H5 C5 D5', 9)).toEqual(['bomb 5']);
  });

  it('gives the level card its natural place in a sequence and its high place elsewhere', () => {
    expect(kinds('S5 C6 S7 C8 D9', 7)).toEqual(['straight 9']);
    expect(beats('S7', 'SA', 7)).toBe(true);
    expect(beats('S7 C7 D7 S3 C3', 'SA CA DA S4 C4', 7)).toBe(true);
    expect(beats('jo', 'S7', 7)).toBe(true);
  });

  it('lets the heart of the level stand for anything but a joker', () => {
    expect(kinds('H7 jo', 7)).toEqual([]);
    expect(kinds('H7 JO JO jo', 7)).toEqual([]);
    expect(kinds('H7', 7)).toEqual(['single 15']);
    expect(kinds('H7 H7', 7)).toEqual(['pair 15']);
    expect(kinds('H7 H7 SK CK DK', 7)).toEqual(['bomb 13', 'fullHouse 13']);
    expect(kinds('SK CK S8 C8 H7', 7)).toEqual(['fullHouse 13', 'fullHouse 8']);
    expect(kinds('S3 S4 S5 S6 H9', 9)).toEqual(['straightFlush 7', 'straightFlush 6', 'straight 7', 'straight 6']);
  });

  it('ranks the bombs', () => {
    const upwards = [
      'S3 C3 D3 H3', 'SA CA DA HA', 'S3 C3 D3 H3 S3', 'SA S2 S3 S4 S5', 'D10 DJ DQ DK DA',
      'S3 C3 D3 H3 S3 C3', 'S4 C4 D4 H4 S4 C4', 'S3 C3 D3 H3 S3 C3 D3', 'jo jo JO JO',
    ];
    for (let i = 1; i < upwards.length; i++) {
      expect(beats(upwards[i], upwards[i - 1], 9), upwards[i]).toBe(true);
      expect(beats(upwards[i - 1], upwards[i], 9), upwards[i]).toBe(false);
    }
    expect(beats('S3 C3 D3 H3', 'JO', 9)).toBe(true);
  });

  it('compares ordinary combinations only with their own kind', () => {
    expect(beats('SA CA', 'SK', 9)).toBe(false);
    expect(beats('S4 C4 D4 S3 C3', 'S3 C4 D5 S6 S7', 9)).toBe(false);
    expect(beats('S5 C5 D5 S6 C6 D6', 'S3 C3 S4 C4 S5 C5', 9)).toBe(false);
    expect(beats('S5', 'C5', 9)).toBe(false);
    expect(beats('S4 C4 D4 S3 C3', 'S3 C3 D3 SA CA', 9)).toBe(true);
  });

  it('puts wild cards in their place on the table', () => {
    const placed = (text: string, level: number, at = 0) => {
      const set = cards(text);
      return gdLayOut(set, gdReadings(set, level)[at], level).map(({ card, as }) => (as ? `*${as}` : gdRank(card)));
    };
    expect(placed('H9 S6 C5 D4 S3', 9)).toEqual([3, 4, 5, 6, '*7']);
    expect(placed('H9 S6 C5 D4 S3', 9, 1)).toEqual(['*2', 3, 4, 5, 6]);
    expect(placed('SA H9 C4 D5 S3', 9)).toEqual([14, '*2', 3, 4, 5]);
    expect(placed('H9 S8 S8 CK DK', 9)).toEqual([13, 13, '*13', 8, 8]);
    expect(placed('H9 H9 S6 S6 C5 D5', 9)).toEqual([5, 5, 6, 6, '*7', '*7']);
    expect(placed('H9 S8 C10 DJ S7', 9)).toEqual([7, 8, 9, 10, 11]);
  });

  it('finds the straight flushes to show, natural ones first', () => {
    const hand = cards('S3 S4 S5 S6 S7 C9 C10 CJ CQ H2 D5 D9');
    expect(gdStraightFlushes(hand, 2).map((f) => f.map((c) => gdRank(c)))).toEqual([[3, 4, 5, 6, 7], [9, 10, 11, 12, 2]]);
    expect(gdStraightFlushes(hand, 13)).toHaveLength(1);
  });
});

describe('the list of possible moves', () => {
  it('contains only real ones and misses none', () => {
    for (let i = 0; i < 60; i++) {
      const level = 2 + randomInt(13);
      const low = 2 + randomInt(9);
      const pool = Array.from({ length: GD_DECK_SIZE }, (_, c) => c).filter(
        (c) => gdIsWild(c, level) || (gdRank(c) >= low && gdRank(c) < low + 6),
      );
      const hand = [...pool.filter((c) => gdIsWild(c, level)).slice(0, i % 3), ...shuffle(pool.filter((c) => !gdIsWild(c, level)))].slice(0, 9);
      const name = (r: GuandanReading) => `${r.kind} ${r.size} ${r.rank}`;
      const listed = movesOf(hand, level);
      for (const move of listed) {
        expect(new Set(move.cards).size).toBe(move.cards.length);
        expect(gdReadings(move.cards, level).map(name)).toContain(name(move.reading));
      }
      const all = new Set<string>();
      for (let mask = 1; mask < 1 << hand.length; mask++) {
        for (const r of gdReadings(hand.filter((_, k) => mask & (1 << k)), level)) all.add(name(r));
      }
      expect([...new Set(listed.map((m) => name(m.reading)))].sort()).toEqual([...all].sort());
    }
  });
});

// ------------------------------------------------------------------ the engine

/** p1 leads, everybody holds exactly these cards. */
function table(hands: string[], over: Partial<GuandanState> = {}): GuandanState {
  const all = cards(hands.join(' '));
  let at = 0;
  const { state } = game.createInitialState(SEATS, game.defaultOptions);
  return {
    ...state,
    level: 2,
    hands: Object.fromEntries(
      hands.map((text, i) => [`p${i + 1}`, all.slice(at, (at += text.split(' ').length))]),
    ),
    currentPlayerId: 'p1',
    trick: 1,
    ...over,
  };
}

const act = (state: GuandanState, id: string, action: GuandanAction) => game.applyAction(state, id, action, SEATS);
const ok = (state: GuandanState, id: string, action: GuandanAction) => {
  const step = act(state, id, action);
  expect(step.error).toBeUndefined();
  expect(step.state).not.toBe(state);
  return step.state;
};
const find = (state: GuandanState, id: string, text: string) => {
  const hand = [...state.hands[id]];
  return cards(text).map((wanted) => {
    const i = hand.findIndex((c) => c % 54 === wanted % 54);
    expect(i, `${id} holds ${text}`).toBeGreaterThanOrEqual(0);
    return hand.splice(i, 1)[0];
  });
};
const play = (state: GuandanState, text: string, reading?: Pick<GuandanReading, 'kind' | 'rank'>) => {
  const id = state.currentPlayerId!;
  return ok(state, id, { type: 'play', turn: state.turn, cards: find(state, id, text), reading });
};
const pass = (state: GuandanState) => ok(state, state.currentPlayerId!, { type: 'pass', turn: state.turn });
const timeOut = (state: GuandanState) => game.onTick!(state, state.phaseDeadline!, SEATS)!.state;

describe('playing a trick', () => {
  it('goes round clockwise until everybody else has passed, then the winner leads', () => {
    let s = table(['S3 S4', 'S5 S6', 'S7 S8', 'S9 S10']);
    s = play(s, 'S3');
    expect(s.currentPlayerId).toBe('p2');
    s = play(s, 'S5');
    s = pass(pass(pass(s)));
    expect(s.currentPlayerId).toBe('p2');
    expect(s.topPlayerId).toBeNull();
    expect(act(s, 'p2', { type: 'pass', turn: s.turn }).error).toBeDefined();
    // Somebody who passed may come back in while the trick is alive
    s = pass(play(s, 'S6'));
    expect(s.currentPlayerId).toBe('p4');
  });

  it('hands the lead to the partner when the winner of the trick is out', () => {
    let s = table(['S9', 'S5 S6', 'S7 S8', 'S3 S4']);
    s = play(s, 'S9');
    expect(s.finishedIds).toEqual(['p1']);
    s = pass(pass(pass(s)));
    expect(s.currentPlayerId).toBe('p3');
    expect(s.tookOverLead).toBe(true);
    expect(play(s, 'S7').currentPlayerId).toBe('p4');
  });

  it('does not hand over the lead when somebody beats the last card of the finisher', () => {
    let s = table(['S9', 'S5 S10', 'S7 S8', 'S3 S4']);
    s = play(play(s, 'S9'), 'S10');
    s = pass(pass(s));
    expect(s.currentPlayerId).toBe('p2');
    expect(s.tookOverLead).toBe(false);
  });

  it('takes the reading the player chose, and the strongest one without a choice', () => {
    const s = table(['H2 SK CK S8 C8 S3', 'S5 S6', 'S7 S9', 'S10 S4']);
    const low = play(s, 'H2 SK CK S8 C8', { kind: 'fullHouse', rank: 8 });
    expect(low.slots.p1).toMatchObject({ reading: { kind: 'fullHouse', rank: 8 } });
    expect(play(s, 'H2 SK CK S8 C8').slots.p1).toMatchObject({ reading: { rank: 13 } });
  });

  it('resolves wild cards to a reading that beats the table', () => {
    // 3 4 5 6 and a wild card: only as 3-7 is it higher than 2-6
    const s = play(table(['D2 C3 D4 C5 D6 S9', 'H2 S3 C4 D5 C6 S10', 'S7', 'S8']), 'D2 C3 D4 C5 D6');
    expect(gdPlayable(find(s, 'p2', 'H2 S3 C4 D5 C6'), 2, { kind: 'straight', size: 5, rank: 6 })).toEqual([
      { kind: 'straight', size: 5, rank: 7 },
    ]);
    const low = act(s, 'p2', { type: 'play', turn: s.turn, cards: find(s, 'p2', 'H2 S3 C4 D5 C6'), reading: { kind: 'straight', rank: 6 } });
    expect(low.error).toBeDefined();
    expect(play(s, 'H2 S3 C4 D5 C6').slots.p2).toMatchObject({ reading: { rank: 7 } });
  });

  it('ignores late and repeated taps', () => {
    const s = table(['S3 S4', 'S5 S6', 'S7 S8', 'S9 S10']);
    const action: GuandanAction = { type: 'play', turn: s.turn, cards: find(s, 'p1', 'S3') };
    const next = ok(s, 'p1', action);
    expect(act(next, 'p1', action)).toEqual({ state: next });
    expect(act(next, 'p1', { type: 'pass', turn: s.turn })).toEqual({ state: next });
  });

  it('passes for somebody who is away, and leads with the lowest card', () => {
    const s = timeOut(table(['SK S4', 'S5 S6', 'S7 S8', 'S9 S10']));
    expect(s.slots.p1).toMatchObject({ reading: { kind: 'single', rank: 4 }, timedOut: true });
    expect(timeOut(s).slots.p2).toEqual({ playerId: 'p2', pass: true, timedOut: true });
  });
});

describe('the end of a deal', () => {
  /** Lets the players go out in this order; whoever is not named keeps cards. */
  function finish(order: string[], over: Partial<GuandanState> = {}) {
    const ranks = ['S3', 'S4', 'S5'];
    const hands = SEATS.map(({ id }) => (order.includes(id) ? ranks[order.indexOf(id)] : 'D6 D7'));
    let s = table(hands, { currentPlayerId: order[0], ...over });
    for (let i = 0; i < 20 && s.phase === 'play'; i++) {
      const id = s.currentPlayerId!;
      const next = order.find((o) => !s.finishedIds.includes(o));
      s = id === next ? play(s, ranks[order.indexOf(id)]) : pass(s);
    }
    return s;
  }

  it('gives three, two or one level, depending on the partner', () => {
    const levels: [number, number] = [5, 8];
    expect(finish(['p1', 'p3'], { levels }).result).toMatchObject({ gain: 3, team: 0, after: [8, 8] });
    expect(finish(['p1', 'p2', 'p3'], { levels }).result).toMatchObject({ gain: 2, team: 0, after: [7, 8] });
    expect(finish(['p2', 'p1', 'p3'], { levels }).result).toMatchObject({
      gain: 1, team: 1, after: [5, 9], places: ['p2', 'p1', 'p3', 'p4'],
    });
  });

  it('plays the next deal at the level of the winners', () => {
    let s = finish(['p2', 'p4'], { levels: [5, 8] });
    expect(s.phase).toBe('deal_end');
    for (const { id } of SEATS) s = ok(s, id, { type: 'continue' });
    expect(s).toMatchObject({ deal: 2, level: 11, declarer: 1 });
    expect(Object.values(s.hands).map((h) => h.length)).toEqual([27, 27, 27, 27]);
  });

  it('stops at the ace on the way up', () => {
    expect(finish(['p1', 'p3'], { levels: [13, 8] }).result!.after).toEqual([14, 8]);
    expect(finish(['p1', 'p3'], { levels: [13, 8] }).phase).toBe('deal_end');
  });

  const atAce = { levels: [14, 9] as [number, number], level: 14, declarer: 0 as const };

  it('wins the match at the ace with the partner second or third', () => {
    for (const order of [['p1', 'p3'], ['p3', 'p2', 'p1']]) {
      expect(finish(order, atAce)).toMatchObject({
        phase: 'game_over', winner: 0, points: { p1: 3, p3: 3 }, result: { aceFailedBy: null },
      });
    }
  });

  it('does not win at the ace with the partner last, or on a deal at the level of the others', () => {
    expect(finish(['p1', 'p2', 'p4'], atAce)).toMatchObject({
      phase: 'deal_end', levels: [14, 9], aceFailures: [1, 0], declarer: 0, result: { gain: 1, aceFailedBy: 0 },
    });
    expect(finish(['p1', 'p3'], { ...atAce, level: 9, declarer: 1 })).toMatchObject({
      phase: 'deal_end', levels: [14, 9], aceFailures: [0, 0], declarer: 0,
    });
  });

  it('sends a team back to the start after the third failure at the ace', () => {
    const second = finish(['p2', 'p4'], { ...atAce, aceFailures: [1, 0] });
    expect(second).toMatchObject({ levels: [14, 12], aceFailures: [2, 0], result: { sentBack: false } });
    const third = finish(['p2', 'p4'], { ...atAce, aceFailures: [2, 0] });
    expect(third).toMatchObject({ levels: [10, 12], aceFailures: [0, 0], result: { sentBack: true, aceFailedBy: 0 } });
  });

  it('ends a one-deal match at once and scores the levels', () => {
    const single = { options: { matchLength: 'single' as const, turnSeconds: 45 } };
    expect(finish(['p2', 'p1', 'p4'], single)).toMatchObject({ phase: 'game_over', winner: 1, points: { p2: 2, p4: 2 } });
  });

  it('goes on by itself when nobody taps continue', () => {
    expect(timeOut(finish(['p1', 'p3']))).toMatchObject({ deal: 2 });
  });
});

const bigJokers = (hand: GuandanCard[]) => hand.filter((c) => gdRank(c) === 16).length;
const top = (hand: GuandanCard[]) => gdPower(gdTributeChoices(hand, 5)[0], 5);

/** Deals after a deal that ended like this until the hands fit, at level 5. */
function dealUntil(places: string[], fits: (hands: Record<string, GuandanCard[]>) => boolean): GuandanState {
  const before: GuandanState = {
    ...table(['S3', 'S4', 'S6', 'S7']),
    phase: 'deal_end',
    lastPlaces: places,
    levels: [5, 5],
    declarer: 0,
    phaseDeadline: NOW,
  };
  for (let i = 0; i < 2_000; i++) {
    const s = timeOut(before);
    if (fits(s.hands)) return s;
  }
  throw new Error('no such deal');
}
const noRefusal = (...givers: string[]) => (hands: Record<string, GuandanCard[]>) =>
  givers.reduce((n, id) => n + bigJokers(hands[id]), 0) < 2;

describe('tribute', () => {
  it('lets the last player give the highest card, but never the wild one', () => {
    let s = dealUntil(['p1', 'p2', 'p3', 'p4'], ({ p4 }) => top(p4) <= 14 && p4.some((c) => gdIsWild(c, 5)));
    expect(s).toMatchObject({ phase: 'tribute', pendingIds: ['p4'] });
    const [highest] = gdTributeChoices(s.hands.p4, 5);
    const wild = s.hands.p4.find((c) => gdIsWild(c, 5))!;
    expect(act(s, 'p4', { type: 'give', card: wild }).error).toBeDefined();
    expect(act(s, 'p4', { type: 'give', card: s.hands.p4.at(-1)! }).error).toBeDefined();
    expect(act(s, 'p1', { type: 'give', card: s.hands.p1[0] })).toEqual({ state: s });

    s = ok(s, 'p4', { type: 'give', card: highest });
    expect(s).toMatchObject({ phase: 'return', pendingIds: ['p1'] });
    expect(s.hands.p1).toContain(highest);
    const tooHigh = s.hands.p1.find((c) => gdRank(c) > 10)!;
    expect(act(s, 'p1', { type: 'giveBack', card: tooHigh }).error).toBeDefined();

    const back = s.hands.p1.find((c) => gdRank(c) <= 10)!;
    s = ok(s, 'p1', { type: 'giveBack', card: back });
    expect(s.hands.p4).toContain(back);
    expect(s).toMatchObject({ phase: 'play', currentPlayerId: 'p4', topPlayerId: null });
    expect(Object.values(s.hands).map((h) => h.length)).toEqual([27, 27, 27, 27]);
  });

  it('counts the other level cards above an ace', () => {
    expect(gdTributeChoices(cards('H5 S5 D5 SA'), 5)).toEqual(cards('S5 D5'));
  });

  it('gives the higher card of two losers to the first place, whose giver then leads', () => {
    let s = dealUntil(['p1', 'p3', 'p2', 'p4'], (h) => noRefusal('p2', 'p4')(h) && top(h.p4) > top(h.p2));
    expect(s.pendingIds).toEqual(['p2', 'p4']);
    const lower = gdTributeChoices(s.hands.p2, 5)[0];
    const higher = gdTributeChoices(s.hands.p4, 5)[0];
    s = ok(s, 'p2', { type: 'give', card: lower });
    expect(game.projectPublic(s).tribute!.gifts.map((g) => g.card)).toEqual([null, null]);
    s = ok(s, 'p4', { type: 'give', card: higher });
    expect(s.hands.p1).toContain(higher);
    expect(s.hands.p3).toContain(lower);
    const back = s.hands.p3.find((c) => gdRank(c) <= 10)!;
    s = ok(s, 'p3', { type: 'giveBack', card: back });
    expect(s.hands.p2).toContain(back);
    s = ok(s, 'p1', { type: 'giveBack', card: gdReturnChoices(s.hands.p1, 5)[0] });
    expect(s).toMatchObject({ phase: 'play', currentPlayerId: 'p4' });
  });

  it('settles equal cards clockwise from the first place', () => {
    let s = dealUntil(['p3', 'p1', 'p2', 'p4'], (h) => noRefusal('p2', 'p4')(h) && top(h.p4) === top(h.p2));
    for (const id of ['p2', 'p4']) s = ok(s, id, { type: 'give', card: gdTributeChoices(s.hands[id], 5)[0] });
    // From p3 the next one round the table is p4
    expect(s.tribute!.gifts).toMatchObject([{ fromId: 'p4', toId: 'p3' }, { fromId: 'p2', toId: 'p1' }]);
  });

  it('is refused with both big jokers, alone or together', () => {
    const alone = dealUntil(['p1', 'p2', 'p3', 'p4'], ({ p4 }) => bigJokers(p4) === 2);
    expect(alone).toMatchObject({
      phase: 'play', currentPlayerId: 'p1', tribute: { gifts: [], refusedBy: ['p4'] },
    });
    const shared = (h: Record<string, GuandanCard[]>) => bigJokers(h.p2) === 1 && bigJokers(h.p4) === 1;
    expect(dealUntil(['p1', 'p3', 'p2', 'p4'], shared)).toMatchObject({
      phase: 'play', currentPlayerId: 'p1', tribute: { refusedBy: ['p2', 'p4'] },
    });
    // Without a double win p2 owes nothing, so its joker does not help p4
    expect(dealUntil(['p1', 'p2', 'p3', 'p4'], shared)).toMatchObject({ phase: 'tribute', pendingIds: ['p4'] });
  });

  it('lets a hand without small cards return its lowest', () => {
    expect(gdReturnChoices(cards('SJ CJ SA jo'), 5).map(gdRank)).toEqual([11, 11]);
    expect(gdReturnChoices(cards('SA SK SJ'), 11).map(gdRank)).toEqual([13]);
  });

  it('goes on without a player who is away', () => {
    const s = timeOut(timeOut(dealUntil(['p1', 'p3', 'p2', 'p4'], noRefusal('p2', 'p4'))));
    expect(s.phase).toBe('play');
    expect(s.currentPlayerId).toBe(s.tribute!.gifts[0].fromId);
    for (const gift of s.tribute!.gifts) expect(gift).toMatchObject({ giveTimedOut: true, backTimedOut: true });
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, -1, 1.5, NaN, Infinity, '3', 'x', {}, [], [[]], true, 10_000];

  function refusesAll(state: GuandanState, id: string, actions: unknown[]) {
    const before = JSON.stringify(state);
    for (const action of actions) {
      const step = act(state, id, action as GuandanAction);
      expect(step.state, JSON.stringify(action)).toBe(state);
    }
    expect(JSON.stringify(state)).toBe(before);
  }

  it('leaves the state alone, whatever a phone sends', () => {
    const s = table(['S3 C3 S4', 'S5 S6', 'S7 S8', 'S9 S10']);
    const { turn } = s;
    const [three, other] = s.hands.p1;
    refusesAll(s, 'p1', [
      ...junk.map((cards) => ({ type: 'play', turn, cards })),
      ...junk.map((card) => ({ type: 'play', turn, cards: [card] })),
      ...junk.map((t) => ({ type: 'play', turn: t, cards: [three] })),
      ...junk.filter((r) => r).map((reading) => ({ type: 'play', turn, cards: [three], reading })),
      ...junk.map((t) => ({ type: 'pass', turn: t })),
      ...junk.map((type) => ({ type })),
      { type: 'play', turn, cards: [three, three] },
      { type: 'play', turn, cards: [three, s.hands.p1[2]] },
      { type: 'play', turn, cards: [s.hands.p2[0]] },
      { type: 'play', turn, cards: [three, other], reading: { kind: 'bomb', rank: 3 } },
      { type: 'pass', turn },
      { type: 'give', card: three },
      { type: 'giveBack', card: three },
      { type: 'continue' },
    ]);
    refusesAll(s, 'p2', [{ type: 'play', turn, cards: [s.hands.p2[0]] }, { type: 'pass', turn }]);
    refusesAll(s, 'stranger', [{ type: 'play', turn, cards: [three] }, { type: 'continue' }]);
  });

  it('also during the tribute', () => {
    const base = dealUntil(['p1', 'p2', 'p3', 'p4'], noRefusal('p4'));
    refusesAll(base, 'p4', [
      ...junk.map((card) => ({ type: 'give', card })),
      { type: 'give', card: base.hands.p1[0] },
      { type: 'giveBack', card: base.hands.p4[0] },
      { type: 'play', turn: base.turn, cards: [base.hands.p4[0]] },
    ]);
    const returning = timeOut(base);
    refusesAll(returning, 'p1', junk.map((card) => ({ type: 'giveBack', card })));
    refusesAll(returning, 'p4', [{ type: 'giveBack', card: returning.hands.p4.at(-1) }]);
  });
});

describe('whole matches', () => {
  const allCards = Array.from({ length: GD_DECK_SIZE }, (_, c) => c);

  function checkState(s: GuandanState) {
    const everywhere = [...Object.values(s.hands).flat(), ...s.discards].sort((a, b) => a - b);
    expect(everywhere.join()).toBe(allCards.join());
    if (s.turn % 20 === 0) expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    if (s.phase === 'play') {
      expect(s.hands[s.currentPlayerId!].length).toBeGreaterThan(0);
      expect(s.currentPlayerId).not.toBe(s.topPlayerId);
    }
    if (s.phase !== 'game_over') expect(s.phaseDeadline).toBeGreaterThan(0);
    for (const level of s.levels) {
      expect(level).toBeGreaterThanOrEqual(s.startLevel);
      expect(level).toBeLessThanOrEqual(14);
    }
  }

  /** Whatever is public must stay the same when the hidden cards change hands. */
  function checkSecrets(s: GuandanState) {
    if (s.phase === 'deal_end' || s.phase === 'game_over') return;
    const reversed = Object.fromEntries(
      Object.entries(s.hands).map(([id, hand]) => [id, hand.map((c) => allCards.length - 1 - c)]),
    );
    const swapped = { ...s, hands: reversed };
    expect(JSON.stringify(game.projectPublic(swapped))).toBe(JSON.stringify(game.projectPublic(s)));
    // Neither may the hand and the hints of the player to move, when the others swap cards
    const me = s.currentPlayerId ?? 'p1';
    const others = s.seatOrder.filter((id) => id !== me);
    const pool = others.flatMap((id) => s.hands[id]).reverse();
    const mixed = Object.fromEntries(others.map((id) => [id, pool.splice(0, s.hands[id].length)]));
    const elsewhere = { ...s, hands: { ...mixed, [me]: s.hands[me] } };
    expect(game.projectPrivate(elsewhere, me)).toEqual(game.projectPrivate(s, me));
    if (s.phase === 'tribute') expect(game.projectPublic(s).tribute!.gifts.every((g) => g.card === null)).toBe(true);
  }

  it.each([
    ['single', 1], ['single', 2], ['single', 3], ['short', 3], ['short', 4], ['full', 2],
  ] as const)('%s with four AI players, seed %i', (matchLength, seed) => {
    const { state, scores } = simulate(game, {
      players: 4,
      seed,
      options: { matchLength },
      onStep: (s) => {
        checkState(s);
        if (s.turn % 5 === 0 || s.phase !== 'play') checkSecrets(s);
      },
    });
    const winners = state.seatOrder.filter((_, i) => i % 2 === state.winner);
    expect(Object.keys(scores)).toEqual(winners);
    expect(new Set(Object.values(scores)).size).toBe(1);
    if (matchLength === 'single') expect(state.deal).toBe(1);
    else {
      expect(state.levels[state.winner!]).toBe(14);
      expect(state.result!.gain).toBeGreaterThan(1);
    }
    expect(game.projectPublic(state).leftHands).toEqual(state.hands);
    // A full match is a long simulation, and the machine may be busy.
  }, 30_000);

  it('is carried by the clock when people put their phones down', () => {
    const some = simulate(game, {
      players: 4, seed: 3, options: { matchLength: 'single' }, absent: ['p1', 'p2'], onStep: checkState,
    });
    expect(some.state.phase).toBe('game_over');
    const nobody = simulate(game, { players: 4, seed: 3, absent: SEATS.map((s) => s.id), onStep: checkState });
    expect(nobody.state.phase).toBe('game_over');
    expect(nobody.state.deal).toBeGreaterThan(1);
  });
});

describe('the AI', () => {
  const move = (s: GuandanState) => game.computeBotAction({ ...s, phaseDeadline: NOW }, s.currentPlayerId!, SEATS);
  const played = (s: GuandanState) => {
    const action = move(s);
    return action?.type === 'play' ? action.cards.map(gdRank).sort((a, b) => a - b) : action?.type;
  };

  it('does not take a trick from its partner without need', () => {
    const s = pass(play(table(['SK S4 S6 D9 C9 H8', 'S5 S6', 'SA CA DA HA S9 C10', 'S9 S10']), 'SK'));
    expect(played(s)).toBe('pass');
  });

  it('saves its bomb early in the deal and uses it against somebody who is nearly out', () => {
    const long = 'S9 S10 SJ C9 C10 CJ D7 D8 S6 C6 D6 H8';
    const bomb = 'S4 C4 D4 H4 C5 D7 C8 S10 CQ D3 C3';
    expect(played(play(table([`SA ${long}`, bomb, 'S7 H9 H10 HJ HQ HK DJ DQ DK', 'S8 D5 D9']), 'SA'))).toBe('pass');
    expect(played(play(table(['SA S9 S9', bomb, 'S7 D3', 'S8 D5 D9']), 'SA'))).toEqual([4, 4, 4, 4]);
  });

  it('counts the cards of the one who takes over the lead, not of the opponent who just went out', () => {
    const bomb = 'S4 C4 D4 H4 C5 D7 C8 S10 CQ D3 C3';
    const long = 'S9 S10 SJ C9 C10 CJ D9 D8 S6 C6 D6 H8';
    const against = (partnerOfFinisher: string) =>
      played(play(table(['S7 H9 H10', 'SA', bomb, partnerOfFinisher], { currentPlayerId: 'p2' }), 'SA'));
    expect(against(long)).toBe('pass');
    expect(against('S9 D9')).toEqual([4, 4, 4, 4]);
  });

  it('does not lead a single card when an opponent has only one left', () => {
    const s = table(['S3 S6 C6 S9 C9 D9', 'SK', 'S7 S8 D5', 'S9 S10 D4']);
    expect(played(s)).not.toEqual([3]);
  });

  it('wins with a certain card first when only one combination would be left', () => {
    expect(played(table(['JO S3', 'S5 S6 S7', 'S7 S8 C9', 'S9 S10 CJ']))).toEqual([16]);
  });

  it('plays on quickly once no guest holds cards any more', () => {
    const guests = SEATS.map((seat) => ({ ...seat, isBot: seat.id !== 'p1' }));
    const wait = (s: GuandanState) => {
      const start = s.phaseDeadline! - s.turnMs;
      for (let ms = 0; ; ms += 100) {
        vi.setSystemTime(start + ms);
        if (game.computeBotAction(s, s.currentPlayerId!, guests)) return ms + game.botPaceMs!(s)[1];
      }
    };
    const s = play(table(['S9', 'S5 S6', 'S7 S8', 'S3 S4']), 'S9');
    expect(wait(s)).toBeLessThan(1_000);
    expect(wait(play(table(['S9 S10', 'S5 S6', 'S7 S8', 'S3 S4']), 'S9'))).toBeGreaterThan(1_000);
  });

  it('goes out as soon as it can', () => {
    expect(played(table(['S3 S4 C5 D6 D7', 'S5 S6', 'S7', 'S8']))).toEqual([3, 4, 5, 6, 7]);
  });

  it('suggests only legal plays, and none when only passing is possible', () => {
    const s = play(table(['S10 S3', 'S6 C6 D6 H6 SJ CQ', 'S7', 'S8']), 'S10');
    const { hints } = game.projectPrivate(s, 'p2');
    expect(hints.map((h) => h.map(gdRank))).toEqual(expect.arrayContaining([[11], [12], [6, 6, 6, 6]]));
    expect(hints.at(-1)).toHaveLength(4);
    for (const hint of hints) {
      expect(gdPlayable(hint, s.level, { kind: 'single', size: 1, rank: 10 }).length).toBeGreaterThan(0);
    }
    expect(game.projectPrivate(s, 'p1').hints).toEqual([]);
    expect(game.projectPrivate(pass(s), 'p3').hints).toEqual([]);
  });
});
