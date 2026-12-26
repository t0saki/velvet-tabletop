import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lastcardGame as game, type LastcardAction, type LastcardState } from '../src/server/games/lastcard.js';
import { seedRandom } from '../src/server/lib/random.js';
import {
  LASTCARD_COLORS,
  LASTCARD_DECK_SIZE,
  lastcardFace,
  lastcardFits,
  lastcardHandPoints,
  type LastcardCard,
  type LastcardFace,
} from '../src/shared/types/lastcard.js';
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

const DECK = Array.from({ length: LASTCARD_DECK_SIZE }, (_, card) => card);

/** Cards by name, each a different one from the deck: "red 5", "blue skip", "wild". */
function cards(...names: string[]): LastcardCard[] {
  const used = new Set<LastcardCard>();
  return names.map((name) => {
    const [first, second] = name.split(' ');
    const wanted: LastcardFace = second
      ? { color: first as LastcardFace['color'], rank: (/\d$/.test(second) && !second.startsWith('plus') ? Number(second) : second) as LastcardFace['rank'] }
      : { color: null, rank: first as LastcardFace['rank'] };
    const card = DECK.find((c) => !used.has(c) && lastcardFace(c).color === wanted.color && lastcardFace(c).rank === wanted.rank);
    if (card === undefined) throw new Error(`no such card left: ${name}`);
    used.add(card);
    return card;
  });
}

/** A turn of p1 with exactly these hands; `top` is the card to match. All names are unique cards. */
function table(top: string, hands: string[][], options: Partial<typeof game.defaultOptions> = {}): LastcardState {
  const seats = makeSeats(hands.length);
  const { state } = game.createInitialState(seats, { ...game.defaultOptions, ...options });
  const [first, ...dealt] = cards(top, ...hands.flat());
  const rest = [...dealt];
  const byId = Object.fromEntries(seats.map((s, i) => [s.id, rest.splice(0, hands[i].length)]));
  return {
    ...state,
    phase: 'play',
    currentPlayerId: 'p1',
    turn: 1,
    turnStartedAt: NOW,
    closesAt: NOW + 300_000,
    hands: byId,
    pile: [first],
    color: lastcardFace(first).color ?? 'red',
    drawPile: DECK.filter((c) => c !== first && !dealt.includes(c)),
    phaseDeadline: NOW + 20_000,
  };
}

const act = (state: LastcardState, id: string, action: object) =>
  game.applyAction(state, id, action as LastcardAction, makeSeats(state.seatOrder.length));

/** Plays the n-th card of the hand. */
const play = (state: LastcardState, id: string, n = 0, extra: object = {}) =>
  act(state, id, { type: 'play', turn: state.turn, card: state.hands[id][n], ...extra });

const send = (state: LastcardState, id: string, type: string) => act(state, id, { type, turn: state.turn });

const timeOut = (state: LastcardState) =>
  game.onTick!(state, state.phaseDeadline!, makeSeats(state.seatOrder.length))!;

/** Puts these cards on top of the draw pile. */
const stackDeck = (state: LastcardState, ...next: LastcardCard[]): LastcardState => ({
  ...state,
  drawPile: [...next, ...state.drawPile.filter((c) => !next.includes(c))],
});
const inDeck = (state: LastcardState, want: (face: LastcardFace) => boolean) =>
  state.drawPile.find((c) => want(lastcardFace(c)))!;
const count = (state: LastcardState, id: string) => state.hands[id].length;

const FILL = ['green 1', 'green 2', 'green 3'];
const FILL2 = ['green 4', 'green 5', 'green 6'];
const FILL3 = ['blue 1', 'blue 2', 'blue 3'];

describe('the deck and the deal', () => {
  it('has 108 cards: four colours with one 0, two of 1 to 9 and of each sign, and eight wild cards', () => {
    expect(LASTCARD_DECK_SIZE).toBe(108);
    const tally = new Map<string, number>();
    for (const card of DECK) {
      const { color, rank } = lastcardFace(card);
      tally.set(`${color} ${rank}`, (tally.get(`${color} ${rank}`) ?? 0) + 1);
    }
    for (const color of LASTCARD_COLORS) {
      expect(tally.get(`${color} 0`)).toBe(1);
      for (const rank of [1, 2, 3, 4, 5, 6, 7, 8, 9, 'skip', 'reverse', 'plus2']) {
        expect(tally.get(`${color} ${rank}`)).toBe(2);
      }
    }
    expect([tally.get('null wild'), tally.get('null plus4'), tally.size]).toEqual([4, 4, 54]);
  });

  it.each([
    [2, 7, 108],
    [4, 7, 108],
    [5, 6, 108],
    [6, 6, 108],
    [7, 5, 108],
    [8, 5, 216],
    [10, 5, 216],
  ])('gives %i players %i cards from %i, and opens with a number', (players, each, deck) => {
    const { state } = game.createInitialState(makeSeats(players), game.defaultOptions);
    expect(Object.values(state.hands).map((h) => h.length)).toEqual(Array(players).fill(each));
    expect(state.drawPile).toHaveLength(deck - players * each - 1);
    expect(typeof lastcardFace(game.projectPublic(state).top).rank).toBe('number');
    expect(timeOut(state).state).toMatchObject({ phase: 'play', currentPlayerId: state.currentPlayerId });
  });
});

