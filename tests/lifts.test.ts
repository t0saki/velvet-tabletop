import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { liftsGame as game, type LiftsAction, type LiftsState } from '../src/server/games/lifts.js';
import { chooseLiftsCard, safestLiftsCard } from '../src/server/data/liftsBots.js';
import { randomInt, seedRandom } from '../src/server/lib/random.js';
import {
  LIFTS_LIMIT,
  LIFTS_MAX_DEALS,
  liftsFine,
  liftsFines,
  liftsTotal,
  type LiftsOptions,
} from '../src/shared/types/lifts.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const NOW = 1_700_000_000_000;
let restoreRandom: () => void;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  restoreRandom = seedRandom(7);
});
afterEach(() => {
  vi.useRealTimers();
  restoreRandom();
});

const start = (players: number, options: Partial<LiftsOptions> = {}) =>
  game.createInitialState(makeSeats(players), { ...game.defaultOptions, ...options }).state;

/** A table in the middle of a deal with exactly these lifts and hands; p1 holds the first hand. */
function table(lifts: number[][], hands: number[][], over: Partial<LiftsState> = {}): LiftsState {
  const state = start(hands.length, { smallDeck: false });
  return {
    ...state,
    round: 3,
    lifts,
    seen: lifts.flat(),
    hands: Object.fromEntries(hands.map((hand, i) => [`p${i + 1}`, hand])),
    ...over,
  };
}

const act = (state: LiftsState, id: string, action: LiftsAction) =>
  game.applyAction(state, id, action, makeSeats(state.seatOrder.length));
const choose = (state: LiftsState, id: string, card: number) => act(state, id, { type: 'choose', round: state.round, card });
const empty = (state: LiftsState, id: string, lift: number) => act(state, id, { type: 'empty', round: state.round, lift });
const goOn = (state: LiftsState, id: string) => act(state, id, { type: 'continue', round: state.round });
const timeOut = (state: LiftsState) => game.onTick!(state, state.phaseDeadline!, makeSeats(state.seatOrder.length))!;

/** Everybody plays the first card of the hand. */
const playFirst = (state: LiftsState) =>
  state.seatOrder.reduce((s, id) => choose(s, id, state.hands[id][0]).state, state);

const paid = (state: LiftsState) => state.steps.map((s) => [s.playerId, s.lift, s.kind, liftsFines(s.paid)]);

