import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  liarsdiceGame as game,
  type LiarsdiceAction,
  type LiarsdiceState,
} from '../src/server/games/liarsdice.js';
import { randomInt, seedRandom } from '../src/server/lib/random.js';
import { smallestBid, type DieFace } from '../src/shared/types/liarsdice.js';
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

/** A table where p1 starts the bidding and everybody holds exactly the given dice. */
function table(
  hands: DieFace[][],
  over: Partial<LiarsdiceState> = {},
  options: Partial<typeof game.defaultOptions> = {},
): LiarsdiceState {
  const seats = makeSeats(hands.length);
  const { state } = game.createInitialState(seats, { ...game.defaultOptions, ...options });
  const byId = <T,>(value: (hand: DieFace[]) => T) =>
    Object.fromEntries(seats.map((s, i) => [s.id, value(hands[i])]));
  return {
    ...state,
    phase: 'bidding',
    dice: byId((hand) => hand),
    diceLeft: byId((hand) => hand.length),
    currentPlayerId: 'p1',
    turn: 1,
    phaseDeadline: NOW + 30_000,
    ...over,
  };
}

const act = (state: LiarsdiceState, id: string, action: LiarsdiceAction) =>
  game.applyAction(state, id, action, makeSeats(state.seatOrder.length));

const bid = (state: LiarsdiceState, count: number, face: DieFace) =>
  act(state, state.currentPlayerId!, { type: 'bid', turn: state.turn, count, face });

const call = (state: LiarsdiceState) =>
  act(state, state.currentPlayerId!, { type: 'call', turn: state.turn });

const timeOut = (state: LiarsdiceState) =>
  game.onTick!(state, state.phaseDeadline!, makeSeats(state.seatOrder.length))!;

/** Lets the cups come up and returns the state with the verdict. */
const settle = (state: LiarsdiceState) => timeOut(call(state).state).state;