describe('playing a card', () => {
  it('matches colour, number or sign, and wild cards always fit', () => {
    const s = table('red 5', [['red 9', 'blue 5', 'blue 6', 'wild', 'plus4'], FILL, FILL2]);
    const fits = (n: number) => play(s, 'p1', n, { color: 'blue' }).error === undefined;
    expect([0, 1, 2, 3, 4].map(fits)).toEqual([true, true, false, true, true]);
    const sign = table('red skip', [['blue skip', 'blue reverse'], FILL, FILL2]);
    expect(play(sign, 'p1', 0).error).toBeUndefined();
    expect(play(sign, 'p1', 1)).toEqual({ state: sign, error: expect.any(Object) });
  });

  it('passes the turn on and asks for the colour that was chosen', () => {
    const s = table('red 5', [['wild', 'red 9'], ['blue 1', 'red 1', 'green 2'], FILL2]);
    expect(play(s, 'p1').error?.zh).toBe('先选一个颜色');
    const next = play(s, 'p1', 0, { color: 'blue' }).state;
    expect(next).toMatchObject({ currentPlayerId: 'p2', color: 'blue' });
    expect(play(next, 'p2', 1).error).toBeDefined();
    expect(play(next, 'p2', 0).error).toBeUndefined();
  });

  it('refuses cards of others and moves out of turn', () => {
    const s = table('red 5', [['red 9', 'red 1'], ['red 2', 'red 3'], FILL]);
    expect(act(s, 'p1', { type: 'play', turn: 1, card: s.hands.p2[0] }).error).toBeDefined();
    expect(play(s, 'p2').error).toBeDefined();
    expect(send(s, 'p2', 'draw').error).toBeDefined();
    expect(send(s, 'p1', 'keep').error).toBeDefined();
  });

  it('skips the next player', () => {
    const s = play(table('red 5', [['red skip', ...FILL], FILL2, FILL3]), 'p1').state;
    expect(s.currentPlayerId).toBe('p3');
    expect(s.events.at(-1)).toMatchObject({ type: 'play', skippedId: 'p2' });
  });

  it('turns the direction of play round', () => {
    let s = play(table('red 5', [['red reverse', ...FILL], FILL2, ['red 1', 'red 2', 'red 3']]), 'p1').state;
    expect(s).toMatchObject({ currentPlayerId: 'p3', direction: -1 });
    s = play(s, 'p3').state;
    expect(s.currentPlayerId).toBe('p2');
  });

  it.each(['skip', 'reverse'])('with two players a %s gives another turn', (sign) => {
    const s = play(table('red 5', [[`red ${sign}`, ...FILL], FILL2]), 'p1').state;
    expect(s).toMatchObject({ currentPlayerId: 'p1', turn: 2 });
  });
});

describe('drawing', () => {
  it('passes the turn on when the card does not fit', () => {
    let s = table('red 5', [FILL, FILL2, FILL3]);
    s = stackDeck(s, inDeck(s, (f) => f.color === 'blue' && f.rank === 9));
    const next = send(s, 'p1', 'draw').state;
    expect([count(next, 'p1'), next.currentPlayerId]).toEqual([4, 'p2']);
  });

  it('lets a card that fits be played at once, but no other', () => {
    let s = table('red 5', [['red 1', 'green 2'], FILL2, FILL3]);
    const drawn = inDeck(s, (f) => f.color === 'red' && f.rank === 9);
    s = send(stackDeck(s, drawn), 'p1', 'draw').state;
    expect(s).toMatchObject({ currentPlayerId: 'p1', turn: 2, drawn });
    expect(game.projectPublic(s).deciding).toBe(true);
    expect(game.projectPrivate(s, 'p1').drawn).toBe(drawn);
    expect(game.projectPrivate(s, 'p2').drawn).toBeNull();
    expect(play(s, 'p1', 0).error).toBeDefined();
    expect(send(s, 'p1', 'draw').error).toBeDefined();
    expect(act(s, 'p1', { type: 'play', turn: 2, card: drawn }).state).toMatchObject({ currentPlayerId: 'p2', drawn: null });
    const kept = send(s, 'p1', 'keep').state;
    expect([count(kept, 'p1'), kept.currentPlayerId, kept.drawn]).toEqual([3, 'p2', null]);
  });

  it('shuffles the pile back in when the draw pile runs out', () => {
    const s = table('red 5', [['red 1', 'red 2', 'red plus2'], FILL2, FILL3]);
    const under = s.drawPile.slice(0, 5);
    const thin = { ...s, drawPile: [], pile: [...under, ...s.pile] };
    const next = send(play(thin, 'p1', 2).state, 'p2', 'draw').state;
    expect(count(next, 'p2')).toBe(5);
    expect(next.pile).toEqual([s.hands.p1[2]]);
    expect(next.drawPile).toHaveLength(4);
  });

  it('goes on when there is nothing left to draw at all', () => {
    const s = { ...table('red 5', [FILL, FILL2, FILL3]), drawPile: [] };
    const next = send(s, 'p1', 'draw').state;
    expect([count(next, 'p1'), next.currentPlayerId]).toEqual([3, 'p2']);
  });
});