describe('the cards', () => {
  it('cost 7, 5, 3, 2 or 1 fines', () => {
    const all = Array.from({ length: 104 }, (_, i) => i + 1);
    const costing = (n: number) => all.filter((card) => liftsFine(card) === n);
    expect(costing(7)).toEqual([55]);
    expect(costing(5)).toEqual([11, 22, 33, 44, 66, 77, 88, 99]);
    expect(costing(3)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(costing(2)).toEqual([5, 15, 25, 35, 45, 65, 75, 85, 95]);
    expect(costing(1)).toHaveLength(76);
  });

  it('are all dealt with low numbers only, ten each and one in every lift', () => {
    for (const players of [2, 5, 10]) {
      const state = start(players);
      const cards = [...state.lifts.flat(), ...Object.values(state.hands).flat()];
      expect(cards.sort((a, b) => a - b)).toEqual(Array.from({ length: players * 10 + 4 }, (_, i) => i + 1));
      expect(state.lifts.map((l) => l.length)).toEqual([1, 1, 1, 1]);
    }
  });

  it('come from all 104 numbers when the option is off', () => {
    const highest = Array.from({ length: 20 }, () => Math.max(...Object.values(start(3, { smallDeck: false }).hands).flat()));
    expect(Math.max(...highest)).toBeGreaterThan(90);
  });

  it.each([
    [2, 3],
    [3, 3],
    [4, 4],
    [5, 5],
    [10, 5],
  ])('with %i players a lift holds %i', (players, room) => {
    expect(game.projectPublic(start(players)).liftRoom).toBe(room);
  });
});

describe('choosing', () => {
  it('waits for everybody, and a choice can be changed until then', () => {
    let s = table([[10], [20], [30], [40]], [[12, 50], [22, 60], [32, 70]]);
    s = choose(s, 'p1', 12).state;
    s = choose(s, 'p1', 50).state;
    s = choose(s, 'p2', 22).state;
    expect(s.phase).toBe('choose');
    expect(game.projectPublic(s).chosenIds).toEqual(['p1', 'p2']);
    expect(game.projectPrivate(s, 'p1').choice).toBe(50);
    s = choose(s, 'p3', 32).state;
    expect(s.phase).toBe('boarding');
    expect(s.played.map((p) => p.card)).toEqual([22, 32, 50]);
    expect(s.hands).toEqual({ p1: [12], p2: [60], p3: [70] });
  });

  it('refuses a card that is not in the hand', () => {
    const s = table([[10], [20], [30], [40]], [[12, 50], [22, 60]]);
    expect(choose(s, 'p1', 22)).toMatchObject({ state: s, error: { zh: '你手里没有这张牌' } });
  });

  it('gives ten more seconds for the first look at a new hand', () => {
    const s = start(3);
    expect(s.phaseDeadline).toBe(NOW + 35_000);
    const boarding = playFirst(table([[10], [20], [30], [40]], [[12, 50], [22, 60]]));
    expect(timeOut(boarding).state.phaseDeadline).toBe(boarding.phaseDeadline! + 25_000);
  });
});

describe('boarding', () => {
  it('sends every card to the lift with the highest last number below it, lowest card first', () => {
    const s = playFirst(table([[10], [20], [30], [40]], [[41], [31], [33], [21], [99]]));
    expect(s.steps.map((x) => [x.card, x.lift])).toEqual([[21, 1], [31, 2], [33, 2], [41, 3], [99, 3]]);
    expect(timeOut(s).state.lifts).toEqual([[10], [20, 21], [30, 31, 33], [40, 41, 99]]);
  });

  it('lets five people in, and makes the sixth pay for the five others', () => {
    const lifts = [[1], [2, 5, 10, 11], [70], [80]];
    let s = playFirst(table(lifts, [[13, 90], [12, 91], [14, 92], [71, 93], [81, 94]]));
    expect(paid(s)).toEqual([
      ['p2', 1, 'join', 0],
      ['p1', 1, 'overload', 1 + 2 + 3 + 5 + 1],
      ['p3', 1, 'join', 0],
      ['p4', 2, 'join', 0],
      ['p5', 3, 'join', 0],
    ]);
    s = timeOut(s).state;
    expect(s.lifts).toEqual([[1], [13, 14], [70, 71], [80, 81]]);
    expect(s.fines).toEqual([{ p1: 12, p2: 0, p3: 0, p4: 0, p5: 0 }]);
    expect(s.worstRide).toEqual({ playerId: 'p1', card: 13, paid: [2, 5, 10, 11, 12] });
  });

  it('fills smaller lifts with fewer players', () => {
    expect(playFirst(table([[1, 2, 3, 4], [50], [60], [70]], [[5], [80], [81], [82]])).steps[0].kind).toBe('overload');
    expect(playFirst(table([[1, 2, 3], [50], [60], [70]], [[5], [80], [81], [82]])).steps[0].kind).toBe('join');
    expect(playFirst(table([[1, 2, 3], [50], [60], [70]], [[5], [80]])).steps[0].kind).toBe('overload');
  });

  it('gives every step its time, more for one that costs something, and fits the deadline', () => {
    const s = playFirst(table([[1, 2, 3], [50], [60], [70]], [[5], [80], [81]]));
    const [first, second, third] = s.steps.map((x) => x.atMs);
    expect(second - first).toBeGreaterThan(third - second);
    expect(third).toBeLessThan(s.boardingMs);
    expect(s.phaseDeadline).toBe(NOW + s.boardingMs);
  });

  it('keeps the most expensive ride, not the last one', () => {
    const worstRide = { playerId: 'p2', card: 60, paid: [11, 22, 55] };
    const s = playFirst(table([[1, 2, 3], [50], [60], [70]], [[5], [80]], { worstRide }));
    expect(timeOut(s).state.worstRide).toEqual(worstRide);
  });
});

describe('a card below every last number', () => {
  const low = () => playFirst(table([[10, 11], [20], [30, 33], [55]], [[4, 90], [21, 91], [7, 92]]));

  it('lets its player choose a lift, pays for it and starts it anew', () => {
    let s = low();
    expect(s).toMatchObject({ phase: 'pick_lift', steps: [] });
    s = empty(s, 'p1', 3).state;
    expect(s.phase).toBe('boarding');
    // 7 is higher than the 4 that stands alone in the last lift now
    expect(paid(s)).toEqual([['p1', 3, 'empty', 7], ['p3', 3, 'join', 0], ['p2', 1, 'join', 0]]);
    expect(timeOut(s).state.lifts).toEqual([[10, 11], [20, 21], [30, 33], [4, 7]]);
  });

  it('is nobody else’s decision, and has to be a lift', () => {
    const s = low();
    expect(empty(s, 'p2', 0)).toMatchObject({ state: s, error: { zh: '这次不是你来清空电梯' } });
    expect(empty(s, 'p1', 4)).toMatchObject({ state: s, error: { zh: '没有这部电梯' } });
  });

  it('empties the cheapest lift when the time is up', () => {
    const s = timeOut(low()).state;
    expect(s.steps[0]).toMatchObject({ playerId: 'p1', lift: 1, kind: 'empty', paid: [20], timedOut: true });
  });

  it('happens at most once in a turn', () => {
    const s = empty(playFirst(table([[50], [60], [70], [80]], [[1], [2], [3], [4]])), 'p1', 0).state;
    expect(s.steps.map((x) => x.kind)).toEqual(['empty', 'join', 'join', 'join']);
  });
});

describe('running out of time', () => {
  it('keeps what was chosen and plays a harmless card for the others', () => {
    // 21 fits next to 20 for certain; 31 is one too many and 5 is too low
    let s = table([[10], [20], [28, 29, 30], [70]], [[12, 80], [5, 21, 31]]);
    s = timeOut(choose(s, 'p1', 80).state).state;
    expect(s.played).toEqual([
      { playerId: 'p2', card: 21, timedOut: true },
      { playerId: 'p1', card: 80 },
    ]);
  });

  it('lets the host skip through a whole match', () => {
    let s = start(3);
    const seen = new Set<string>();
    for (let i = 0; i < 200 && s.phase !== 'game_over'; i++) {
      seen.add(s.phase);
      s = game.forceSkipCurrent(s, makeSeats(3)).state;
    }
    expect([...seen].sort()).toEqual(['boarding', 'choose', 'deal_over', 'pick_lift']);
    expect(s.phase).toBe('game_over');
    expect(game.forceSkipCurrent(s, makeSeats(3)).state).toBe(s);
  });
});

describe('the end of a deal and of the match', () => {
  /** The ninth turn, with two harmless cards in every hand. */
  const ninth = (over: Partial<LiftsState> = {}) =>
    table([[10], [20], [30], [40]], [[11, 12], [21, 22], [31, 32]], { round: 9, ...over });
  const fines = (p1: number, p2: number, p3: number) => ({ p1, p2, p3 });
  const lastCard = (over: Partial<LiftsState> = {}) => timeOut(playFirst(ninth(over))).state;

  it('turns the tenth card up at once, because there is nothing to choose', () => {
    const s = lastCard();
    expect(s).toMatchObject({ phase: 'boarding', round: 10 });
    expect(s.played.map((p) => p.card)).toEqual([12, 22, 32]);
    expect(s.played.some((p) => p.timedOut)).toBe(false);
  });

  it('deals again once everybody has gone on, and keeps the fines', () => {
    let s = timeOut(lastCard({ fines: [fines(4, 0, 9)] })).state;
    expect(s.phase).toBe('deal_over');
    s = goOn(goOn(s, 'p1').state, 'p1').state;
    expect(game.projectPublic(s).pendingIds).toEqual(['p2', 'p3']);
    s = goOn(goOn(s, 'p2').state, 'p3').state;
    expect(s).toMatchObject({ phase: 'choose', round: 11 });
    expect(Object.values(s.hands).every((hand) => hand.length === 10)).toBe(true);
    expect(s.seen).toEqual(s.lifts.flat());
    expect(s.fines.map((deal) => deal.p1)).toEqual([4, 0]);
  });

  it('goes on by itself when somebody does not tap', () => {
    expect(timeOut(timeOut(lastCard()).state).state).toMatchObject({ phase: 'choose', round: 11 });
  });

  it('ranks by fewest fines, and equal players share the place and its points', () => {
    const end = timeOut(lastCard({ round: 19, fines: [fines(4, 6, 9), fines(5, 3, 1)] }));
    expect(end.state.phase).toBe('game_over');
    expect(end.state.rankings).toEqual([
      { playerId: 'p1', place: 1, fines: 9, points: 2 },
      { playerId: 'p2', place: 1, fines: 9, points: 2 },
      { playerId: 'p3', place: 3, fines: 10, points: 0 },
    ]);
    expect(end.scoreDeltas).toEqual({ p1: 2, p2: 2 });
    expect(end.state.phaseDeadline).toBeUndefined();
  });

  it.each([
    [[3, 9], [1, 0]],
    [[3, 9, 5], [2, 0, 1]],
    [[9, 3, 9, 12], [1, 2, 1, 0]],
    [[8, 5, 3, 9, 7], [0, 2, 3, 0, 1]],
    [[5, 5, 3, 9, 7], [2, 2, 3, 0, 0]],
    [[4, 4, 4, 4, 4, 9], [3, 3, 3, 3, 3, 0]],
  ])('turns fines of %j into %j party points', (totals, points) => {
    const hands = totals.map((_, i) => [50 + 2 * i, 51 + 2 * i]);
    const deal = Object.fromEntries(totals.map((n, i) => [`p${i + 1}`, n]));
    // Lifts without end, so that nobody pays in the last two turns
    const ninthTurn = table([[1], [2], [3], [40]], hands, { round: 19, fines: [deal, Object.fromEntries(Object.keys(deal).map((id) => [id, 0]))], liftRoom: 99 });
    const { state, scoreDeltas = {} } = timeOut(timeOut(playFirst(ninthTurn)).state);
    expect(state.phase).toBe('game_over');
    expect(Object.keys(deal).map((id) => liftsTotal(state.fines, id))).toEqual(totals);
    expect(Object.keys(deal).map((id) => scoreDeltas[id] ?? 0)).toEqual(points);
    for (const { playerId, points: shown } of state.rankings!) expect(shown).toBe(scoreDeltas[playerId] ?? 0);
  });

  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])('comes after the chosen number of deals with %i players', (players) => {
    for (const smallDeck of [true, false]) {
      for (const deals of [1, 2, 3]) {
        let s = start(players, { deals, smallDeck });
        for (let i = 0; s.phase !== 'game_over' && i < 200; i++) s = s.phase === 'choose' ? playFirst(s) : timeOut(s).state;
        expect(s.fines).toHaveLength(deals);
        expect(s.round).toBe(deals * 10);
        expect(Object.values(s.hands).flat()).toEqual([]);
      }
    }
  });

  it('can go on until somebody has enough fines, but not for ever', () => {
    const options = { ...game.defaultOptions, deals: 0 };
    const after = (deals: number, p3: number) => {
      const all = Array.from({ length: deals }, (_, i) => fines(1, 1, i === 0 ? p3 : 0));
      return timeOut(lastCard({ options, round: deals * 10 - 1, fines: all })).state.phase;
    };
    expect(after(3, LIFTS_LIMIT - 1)).toBe('deal_over');
    expect(after(3, LIFTS_LIMIT)).toBe('game_over');
    expect(after(LIFTS_MAX_DEALS - 1, 9)).toBe('deal_over');
    expect(after(LIFTS_MAX_DEALS, 9)).toBe('game_over');
  });
});