describe('setting the table', () => {
  it.each([
    [2, 5],
    [4, 5],
    [5, 4],
    [6, 4],
    [7, 3],
    [10, 3],
  ])('gives %i players %i dice each', (players, dice) => {
    const { state } = game.createInitialState(makeSeats(players), game.defaultOptions);
    expect(Object.values(state.dice).map((d) => d.length)).toEqual(Array(players).fill(dice));
    expect(game.projectPublic(state).totalDice).toBe(players * dice);
  });

  it('follows the chosen number of dice', () => {
    const { state } = game.createInitialState(makeSeats(10), { ...game.defaultOptions, dicePerPlayer: 5 });
    expect(game.projectPublic(state).totalDice).toBe(50);
  });

  it('shows the dice after shaking, and starts when everybody has shaken', () => {
    let { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    expect(game.projectPrivate(state, 'p1').dice).toEqual([]);
    state = act(state, 'p1', { type: 'shake' }).state;
    state = act(state, 'p1', { type: 'shake' }).state;
    expect(game.projectPublic(state).shakenIds).toEqual(['p1']);
    expect(game.projectPrivate(state, 'p1').dice).toHaveLength(5);
    expect(game.projectPrivate(state, 'p2').dice).toEqual([]);
    state = act(state, 'p2', { type: 'shake' }).state;
    expect(state.phase).toBe('shake');
    state = act(state, 'p3', { type: 'shake' }).state;
    expect(state.phase).toBe('bidding');
  });

  it('does not wait for a player who never shakes', () => {
    const { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    const next = timeOut(state).state;
    expect(next.phase).toBe('bidding');
    expect(game.projectPrivate(next, 'p3').dice).toHaveLength(5);
  });
});

describe('bidding', () => {
  const hands: DieFace[][] = [
    [2, 3, 4, 5, 6],
    [2, 3, 4, 5, 6],
    [2, 3, 4, 5, 6],
  ];

  it('accepts more dice, or as many of a higher face, and nothing lower', () => {
    const s = bid(table(hands), 4, 4).state;
    expect(s.currentPlayerId).toBe('p2');
    for (const [count, face] of [[4, 4], [4, 3], [3, 6], [4, 1]] as const) {
      const refused = bid(s, count, face);
      expect(refused.error).toBeDefined();
      expect(refused.state).toBe(s);
    }
    expect(bid(s, 4, 5).error).toBeUndefined();
    expect(bid(s, 5, 2).error).toBeUndefined();
  });

  it('asks for a first bid of at least a sixth of the dice', () => {
    const s = table(hands);
    expect(game.projectPublic(s).openingCount).toBe(2);
    expect(bid(s, 1, 6).error).toBeDefined();
    expect(bid(s, 2, 2).error).toBeUndefined();
  });

  it('refuses to bid more dice than there are', () => {
    expect(bid(table(hands), 16, 6).error).toBeDefined();
    expect(bid(table(hands), 15, 6).error).toBeUndefined();
  });

  it('refuses to call before there is a bid', () => {
    const s = table(hands);
    expect(call(s)).toMatchObject({ state: s, error: { zh: '还没有人叫数' } });
  });

  it('skips players who are out', () => {
    const s = table([[2, 2], [], [3, 3]]);
    expect(bid(s, 1, 2).state.currentPlayerId).toBe('p3');
  });

  it('ignores a second tap that arrives after the turn has passed', () => {
    const s = table(hands);
    const next = bid(s, 3, 2).state;
    const late = act(next, 'p1', { type: 'bid', turn: s.turn, count: 5, face: 2 });
    expect(late).toEqual({ state: next });
    const lateCall = act(next, 'p2', { type: 'call', turn: s.turn });
    expect(lateCall).toEqual({ state: next });
    expect(act(next, 'p1', { type: 'call', turn: next.turn }).error).toBeDefined();
  });

  it('offers the smallest bid, without giving up wild ones by accident', () => {
    const at = { openingCount: 2, totalDice: 10, onesWild: true };
    expect(smallestBid(undefined, at)).toEqual({ count: 2, face: 2 });
    expect(smallestBid({ count: 3, face: 4 }, at)).toEqual({ count: 3, face: 5 });
    expect(smallestBid({ count: 3, face: 6 }, at)).toEqual({ count: 4, face: 2 });
    expect(smallestBid({ count: 3, face: 6 }, { ...at, onesWild: false })).toEqual({ count: 4, face: 1 });
    expect(smallestBid({ count: 10, face: 6 }, at)).toBeNull();
  });
});

describe('calling', () => {
  it('counts ones as wild and makes the caller pay when the bid holds', () => {
    const s = settle(bid(table([[4, 4], [1, 2], [1, 6]]), 4, 4).state);
    expect(s.reveal).toMatchObject({ callerId: 'p2', matches: 4 });
    expect(s.verdict).toEqual({ loserId: 'p2', lost: 1, eliminated: false });
    expect(s.diceLeft).toEqual({ p1: 2, p2: 1, p3: 2 });
  });

  it('makes the bidder pay when the bid was too high', () => {
    const s = settle(bid(table([[4, 4], [1, 2], [1, 6]]), 5, 4).state);
    expect(s.verdict).toMatchObject({ loserId: 'p1', lost: 1 });
  });

  it('ends wild ones for the round once somebody bids on ones', () => {
    let s = bid(table([[4, 4], [1, 2], [1, 6]]), 1, 1).state;
    expect(s.onesWild).toBe(false);
    s = settle(bid(s, 3, 4).state);
    expect(s.reveal!.matches).toBe(2);
    expect(s.verdict!.loserId).toBe('p2');
    s = timeOut(s).state;
    expect(s).toMatchObject({ phase: 'shake', round: 2, onesWild: true, bids: [] });
  });

  it('treats ones as ordinary when the option is off', () => {
    const s = settle(bid(table([[4, 4], [1, 2], [1, 6]], {}, { wildOnes: false }), 3, 4).state);
    expect(s.reveal!.matches).toBe(2);
  });

  it('lifts the bidder’s cup last', () => {
    const s = bid(bid(table([[4], [4], [4], [4]]), 1, 4).state, 2, 4).state;
    expect(call(s).state.reveal!.order).toEqual(['p3', 'p4', 'p1', 'p2']);
  });

  it('costs two dice from five players on when the bid was off by two or more, and never more than are left', () => {
    const hands: DieFace[][] = [[2, 2, 2, 2], [3, 3, 3, 3], [3, 3, 3, 3], [5, 5, 5, 5], [6]];
    const short: DieFace[][] = [[2], [3, 3, 3, 3], [3, 3, 3, 3], [5, 5, 5, 5], [6]];
    expect(settle(bid(table(hands), 5, 2).state).verdict).toEqual({ loserId: 'p1', lost: 1, eliminated: false });
    expect(settle(bid(table(hands), 11, 2).state).verdict).toEqual({ loserId: 'p1', lost: 2, eliminated: false });
    expect(settle(bid(table(short), 9, 2).state).verdict).toEqual({ loserId: 'p1', lost: 1, eliminated: true });
    expect(settle(bid(table(hands), 6, 3).state).verdict).toEqual({ loserId: 'p2', lost: 2, eliminated: false });
    expect(settle(bid(table(hands), 8, 3).state).verdict).toEqual({ loserId: 'p2', lost: 1, eliminated: false });
  });

  it('puts the loser out at once in the late rounds', () => {
    const s = table([[2, 2, 2], [3, 3, 3], [4, 4, 4]]);
    const late = settle(bid({ ...s, round: 10 }, 5, 2).state);
    expect(late.verdict).toEqual({ loserId: 'p1', lost: 3, eliminated: true });
    expect(settle(bid({ ...s, round: 9 }, 5, 2).state).verdict).toMatchObject({ lost: 1 });
  });

  it.each([
    [7, 10],
    [8, 5],
    [10, 5],
  ])('with %i players the late rounds begin with round %i', (players, first) => {
    const hands = Array.from({ length: players }, (): DieFace[] => [2, 3, 4]);
    const lost = (round: number) => settle(bid({ ...table(hands), round }, players + 1, 2).state).verdict!.lost;
    expect(lost(first - 1)).toBe(1);
    expect(lost(first)).toBe(3);
  });

  it('lets the loser start the next round, or the next player when the loser is out', () => {
    const stays = timeOut(settle(bid(table([[2, 2], [3], [4]]), 4, 2).state)).state;
    expect(stays.currentPlayerId).toBe('p1');
    const out = timeOut(settle(bid(table([[2], [3], [4]]), 3, 2).state)).state;
    expect(out.currentPlayerId).toBe('p2');
  });

  it('ends the match with places in reverse order of leaving', () => {
    const s = settle(bid(table([[2], [], [4]], { eliminatedIds: ['p2'] }), 2, 2).state);
    const end = timeOut(s);
    expect(end.state.phase).toBe('game_over');
    expect(end.state.rankings).toEqual([
      { playerId: 'p3', place: 1, points: 2 },
      { playerId: 'p1', place: 2, points: 1 },
      { playerId: 'p2', place: 3, points: 0 },
    ]);
    expect(end.scoreDeltas).toEqual({ p3: 2, p1: 1 });
    expect(end.state.phaseDeadline).toBeUndefined();
  });
});

describe('the rules, against a second opinion', () => {
  /** Written from the rule sheet, without anything from the engine. */
  const beats = (count: number, face: number, last?: { count: number; face: number }) =>
    !last || count > last.count || (count === last.count && face > last.face);

  it.each([2, 3, 5, 8, 10])('agrees in random matches with %i players', (players) => {
    for (const wildOnes of [true, false]) {
      let { state } = game.createInitialState(makeSeats(players), { ...game.defaultOptions, wildOnes });
      const left = { ...state.diceLeft };
      const out: string[] = [];
      while (state.phase !== 'game_over') {
        if (state.phase !== 'bidding') {
          state = timeOut(state).state;
          continue;
        }
        const total = Object.values(left).reduce((a, b) => a + b, 0);
        const last = state.bids.at(-1);
        const mover = state.currentPlayerId!;
        if (last && randomInt(4) === 0) {
          const wild = wildOnes && !state.bids.some((b) => b.face === 1);
          const all = Object.values(state.dice).flat();
          const found = all.filter((d) => d === last.face || (wild && d === 1)).length;
          const loser = found >= last.count ? mover : last.playerId;
          const cost = players >= 5 && Math.abs(found - last.count) >= 2 ? 2 : 1;
          const late = state.round >= (players >= 8 ? 5 : 10);
          left[loser] = late ? 0 : Math.max(0, left[loser] - cost);
          if (left[loser] === 0) out.unshift(loser);
          state = settle(state);
          expect(state.reveal!.matches).toBe(found);
          expect(state.diceLeft).toEqual(left);
          const next = timeOut(state).state;
          if (next.phase === 'shake' && left[loser] > 0) expect(next.currentPlayerId).toBe(loser);
          state = next;
          continue;
        }
        const count = randomInt((last?.count ?? 5) + 4);
        const face = (1 + randomInt(6)) as DieFace;
        const legal =
          count >= 1 &&
          count <= total &&
          beats(count, face, last) &&
          (last !== undefined || count >= Math.max(1, Math.floor(total / 6)));
        const next = bid(state, count, face);
        expect(next.error === undefined).toBe(legal);
        if (legal) {
          const seats = state.seatOrder;
          let at = seats.indexOf(mover);
          do at = (at + 1) % seats.length;
          while (left[seats[at]] === 0);
          expect(next.state.currentPlayerId).toBe(seats[at]);
        }
        state = next.state;
      }
      expect(state.rankings!.slice(1).map((r) => r.playerId)).toEqual(out);
    }
  });
});

describe('running out of time', () => {
  const quiet: DieFace[][] = [[6, 6, 6, 6, 6], [2, 3, 4, 5, 6], [2, 3, 4, 5, 6]];

  it('makes the lowest first bid', () => {
    expect(timeOut(table(quiet)).state.bids).toEqual([{ playerId: 'p1', count: 2, face: 2, timedOut: true }]);
  });

  it('raises by the minimum while that is plausible, and calls otherwise', () => {
    const low = timeOut(bid(table(quiet), 3, 3).state).state;
    expect(low.bids.at(-1)).toEqual({ playerId: 'p2', count: 3, face: 4, timedOut: true });
    const high = timeOut(bid(table(quiet), 9, 3).state).state;
    expect(high.reveal).toMatchObject({ callerId: 'p2', timedOut: true });
  });

  it('decides the same whatever the absent player holds', () => {
    for (const count of [3, 5, 6, 9]) {
      const moves = ([[3, 3, 3, 3, 3], [2, 2, 4, 5, 6]] as DieFace[][]).map((hand) => {
        const s = timeOut(bid(table([quiet[0], hand, quiet[2]]), count, 3).state).state;
        return [s.phase, s.bids];
      });
      expect(moves[0]).toEqual(moves[1]);
    }
  });

  it('calls when no higher bid exists', () => {
    expect(timeOut(bid(table([[6], [6]]), 2, 6).state).state.phase).toBe('reveal');
  });

  it('lets the host skip every phase', () => {
    let { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    const seen = new Set<string>();
    for (let i = 0; i < 500 && state.phase !== 'game_over'; i++) {
      seen.add(state.phase);
      state = game.forceSkipCurrent(state, makeSeats(3)).state;
    }
    expect([...seen]).toEqual(['shake', 'bidding', 'reveal', 'verdict']);
    expect(state.phase).toBe('game_over');
    expect(game.forceSkipCurrent(state, makeSeats(3)).state).toBe(state);
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, NaN, Infinity, -1, 0, 1.5, 7, 1e99, '3', '__proto__', {}, [], [3], true];

  it('leaves the state alone in every phase', () => {
    const bidding = bid(table([[2, 2], [3, 3], [4, 4]]), 2, 3).state;
    const reveal = call(bidding).state;
    const verdict = timeOut(reveal).state;
    const phases = [game.createInitialState(makeSeats(3), game.defaultOptions).state, bidding, reveal, verdict];
    for (const state of phases) {
      const before = JSON.stringify(state);
      const send = (action: object) => {
        const res = act(state, 'p2', action as LiarsdiceAction);
        expect(res.state).toBe(state);
      };
      for (const a of junk) {
        send({ type: 'bid', turn: a, count: 3, face: 3 });
        send({ type: 'call', turn: a });
        for (const type of [a, 'constructor', '__proto__']) send({ type, turn: state.turn });
        if (a !== 7) send({ type: 'bid', turn: state.turn, count: 3, face: a });
        send({ type: 'bid', turn: state.turn, count: a, face: 3 });
      }
      for (const id of ['nobody', '__proto__', 'constructor']) {
        for (const type of ['shake', 'bid', 'call'] as const) {
          const res = act(state, id, { type, turn: state.turn, count: 3, face: 3 } as LiarsdiceAction);
          expect(res.state).toBe(state);
        }
      }
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});

describe('what the room can see', () => {
  it('is the same whatever is under the cups', () => {
    const s = bid(table([[2, 2], [3, 3], [4, 4]]), 2, 3).state;
    const other = { ...s, dice: { p1: [6, 6], p2: [1, 1], p3: [5, 5] } as LiarsdiceState['dice'] };
    expect(game.projectPublic(s)).toEqual(game.projectPublic(other));
    expect(game.projectPrivate(s, 'p2')).toEqual({ playerId: 'p2', dice: [3, 3] });
    expect(game.projectPrivate(s, 'stranger').dice).toEqual([]);
  });

  it('gives nothing away through sounds, deadlines, refusals or what the others are sent', () => {
    const worlds = [[3, 3], [1, 6]].map((secret) => {
      const seen: unknown[] = [];
      let state = table([[2, 2], secret as DieFace[], [4, 4]]);
      const watch = ({ state: next, ...effects }: ReturnType<typeof act>) => {
        const others = ['p1', 'p3'].map((id) => game.projectPrivate(next, id));
        seen.push([game.projectPublic(next), others, effects]);
        state = next;
      };
      watch(bid(state, 1, 3));
      watch(bid(state, 9, 3));
      watch(bid(state, 1, 5));
      watch(timeOut(state));
      watch(timeOut(state));
      watch(act(state, 'p2', { type: 'shake' }));
      return seen;
    });
    expect(worlds[0]).toEqual(worlds[1]);
  });

  it('shows no loss before the count is over', () => {
    const s = call(bid(table([[2, 2], [3, 3], [4, 4]]), 5, 3).state).state;
    const pub = game.projectPublic(s);
    expect(pub.verdict).toBeNull();
    expect(pub.diceLeft).toEqual({ p1: 2, p2: 2, p3: 2 });
  });
});

describe('AI players', () => {
  const thought = (state: LiarsdiceState, id: string, seats = makeSeats(state.seatOrder.length)) =>
    game.computeBotAction(state, id, seats);

  it('use only their own dice', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = bid(table([[2, 2, 5], [3, 3, 1], [4, 4, 6]]), 3, 3).state;
      const other = { ...s, dice: { ...s.dice, p1: [3, 3, 3], p3: [1, 1, 1] } as LiarsdiceState['dice'] };
      vi.setSystemTime(NOW + 10_000);
      const moves = [s, other].map((state) => {
        const restore = seedRandom(seed);
        const move = thought(state, 'p2');
        restore();
        return move;
      });
      expect(moves[0]).not.toBeNull();
      expect(moves[0]).toEqual(moves[1]);
      vi.setSystemTime(NOW);
    }
  });

  it('leave people time to read the last bid, and hurry once only AI is left', () => {
    const s = table([[2, 2], [3, 3], [4, 4]]);
    const seats = makeSeats(3).map((p, i) => ({ ...p, isBot: i !== 2 }));
    vi.setSystemTime(NOW + 1_000);
    expect(thought(s, 'p1', seats)).toBeNull();
    expect(thought(s, 'p1')).not.toBeNull();
    vi.setSystemTime(NOW + 4_000);
    expect(thought(s, 'p1', seats)).not.toBeNull();
    expect(thought(s, 'p2', seats)).toBeNull();
  });

  it('hurry as well when the only people with dice have left and are being played by the AI', () => {
    const s = table([[2, 2], [3, 3], [4, 4]]);
    const seats = makeSeats(3).map((p) => ({ ...p, isBot: false, botTakeover: true }));
    vi.setSystemTime(NOW + 1_000);
    expect(thought(s, 'p1', seats)).not.toBeNull();
  });

  it('call a hopeless bid and never call one they can see is true', () => {
    const hopeless = bid(table([[2, 2, 5], [2, 4, 4], [4, 4, 6]]), 9, 3).state;
    const certain = bid(table([[2, 2, 5], [3, 3, 1], [4, 4, 6]]), 2, 3).state;
    vi.setSystemTime(NOW + 10_000);
    for (let i = 0; i < 100; i++) {
      expect(thought(hopeless, 'p2')).toMatchObject({ type: 'call' });
      expect(thought(certain, 'p2')).toMatchObject({ type: 'bid' });
    }
  });
});

describe('whole matches', () => {
  const check = (players: number) => {
    let dice = Infinity;
    let round = 0;
    return (state: LiarsdiceState) => {
      const pub = game.projectPublic(state);
      expect(pub.totalDice).toBeLessThanOrEqual(dice);
      dice = pub.totalDice;
      expect(pub.round - round).toBeLessThanOrEqual(1);
      round = pub.round;
      if (state.phase === 'shake' || state.phase === 'bidding') {
        const { dice: secret, ...rest } = state;
        expect(pub.reveal).toBeNull();
        expect(JSON.stringify(pub)).toBe(JSON.stringify(game.projectPublic({ ...rest, dice: {} })));
        for (const id of state.seatOrder) expect(secret[id]).toHaveLength(state.diceLeft[id]);
      }
      if (state.phase === 'bidding') expect(state.diceLeft[state.currentPlayerId!]).toBeGreaterThan(0);
      if (state.phase === 'game_over') {
        expect(state.rankings!.map((r) => r.playerId).sort()).toEqual([...state.seatOrder].sort());
        expect(Object.values(state.diceLeft).filter((n) => n > 0)).toHaveLength(1);
      } else {
        expect(state.phaseDeadline).toBeGreaterThan(Date.now());
      }
      expect(state.round).toBeLessThanOrEqual(state.suddenDeathFrom + players - 1);
    };
  };

  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])('ends in good time with %i AI players', (players) => {
    for (const [seed, options] of [
      [1, {}],
      [2, { wildOnes: false }],
      [3, { dicePerPlayer: 5 }],
    ] as const) {
      const result = simulate(game, { players, seed, options, onStep: check(players) });
      expect(result.ms).toBeLessThan(15 * 60_000);
      expect(Object.values(result.scores).reduce((a, b) => a + b, 0)).toBe(players >= 5 ? 6 : players >= 3 ? 3 : 1);
    }
  });

  it('is carried by the clock when players put their phones down', () => {
    for (const absent of [['p1'], ['p1', 'p2', 'p3', 'p4']]) {
      const { state } = simulate(game, { players: 4, seed: 11, absent, onStep: check(4) });
      expect(state.phase).toBe('game_over');
    }
  });
});