describe('+2 and +4', () => {
  const plus = (hands: string[][], options = {}) => play(table('red 5', hands, options), 'p1', 0, { color: 'red' }).state;

  it('are passed on with the same sign, and whoever does not answer takes the sum and loses the turn', () => {
    let s = plus([['red plus2', ...FILL], ['blue plus2', ...FILL2], [...FILL3, 'red 1']]);
    expect(game.projectPublic(s).debt).toEqual({ sign: 'plus2', amount: 2 });
    s = play(s, 'p2').state;
    expect(s.debt).toEqual({ sign: 'plus2', amount: 4 });
    s = send(s, 'p3', 'draw').state;
    expect(count(s, 'p3')).toBe(8);
    expect(s).toMatchObject({ currentPlayerId: 'p1', debt: null, color: 'blue', worstHit: { playerId: 'p3', count: 4 } });
  });

  it('cannot be answered with anything else, not even with the other plus card', () => {
    const s = plus([['red plus2', ...FILL], ['plus4', 'red 1', 'wild', 'red skip'], FILL3]);
    for (const n of [0, 1, 2, 3]) expect(play(s, 'p2', n, { color: 'red' }).error).toBeDefined();
    const four = plus([['plus4', ...FILL], ['plus4', 'red plus2'], FILL3]);
    expect(play(four, 'p2', 1).error).toBeDefined();
    expect(play(four, 'p2', 0, { color: 'blue' }).state.debt).toEqual({ sign: 'plus4', amount: 8 });
  });

  it('hit the next player at once when stacking is off', () => {
    const s = plus([['plus4', ...FILL], ['plus4', ...FILL2], FILL3], { stacking: false });
    expect([count(s, 'p2'), s.currentPlayerId, s.debt]).toEqual([8, 'p3', null]);
    expect(s.events.at(-1)).toMatchObject({ type: 'play', hit: { playerId: 'p2', count: 4 } });
  });

  it('as the very last card still make the next player draw before the count', () => {
    const s = plus([['red plus2'], ['blue plus2', 'green 5'], ['green 9']]);
    expect(s.phase).toBe('deal_end');
    expect(count(s, 'p2')).toBe(4);
    expect(s.result!.points.p2).toBe(lastcardHandPoints(s.hands.p2));
  });
});

describe('the last card', () => {
  const two = [['red 1', 'red 2'], FILL, FILL2];

  it('can be called together with the play', () => {
    const step = play(table('red 5', two), 'p1', 0, { call: true });
    expect(step.state.exposedId).toBeNull();
    expect(step).toMatchObject({ voiceClip: 'lastcard_call' });
    expect(step.state.events.map((e) => e.type)).toEqual(['play', 'call']);
  });

  it('can be called afterwards, which ends the danger', () => {
    let s = play(table('red 5', two), 'p1').state;
    expect(game.projectPublic(s).exposedId).toBe('p1');
    s = send(s, 'p1', 'call').state;
    expect(s.exposedId).toBeNull();
    expect(send(s, 'p2', 'catch')).toEqual({ state: s });
    expect(count(s, 'p1')).toBe(1);
  });

  it('costs two cards when somebody else is faster, and only once', () => {
    let s = play(table('red 5', two), 'p1').state;
    expect(send(s, 'p1', 'catch')).toEqual({ state: s });
    const caught = send(s, 'p3', 'catch');
    s = caught.state;
    expect(caught.voiceClip).toBe('lastcard_caught');
    expect([count(s, 'p1'), s.exposedId, s.currentPlayerId, s.catches]).toEqual([3, null, 'p2', { p3: 1 }]);
    expect(send(s, 'p2', 'catch')).toEqual({ state: s });
    expect(send(s, 'p1', 'call')).toEqual({ state: s });
  });

  it('is safe as soon as the next player has moved', () => {
    const s = play(table('red 5', two), 'p1').state;
    const moved = send(s, 'p2', 'draw').state;
    expect(moved.exposedId).toBeNull();
    expect(act(moved, 'p3', { type: 'catch', turn: s.turn })).toEqual({ state: moved });
    expect(send(moved, 'p3', 'catch')).toEqual({ state: moved });
  });

  it('has to be called before it can be played, for instance after a skip with two players', () => {
    let s = play(table('red 5', [['red skip', 'red 2'], FILL]), 'p1').state;
    expect([s.currentPlayerId, s.exposedId]).toEqual(['p1', 'p1']);
    expect(play(s, 'p1').error?.zh).toContain('只剩一张');
    s = send(s, 'p1', 'call').state;
    expect(play(s, 'p1').state).toMatchObject({ phase: 'deal_end', result: { winnerId: 'p1' } });
  });

  it('means nothing with more cards in hand', () => {
    const s = play(table('red 5', [['red 1', 'red 2', 'red 3'], FILL]), 'p1', 0, { call: true }).state;
    expect(s.events.map((e) => e.type)).toEqual(['play']);
    expect(s.exposedId).toBeNull();
  });
});