describe('the rules, against a second opinion', () => {
  it.each([2, 4, 5, 8, 10])('agrees in random matches with %i players', (players) => {
    for (const smallDeck of [true, false]) {
      let s = start(players, { deals: 1, smallDeck });
      const room = players >= 5 ? 5 : Math.max(3, players);
      const owed: Record<string, number> = Object.fromEntries(s.seatOrder.map((id) => [id, 0]));
      while (s.phase !== 'game_over') {
        if (s.phase === 'choose') {
          s = s.seatOrder.reduce((t, id) => choose(t, id, s.hands[id][randomInt(s.hands[id].length)]).state, s);
          continue;
        }
        const lifts = s.lifts.map((lift) => [...lift]);
        const cards = [...s.played].sort((a, b) => a.card - b.card);
        const lasts = lifts.map((lift) => lift.at(-1)!);
        const tooLow = Math.min(...lasts) > cards[0].card;
        expect(s.phase).toBe(tooLow ? 'pick_lift' : 'boarding');
        const chosen = randomInt(4);
        if (tooLow) s = empty(s, cards[0].playerId, chosen).state;
        for (const { playerId, card } of cards) {
          const below = lifts.filter((lift) => lift.at(-1)! < card).sort((a, b) => b.at(-1)! - a.at(-1)!)[0];
          const lift = below ?? lifts[chosen];
          if (!below || lift.length === room) owed[playerId] += lift.splice(0).reduce((sum, c) => sum + liftsFine(c), 0);
          lift.push(card);
        }
        s = timeOut(s).state;
        expect(s.fines[0]).toEqual(owed);
        if (s.phase === 'choose') expect(s.lifts).toEqual(lifts);
      }
    }
  });
});