describe('the end of a deal', () => {
  it('adds up numbers, 20 for signs and 50 for wild cards', () => {
    const s = play(table('red 5', [['red 1'], ['blue 0', 'blue 9', 'red skip', 'red plus2'], ['wild', 'plus4', 'green reverse']]), 'p1').state;
    expect(s.result).toMatchObject({ winnerId: 'p1', points: { p1: 0, p2: 49, p3: 120 } });
    expect(s.totals).toEqual({ p1: 0, p2: 49, p3: 120 });
  });

  it('lets the player with the most points start the next deal', () => {
    const s = play(table('red 5', [['red 1'], ['blue 9'], ['wild']]), 'p1').state;
    expect(timeOut(s).state).toMatchObject({ phase: 'deal', deal: 2, currentPlayerId: 'p3', totals: s.totals, direction: 1 });
  });

  it('waits for everybody who is here, but not for the others', () => {
    const s = play(table('red 5', [['red 1'], ['blue 9'], ['wild']]), 'p1').state;
    const seats = makeSeats(3).map((x, i) => ({ ...x, isBot: false, connected: i !== 2 }));
    const ready = (state: LastcardState, id: string, deal = 1) => game.applyAction(state, id, { type: 'ready', deal }, seats);
    expect(ready(s, 'p1')).toEqual({ state: s });
    vi.setSystemTime(s.phaseDeadline! - 5_000);
    expect(ready(s, 'p1', 2)).toEqual({ state: s });
    const one = ready(s, 'p1').state;
    expect(one).toMatchObject({ phase: 'deal_end', readyIds: ['p1'] });
    expect(ready(one, 'p1')).toEqual({ state: one });
    expect(ready(one, 'p2').state).toMatchObject({ phase: 'deal', deal: 2 });
  });

});

describe('a deal that takes too long', () => {
  const late = (top: string, hands: string[][], options = {}) => ({ ...table(top, hands, options), closesAt: NOW });
  const closed = (top: string, hands: string[][], options = {}) => ({ ...table(top, hands, options), closed: true });

  it('goes on without the draw pile, which the whole room hears', () => {
    const s = late('red 5', [['green 1', 'red 1'], FILL2, FILL3]);
    const step = send(stackDeck(s, inDeck(s, (f) => f.color === 'blue' && f.rank === 9)), 'p1', 'draw');
    expect(step.voiceClip).toBe('lastcard_closed');
    expect(game.projectPublic(step.state).closed).toBe(true);
    expect(step.state.events.at(-1)).toMatchObject({ type: 'closed' });
    const next = send(step.state, 'p2', 'draw').state;
    expect([count(next, 'p2'), next.currentPlayerId]).toEqual([3, 'p3']);
    expect(next.events.at(-1)).toMatchObject({ type: 'pass', playerId: 'p2' });
  });

  it('lets a waiting +2 be settled first', () => {
    const s = play(late('red 5', [['red plus2', 'red 1', 'red 2'], FILL2, FILL3]), 'p1').state;
    expect([s.closed, s.debt?.amount]).toEqual([false, 2]);
    const taken = send(s, 'p2', 'draw').state;
    expect([count(taken, 'p2'), taken.closed, taken.currentPlayerId]).toEqual([5, true, 'p3']);
  });

  it.each([true, false])('makes +2 and +4 only cost a turn, with stacking %s', (stacking) => {
    const s = play(closed('red 5', [['red plus2', ...FILL], ['blue plus2', ...FILL2], FILL3], { stacking }), 'p1').state;
    expect([count(s, 'p2'), s.currentPlayerId, s.debt]).toEqual([4, 'p3', null]);
    expect(s.events.at(-1)).toMatchObject({ skippedId: 'p2' });
    const last = play(closed('red 5', [['plus4'], FILL2, FILL3]), 'p1', 0, { color: 'red' }).state;
    expect([last.result?.winnerId, count(last, 'p2')]).toEqual(['p1', 3]);
  });

  it('still punishes a forgotten call', () => {
    const s = play(closed('red 5', [['red 1', 'red 2'], FILL2, FILL3]), 'p1').state;
    expect(count(send(s, 'p3', 'catch').state, 'p1')).toBe(3);
  });

  it('is counted without a winner when nobody has played for a whole round', () => {
    let s: LastcardState = closed('red 5', [['red 1', ...FILL], FILL2, FILL3]);
    s = timeOut(send(play(s, 'p1').state, 'p2', 'draw').state).state;
    expect(s).toMatchObject({ phase: 'play', passes: 2, currentPlayerId: 'p1' });
    s = send(s, 'p1', 'draw').state;
    expect(s).toMatchObject({ phase: 'deal_end', result: { winnerId: null } });
    for (const id of s.seatOrder) expect(s.result!.points[id]).toBe(lastcardHandPoints(s.hands[id]));
    expect(timeOut(s).state).toMatchObject({ deal: 2, closed: false, passes: 0 });
  });
});

describe('the end of the match', () => {
  const finish = (hands: string[][], totals: Record<string, number>) => {
    const s = { ...table('red 5', hands, { deals: 3 }), deal: 3, totals };
    return timeOut(play(s, 'p1').state);
  };

  it('is won by the fewest points over all deals', () => {
    const end = finish([['red 1'], ['blue 9'], ['blue 2']], { p1: 30, p2: 5, p3: 40 });
    expect(end.state.rankings).toEqual([
      { playerId: 'p2', place: 1, total: 14, points: 2 },
      { playerId: 'p1', place: 2, total: 30, points: 1 },
      { playerId: 'p3', place: 3, total: 42, points: 0 },
    ]);
    expect(end.scoreDeltas).toEqual({ p2: 2, p1: 1 });
    expect(end.state.phaseDeadline).toBeUndefined();
  });

  it('shares places and party points on a tie', () => {
    const end = finish([['red 1'], ['blue 9'], ['blue 2'], ['blue 3'], ['blue 4']], { p1: 9, p2: 0, p3: 20, p4: 19, p5: 50 });
    expect(end.state.rankings!.map((r) => [r.playerId, r.place, r.points])).toEqual([
      ['p1', 1, 3],
      ['p2', 1, 3],
      ['p3', 3, 1],
      ['p4', 3, 1],
      ['p5', 5, 0],
    ]);
    expect(end.scoreDeltas).toEqual({ p1: 3, p2: 3, p3: 1, p4: 1 });
  });
});

describe('jumping in', () => {
  const hands = [['blue 1', 'green 5'], ['green 1', 'green 2'], ['red 5', 'green 3'], ['green 4', 'blue 5']];
  const on = { jumpIn: true };

  it('takes the turn over with exactly the same card', () => {
    const s = table('red 5', hands, on);
    expect(play(s, 'p4', 1).error).toBeDefined();
    const next = play(s, 'p3', 0, { call: true }).state;
    expect(next.currentPlayerId).toBe('p4');
    expect(next.events[0]).toMatchObject({ type: 'play', playerId: 'p3', jumpedIn: true });
    expect(act(next, 'p1', { type: 'play', turn: s.turn, card: s.hands.p1[0] })).toEqual({ state: next });
  });

  it('is refused when the option is off, for wild cards, and once the player has drawn', () => {
    expect(play(table('red 5', hands), 'p3').error).toBeDefined();
    const wild = { ...table('red 5', [FILL, FILL2, ['wild', 'red 1']], on), pile: cards('wild', 'wild').slice(1) };
    expect(play(wild, 'p3', 0, { color: 'blue' }).error).toBeDefined();
    const s = table('red 5', hands, on);
    expect(play({ ...s, drawn: s.hands.p1[0] }, 'p3').error).toBeDefined();
  });

  it('adds to waiting +2 cards and sends the sum on from there', () => {
    let s = table('red 5', [['red plus2', ...FILL], FILL2, ['red plus2', ...FILL3], ['yellow 1', 'yellow 2']], on);
    s = play(play(s, 'p1').state, 'p3').state;
    expect(s).toMatchObject({ currentPlayerId: 'p4', debt: { sign: 'plus2', amount: 4 } });
  });

  it('works with signs, counted from whoever jumped in', () => {
    const four = (sign: string) => table(`red ${sign}`, [FILL, FILL2, [`red ${sign}`, ...FILL3], ['yellow 1', 'yellow 2']], on);
    expect(play(four('skip'), 'p3').state).toMatchObject({ currentPlayerId: 'p1', events: [{ skippedId: 'p4' }] });
    expect(play(four('reverse'), 'p3').state).toMatchObject({ currentPlayerId: 'p2', direction: -1 });
    const alone = table('red plus2', [FILL, FILL2, ['red plus2', ...FILL3], ['yellow 1', 'yellow 2']], { ...on, stacking: false });
    const hit = play(alone, 'p3').state;
    expect([count(hit, 'p4'), hit.currentPlayerId]).toEqual([4, 'p1']);
  });

  it('can win the deal, but only after the call', () => {
    const s = table('red 5', [FILL, FILL2, ['red 5']], on);
    expect(play({ ...s, exposedId: 'p3' }, 'p3').error?.zh).toContain('只剩一张');
    expect(play(s, 'p3').state).toMatchObject({ phase: 'deal_end', result: { winnerId: 'p3' } });
  });

  it('counts once when two people have the same idea', () => {
    const s = table('red 5', [['red 5', ...FILL], FILL2, FILL3], on);
    const first = play(s, 'p1').state;
    expect(act(first, 'p3', { type: 'play', turn: s.turn, card: s.hands.p3[0] })).toEqual({ state: first });
  });
});