describe('hostile, late and repeated input', () => {
  const junk = [undefined, null, NaN, Infinity, -1, 0, 1.5, 99, 1e99, '3', '__proto__', 'length', {}, [], [3], true];
  const choosing = () => table([[10], [20], [30], [40]], [[4, 50], [22, 60], [32, 70]]);

  it('changes nothing in any phase', () => {
    const picking = playFirst(choosing());
    const boarding = empty(picking, 'p1', 0).state;
    const dealOver: LiftsState = { ...choosing(), phase: 'deal_over' };
    for (const state of [choosing(), picking, boarding, dealOver]) {
      const before = JSON.stringify(state);
      const send = (id: string, action: object) => expect(act(state, id, action as LiftsAction).state).toBe(state);
      for (const a of junk) {
        for (const type of ['choose', 'empty', 'continue']) send('p1', { type, round: a, card: 4, lift: 0 });
        send('p1', { type: 'choose', round: state.round, card: a });
        if (a !== 0) send('p1', { type: 'empty', round: state.round, lift: a });
        for (const type of [a, 'constructor', '__proto__']) send('p1', { type, round: state.round });
      }
      for (const id of ['nobody', '__proto__', 'constructor']) {
        for (const type of ['choose', 'empty', 'continue']) send(id, { type, round: state.round, card: 4, lift: 0 });
      }
      expect(JSON.stringify(state)).toBe(before);
    }
  });

  it('ignores taps from a turn or phase that is over, without a message', () => {
    const s = choosing();
    const boarding = empty(playFirst(s), 'p1', 0).state;
    expect(choose(boarding, 'p2', 60)).toEqual({ state: boarding });
    expect(empty(boarding, 'p1', 1)).toEqual({ state: boarding });
    const next = timeOut(boarding).state;
    expect(act(next, 'p2', { type: 'choose', round: s.round, card: 60 })).toEqual({ state: next });
    const once = choose(next, 'p2', 60).state;
    expect(choose(once, 'p2', 60)).toEqual({ state: once });
  });
});