describe('7 and 0', () => {
  const on = { swaps: true };

  it('a 7 swaps hands with a player of choice', () => {
    const s = table('red 5', [['red 7', ...FILL], ['blue 1', 'blue 2'], FILL2], on);
    for (const swapWith of [undefined, 'p1', 'nobody', 5]) expect(play(s, 'p1', 0, { swapWith }).error).toBeDefined();
    const next = play(s, 'p1', 0, { swapWith: 'p2' }).state;
    expect(next.hands.p1).toEqual(s.hands.p2);
    expect(next.hands.p2).toEqual(s.hands.p1.slice(1));
    expect(next.events.at(-1)).toMatchObject({ swappedWith: 'p2' });
  });

  it('a 0 passes all hands on in the direction of play', () => {
    const s = { ...table('red 5', [['red 0', ...FILL], FILL2, FILL3], on), direction: -1 as const };
    const next = play(s, 'p1').state;
    expect(next.hands).toEqual({ p3: s.hands.p1.slice(1), p1: s.hands.p2, p2: s.hands.p3 });
  });

  it('a 7 leaves the other player safe with a single card, and a prepared call counts for a card taken over', () => {
    const s = table('red 5', [['red 7', 'red 1'], FILL2, ['blue 1']], on);
    const away = play(s, 'p1', 0, { swapWith: 'p2', call: true }).state;
    expect([away.exposedId, count(away, 'p2'), away.events.at(-1)?.type]).toEqual([null, 1, 'play']);
    const over = play(s, 'p1', 0, { swapWith: 'p3', call: true }).state;
    expect([over.exposedId, over.events.at(-1)]).toMatchObject([null, { type: 'call', playerId: 'p1' }]);
  });

  it('who takes over a single card has to call it', () => {
    const s = table('red 5', [['red 7', ...FILL], ['blue 1'], FILL2], on);
    expect(play(s, 'p1', 0, { swapWith: 'p2' }).state.exposedId).toBe('p1');
    expect(play(s, 'p1', 0, { swapWith: 'p3' }).state.exposedId).toBeNull();
  });

  it('do nothing as the last card, or when the option is off', () => {
    const last = play(table('red 5', [['red 7'], FILL, FILL2], on), 'p1').state;
    expect(last.result!.winnerId).toBe('p1');
    const off = table('red 5', [['red 7', ...FILL], ['blue 1'], FILL2]);
    expect(play(off, 'p1').state.hands.p2).toEqual(off.hands.p2);
  });
});