describe('what the room can see', () => {
  it('does not depend on hands or on what somebody has chosen', () => {
    const worlds = [
      { hand: [12, 50], card: 12 },
      { hand: [13, 88], card: 88 },
    ].map(({ hand, card }) => {
      const { state, ...effects } = choose(table([[10], [20], [30], [40]], [hand, [22, 60], [32, 70]]), 'p1', card);
      return [game.projectPublic(state), game.projectPrivate(state, 'p2'), effects];
    });
    expect(worlds[0]).toEqual(worlds[1]);
  });

  it('gives a stranger no cards', () => {
    expect(game.projectPrivate(start(3), 'stranger')).toEqual({ playerId: 'stranger', hand: [], choice: null });
  });
});

describe('AI players', () => {
  const know = (hand: number[], lifts = [[10], [20], [30], [40]]) =>
    ({ lifts, hand, seen: lifts.flat(), topCard: 54, liftRoom: 5, opponents: 4 });

  it('use only the public table and their own hand', () => {
    const hands = [[12, 50, 51], [22, 24, 26], [32, 33, 34]];
    const moves = [hands, [hands[0], [1, 2, 3], [99, 98, 97]]].map((dealt) => {
      const restore = seedRandom(3);
      const move = game.computeBotAction(table([[10], [20], [30], [40]], dealt), 'p1', makeSeats(3));
      restore();
      return move;
    });
    expect(moves[0]).toMatchObject({ type: 'choose', round: 3 });
    expect(moves[0]).toEqual(moves[1]);
  });

  it('take the card that cannot go wrong when the clock runs out', () => {
    const full = [[10], [11, 12, 13, 14, 15], [30], [40]];
    for (let i = 0; i < 20; i++) expect(safestLiftsCard(know([3, 16, 31], full))).toBe(31);
  });

  it('pay clearly less than somebody who plays at random', () => {
    const costs = { ai: 0, random: 0 };
    for (let match = 0; match < 12; match++) {
      let s = start(4, { deals: 1 });
      while (s.phase !== 'game_over') {
        if (s.phase !== 'choose') {
          s = timeOut(s).state;
          continue;
        }
        const { round } = s;
        s = s.seatOrder.reduce((t, id, i) => {
          const hand = s.hands[id];
          const mine = { ...know(hand, s.lifts), seen: s.seen, topCard: s.topCard, liftRoom: s.liftRoom, opponents: 3 };
          const card = i % 2 === 0 ? chooseLiftsCard(mine, id) : hand[randomInt(hand.length)];
          return act(t, id, { type: 'choose', round, card }).state;
        }, s);
      }
      s.seatOrder.forEach((id, i) => (costs[i % 2 === 0 ? 'ai' : 'random'] += liftsTotal(s.fines, id)));
    }
    expect(costs.ai).toBeLessThan(costs.random * 0.75);
  });
});