describe('players who do not answer', () => {
  it('draw one card, are marked and get less time from then on', () => {
    let s = timeOut(table('red 5', [['red 1', 'red 2'], FILL, FILL2])).state;
    expect(s.events[0]).toMatchObject({ type: 'draw', playerId: 'p1', count: 1, timedOut: true });
    expect([count(s, 'p1'), s.currentPlayerId, game.projectPublic(s).idleIds]).toEqual([3, 'p2', ['p1']]);
    const allotted = () => s.phaseDeadline! - s.turnStartedAt;
    s = timeOut(timeOut(s).state).state;
    expect([s.currentPlayerId, allotted()]).toEqual(['p1', 8_000]);
    s = timeOut(timeOut(timeOut(s).state).state).state;
    expect([s.currentPlayerId, allotted()]).toEqual(['p1', 3_000]);
    s = send(s, 'p1', 'draw').state;
    expect(game.projectPublic(s).idleIds).not.toContain('p1');
  });

  it('get whole turns again as soon as they do anything', () => {
    const idle = { ...table('red 5', [['green 1', 'green 2'], FILL2, FILL3]), misses: { p1: 4 }, phaseDeadline: NOW + 3_000 };
    const back = act(idle, 'p1', { type: 'back' }).state;
    expect([game.projectPublic(back).idleIds, back.phaseDeadline]).toEqual([[], NOW + 20_000]);
    expect(act(back, 'p1', { type: 'back' })).toEqual({ state: back });
    expect(act(idle, 'p2', { type: 'back' })).toEqual({ state: idle });
    const red = inDeck(idle, (f) => f.color === 'red' && f.rank === 9);
    const deciding = send(stackDeck(idle, red), 'p1', 'draw').state;
    expect([deciding.drawn, deciding.phaseDeadline]).toEqual([red, NOW + 12_000]);
  });

  it('take what is waiting, and keep a card they had drawn', () => {
    const debt = timeOut(play(table('red 5', [['red plus2', ...FILL], ['blue plus2'], FILL2]), 'p1').state).state;
    expect([count(debt, 'p2'), debt.currentPlayerId]).toEqual([3, 'p3']);
    const s = table('red 5', [FILL, FILL2]);
    const kept = timeOut({ ...s, drawn: s.hands.p1[0] }).state;
    expect([count(kept, 'p1'), kept.currentPlayerId, kept.drawn]).toEqual([3, 'p2', null]);
  });

  it('do not use up their time when their phone is off', () => {
    const s = table('red 5', [FILL, FILL2]);
    const seats = makeSeats(2).map((x) => ({ ...x, isBot: false, connected: x.id !== 'p1' }));
    expect(game.onTick!(s, NOW + 4_000, seats)).toBeNull();
    expect(game.onTick!(s, NOW + 5_000, seats)!.state.currentPlayerId).toBe('p2');
    expect(game.onTick!(s, NOW + 5_000, makeSeats(2))).toBeNull();
  });

  it('lets the host skip every phase', () => {
    let { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    const seen = new Set<string>();
    for (let i = 0; i < 2_000 && state.phase !== 'game_over'; i++) {
      seen.add(state.phase);
      vi.setSystemTime(Date.now() + 3_000);
      state = game.forceSkipCurrent(state, makeSeats(3)).state;
    }
    expect([...seen]).toEqual(['deal', 'play', 'deal_end']);
    expect(state.phase).toBe('game_over');
    expect(game.forceSkipCurrent(state, makeSeats(3)).state).toBe(state);
  });
});

describe('taps that come twice or too late', () => {
  it('do nothing once the deal is over', () => {
    const s = table('red 5', [['red 1'], FILL, FILL2]);
    const over = play(s, 'p1').state;
    for (const type of ['play', 'draw', 'keep', 'call', 'catch']) {
      expect(act(over, 'p1', { type, turn: over.turn, card: s.hands.p1[0] })).toEqual({ state: over });
    }
  });

  it('count once', () => {
    let s = table('red 5', [[...FILL, 'red 1', 'red 2'], [...FILL2, 'red 3'], FILL3]);
    const again = (action: object, id = 'p1') => {
      const first = act(s, id, action).state;
      expect(first).not.toBe(s);
      expect(act(first, id, action)).toEqual({ state: first });
      s = first;
    };
    again({ type: 'play', turn: s.turn, card: s.hands.p1[3] });
    again({ type: 'draw', turn: s.turn }, 'p2');
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, NaN, Infinity, -1, 1.5, 1e99, '3', '__proto__', {}, [], [3], true];

  it('leaves the state alone in every phase', () => {
    const start = game.createInitialState(makeSeats(3), game.defaultOptions).state;
    const running = table('red 5', [['red 7', 'wild', 'red 1'], FILL, FILL2], { swaps: true, jumpIn: true });
    const exposed = play(table('red 5', [['red 1', 'red 2'], FILL, FILL2]), 'p1').state;
    const counted = play(table('red 5', [['red 1'], FILL, FILL2]), 'p1').state;
    for (const state of [start, running, exposed, counted]) {
      const before = JSON.stringify(state);
      const refused = (id: string, action: object) => expect(act(state, id, action).state).toBe(state);
      const [seven, wild] = state.hands.p1;
      for (const x of junk) {
        for (const type of ['play', 'draw', 'keep', 'call', 'catch', 'ready', x]) {
          refused('p1', { type, turn: x, deal: x, card: seven, color: 'red', swapWith: 'p2' });
        }
        refused('p1', { type: 'play', turn: state.turn, card: x, color: 'red' });
        refused('p1', { type: 'play', turn: state.turn, card: wild, color: x });
        refused('p1', { type: 'play', turn: state.turn, card: seven, swapWith: x });
      }
      for (const id of ['nobody', '__proto__', 'constructor']) {
        for (const type of ['play', 'draw', 'keep', 'call', 'catch', 'ready']) {
          refused(id, { type, turn: state.turn, deal: state.deal, card: seven });
        }
      }
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});

describe('what the room can see', () => {
  it('is the same whatever is in the hands and in the draw pile', () => {
    const s = table('red 5', [['red 1', 'red 2'], FILL, FILL2]);
    const other = { ...s, hands: { ...s.hands, p2: cards('wild', 'plus4', 'red skip') }, drawPile: [...s.drawPile].reverse() };
    expect(game.projectPublic(s)).toEqual(game.projectPublic(other));
    expect(game.projectPrivate(s, 'p1').hand).toEqual(s.hands.p1);
    expect(game.projectPrivate(s, 'stranger').hand).toEqual([]);
  });

  it('does not say which card somebody has drawn, only that it fits', () => {
    const drawing = table('red 5', [FILL, FILL2, FILL3]);
    const seen = [1, 9].map((rank) => {
      const { state, ...effects } = send(stackDeck(drawing, inDeck(drawing, (f) => f.color === 'red' && f.rank === rank)), 'p1', 'draw');
      return [game.projectPublic(state), game.projectPrivate(state, 'p2'), effects];
    });
    expect(seen[0]).toEqual(seen[1]);
  });

  it('gives nothing away through sounds, refusals and deadlines while somebody has to answer a +2', () => {
    const seen = [['blue plus2', 'blue 1'], ['green 9', 'blue 1']].map((secret) => {
      const { state, ...effects } = play(table('red 5', [['red plus2', ...FILL], secret, FILL2]), 'p1');
      return [game.projectPublic(state), effects];
    });
    expect(seen[0]).toEqual(seen[1]);
  });
});

describe('a pause', () => {
  it('moves every clock along', () => {
    const s = play(table('red 5', [['red 1', 'red 2'], FILL]), 'p1').state;
    const later = game.shiftDeadlines!(s, 5_000);
    expect(later.phaseDeadline! - s.phaseDeadline!).toBe(5_000);
    expect([later.turnStartedAt - s.turnStartedAt, later.closesAt - s.closesAt]).toEqual([5_000, 5_000]);
    expect(later.events[0].at - s.events[0].at).toBe(5_000);
    const over = { ...s, phaseDeadline: undefined };
    expect(game.shiftDeadlines!(over, 5_000).phaseDeadline).toBeUndefined();
  });
});

describe('AI players', () => {
  const think = (state: LastcardState, id: string, after = 10_000) => {
    vi.setSystemTime(state.turnStartedAt + after);
    return game.computeBotAction(state, id, makeSeats(state.seatOrder.length));
  };

  it('use only what their seat may know', () => {
    const s = table('red 5', [['red 1', 'red 9', 'wild', 'blue 5'], FILL, FILL2]);
    const other = { ...s, hands: { ...s.hands, p2: cards('wild', 'plus4', 'red skip') }, drawPile: [...s.drawPile].reverse() };
    for (let seed = 1; seed <= 20; seed++) {
      const moves = [s, other].map((state) => {
        const restore = seedRandom(seed);
        const move = think(state, 'p1');
        restore();
        return move;
      });
      expect(moves[0]).toEqual(moves[1]);
    }
  });

  it('take a moment, and longer while somebody can still be caught', () => {
    const s = table('red 5', [['red 1', 'red 2'], FILL, FILL2]);
    expect(think(s, 'p1', 1_000)).toBeNull();
    expect(think(s, 'p1', 2_700)).not.toBeNull();
    const exposed = play(s, 'p1').state;
    expect(think(exposed, 'p2', 3_000)?.type ?? 'catch').toBe('catch');
    expect(think(exposed, 'p2', 3_700)).not.toBeNull();
  });

  it('hit a neighbour who is about to go out', () => {
    const s = table('red 5', [['red plus2', 'red 9', 'red 8', 'red 4'], ['blue 1'], [...FILL, ...FILL2]]);
    for (let seed = 1; seed <= 10; seed++) {
      const restore = seedRandom(seed);
      expect(think(s, 'p1')).toMatchObject({ type: 'play', card: s.hands.p1[0] });
      restore();
    }
  });

  it('swap with whoever holds the fewest cards', () => {
    const s = table('red 5', [['red 7', ...FILL], [...FILL2, 'blue 1'], ['blue 2', 'blue 3']], { swaps: true });
    expect(think(s, 'p1')).toMatchObject({ type: 'play', swapWith: 'p3' });
  });

  it('sometimes forget to call, and are sometimes caught', () => {
    let [called, forgot, caught] = [0, 0, 0];
    for (let seed = 1; seed <= 40; seed++) {
      let last = 0;
      simulate(game, {
        players: 5,
        seed,
        options: { deals: 1 },
        onStep: ({ events, exposedId }, step) => {
          for (const e of events.filter((x) => x.id > last)) {
            if (e.type === 'call') called++;
            if (e.type === 'catch') caught++;
            last = e.id;
          }
          if (exposedId && step.state.events.at(-1)?.type === 'play') forgot++;
        },
      });
    }
    expect(called).toBeGreaterThan(forgot / 2);
    expect(forgot).toBeGreaterThan(0);
    expect(caught).toBeGreaterThan(0);
  });
});

describe('whole matches', () => {
  /** Nothing is lost or made up, only legal cards are played, and nobody sees more than they should. */
  function watch(players: number) {
    const deck = LASTCARD_DECK_SIZE * (players >= 8 ? 2 : 1);
    let before: LastcardState | null = null;
    return (state: LastcardState) => {
      const all = [...Object.values(state.hands).flat(), ...state.pile, ...state.drawPile];
      expect(all).toHaveLength(deck);
      expect(new Set(all).size).toBe(deck);
      const pub = game.projectPublic(state);
      expect(pub).not.toHaveProperty('hands');
      if (state.phase === 'play' || state.phase === 'deal') {
        expect(pub.result).toBeNull();
        expect(Object.values(pub.counts).every((n) => n > 0)).toBe(true);
      }
      const last = state.events.at(-1);
      if (before?.phase === 'play' && last?.type === 'play' && last.id > before.eventCount && !last.jumpedIn) {
        const top = before.pile.at(-1)!;
        expect(lastcardFits(last.card, { top, color: before.color, debt: before.debt })).toBe(true);
      }
      expect(JSON.parse(JSON.stringify(state))).toEqual(state);
      before = state;
    };
  }

  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])('end with fair shares for %i players', (players) => {
    for (const [seed, options] of [
      [1, {}],
      [2, { jumpIn: true, swaps: true }],
      [3, { stacking: false, swaps: true, deals: 1 }],
    ] as const) {
      const { state, scores } = simulate(game, { players, seed, options, onStep: watch(players) });
      expect(state.deal).toBe(state.options.deals);
      expect(state.rankings).toHaveLength(players);
      const shown = Object.fromEntries(state.rankings!.filter((r) => r.points > 0).map((r) => [r.playerId, r.points]));
      expect(scores).toEqual(shown);
      expect(Object.values(scores).length).toBeGreaterThan(0);
    }
  });

  it('are carried by the clock when people are absent', () => {
    for (const [players, absent] of [
      [2, ['p2']],
      [4, ['p1', 'p3']],
      [3, ['p1', 'p2', 'p3']],
    ] as const) {
      const { state, ms } = simulate(game, { players, seed: 5, absent: [...absent], onStep: watch(players) });
      expect(state.phase).toBe('game_over');
      expect(ms).toBeLessThan(25 * 60_000);
    }
  });
});