describe('whole matches', () => {
  const check = (players: number, smallDeck: boolean) => {
    let round = 0;
    return (state: LiftsState) => {
      const pub = game.projectPublic(state);
      expect(state.round - round).toBeLessThanOrEqual(1);
      round = state.round;
      const blind = { ...state, hands: {}, choices: Object.fromEntries(pub.chosenIds.map((id) => [id, 0])) };
      expect(game.projectPublic(blind)).toEqual(pub);
      if (state.phase === 'choose') {
        const left = 10 - ((state.round - 1) % 10);
        for (const id of state.seatOrder) expect(state.hands[id]).toHaveLength(left);
      }
      const cards = [...state.seen, ...Object.values(state.hands).flat()];
      expect(new Set(cards).size).toBe(cards.length);
      expect(cards).toHaveLength(players * 10 + 4);
      if (smallDeck) expect(Math.max(...cards)).toBe(cards.length);
      for (const lift of state.lifts) {
        expect(lift.length).toBeLessThanOrEqual(state.liftRoom);
        expect([...lift].sort((a, b) => a - b)).toEqual(lift);
      }
      if (state.phase !== 'game_over') expect(state.phaseDeadline).toBeGreaterThan(Date.now());
    };
  };

  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])('ends in good time with %i AI players', (players) => {
    const table = (seed: number, options: Partial<LiftsOptions>) => {
      const onStep = check(players, options.smallDeck ?? true);
      const { state, scores, ms } = simulate(game, { players, seed, options, onStep });
      expect(ms).toBeLessThan(15 * 60_000);
      const best = Math.min(...state.rankings!.map((r) => r.fines));
      for (const { playerId, fines, place, points } of state.rankings!) {
        expect(fines).toBe(liftsTotal(state.fines, playerId));
        expect(place === 1).toBe(fines === best);
        expect(scores[playerId] ?? 0).toBe(points);
      }
    };
    table(1, {});
    table(2, { deals: 1, smallDeck: false });
  });

  it('ends when it is played until somebody has enough fines', () => {
    const { state } = simulate(game, { players: 5, seed: 4, options: { deals: 0 } });
    expect(Math.max(...state.rankings!.map((r) => r.fines))).toBeGreaterThanOrEqual(LIFTS_LIMIT);
  });

  it('is carried by the clock when players put their phones down', () => {
    for (const absent of [['p1'], ['p1', 'p2', 'p3', 'p4']]) {
      const { state, ms } = simulate(game, { players: 4, seed: 11, absent, onStep: check(4, true) });
      expect(state.phase).toBe('game_over');
      expect(ms).toBeLessThan(20 * 60_000);
    }
  });
});
