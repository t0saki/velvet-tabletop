import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jewelsGame as game, type JewelsState } from '../src/server/games/jewels.js';
import { usefulGems } from '../src/server/data/jewelsBots.js';
import { seedRandom } from '../src/server/lib/random.js';
import {
  JEWELS_CARDS,
  JEWELS_COLORS,
  JEWELS_GUESTS,
  JEWELS_GUEST_IDS,
  JEWELS_LAST_ROUND,
  JEWELS_LEVELS,
  JEWELS_TOKENS,
  countTokens,
  discountsOf,
  emptyPurse,
  quoteFor,
  type JewelsAction,
  type JewelsColor,
  type JewelsPurse,
  type JewelsToken,
} from '../src/shared/types/jewels.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const NOW = 1_700_000_000_000;
let restoreRandom: () => void;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  restoreRandom = seedRandom(5);
});
afterEach(() => {
  vi.useRealTimers();
  restoreRandom();
});

type Player = JewelsState['players'][string];
const purse = (some: Partial<JewelsPurse>): JewelsPurse => ({ ...emptyPurse(), ...some });

/** A fresh table where p1 starts. `players` changes what single players own. */
function table(
  count: number,
  players: Record<string, Partial<Player>> = {},
  over: Partial<JewelsState> = {},
  options: Partial<typeof game.defaultOptions> = {},
): JewelsState {
  const { state } = game.createInitialState(makeSeats(count), { ...game.defaultOptions, ...options });
  return {
    ...state,
    order: makeSeats(count).map((s) => s.id),
    currentPlayerId: 'p1',
    guests: [],
    players: Object.fromEntries(Object.entries(state.players).map(([id, p]) => [id, { ...p, ...players[id] }])),
    ...over,
  };
}

type Unsent = JewelsAction extends infer A ? (A extends { turn: number } ? Omit<A, 'turn'> : A) : never;
const act = (state: JewelsState, id: string, action: Unsent | Record<string, unknown>) =>
  game.applyAction(state, id, { turn: state.turn, ...action } as JewelsAction, makeSeats(state.order.length));
/** The move of whoever's turn it is, which has to be accepted. */
function play(state: JewelsState, action: Unsent): JewelsState {
  const result = act(state, state.currentPlayerId!, action);
  expect(result.error).toBeUndefined();
  return result.state;
}
const take = (gems: JewelsColor[], giveBack: JewelsToken[] = []): Unsent => ({ type: 'take', gems, giveBack });
const refuses = (state: JewelsState, id: string, action: Unsent | Record<string, unknown>) => {
  const result = act(state, id, action);
  expect(result.error, JSON.stringify(action)).toBeDefined();
  expect(result.state).toBe(state);
};
const timeOut = (state: JewelsState) => game.onTick!(state, state.phaseDeadline!, makeSeats(state.order.length))!;
/** Past the moments in which everybody only looks: a guest at the door, the last call. */
const settle = (state: JewelsState): JewelsState =>
  state.phase === 'visit' || state.phase === 'last_call' ? settle(timeOut(state).state) : state;

/** `count` cards of each given colour. */
const cardsOf = (wish: Partial<Record<JewelsColor, number>>) =>
  JEWELS_COLORS.flatMap((color) =>
    JEWELS_CARDS.filter((c) => c.color === color && c.level === 1 && c.points === 0)
      .slice(0, wish[color] ?? 0)
      .map((c) => c.id),
  );
const worth = (points: number, level = 3) => JEWELS_CARDS.find((c) => c.points === points && c.level === level)!;
/** Tokens that pay for a card exactly. */
const priceOf = (id: number) => purse(JEWELS_CARDS[id].cost);

describe('the cards and guests', () => {
  it('are 40, 30 and 20 cards, the same for every colour', () => {
    expect(JEWELS_LEVELS.map((l) => JEWELS_CARDS.filter((c) => c.level === l).length)).toEqual([40, 30, 20]);
    JEWELS_CARDS.forEach((card, i) => expect(card.id).toBe(i));
    for (const level of JEWELS_LEVELS) {
      const ofLevel = JEWELS_CARDS.filter((c) => c.level === level);
      const strength = JEWELS_COLORS.map((color) => ({
        cards: ofLevel.filter((c) => c.color === color).length,
        points: ofLevel.filter((c) => c.color === color).reduce((n, c) => n + c.points, 0),
        asked: ofLevel.reduce((n, c) => n + c.cost[color], 0),
      }));
      for (const one of strength) expect(one).toEqual(strength[0]);
    }
  });

  it('ask for every colour equally often among the guests', () => {
    const asked = JEWELS_COLORS.map((c) => JEWELS_GUEST_IDS.reduce((n, id) => n + (JEWELS_GUESTS[id][c] ?? 0), 0));
    expect(new Set(asked).size).toBe(1);
  });
});

describe('setting the table', () => {
  it.each([
    [2, 4, 5, 15],
    [3, 5, 5, 15],
    [4, 7, 5, 15],
    [5, 8, 6, 13],
    [6, 9, 6, 13],
  ])('for %i players lays out %i gems a colour, %i gold, and plays to %i', (players, gems, gold, target) => {
    const pub = game.projectPublic(game.createInitialState(makeSeats(players), game.defaultOptions).state);
    expect(pub.bank).toEqual({ ruby: gems, sapphire: gems, emerald: gems, pearl: gems, onyx: gems, gold });
    expect(pub.guests).toHaveLength(players + 1);
    expect(pub.deckLeft).toEqual({ 1: 36, 2: 26, 3: 16 });
    expect(pub.target).toBe(target);
  });

  it('follows the chosen target and turn time', () => {
    const { state } = game.createInitialState(makeSeats(6), { target: 18, turnSeconds: 60 });
    expect(game.projectPublic(state).target).toBe(18);
    expect(state.phaseDeadline! - NOW).toBe(60_000);
  });
});

describe('taking gems', () => {
  it('moves up to three different gems, or two of one colour from a pile of four', () => {
    let s = play(table(2), take(['ruby', 'onyx', 'pearl']));
    expect(s.players.p1.tokens).toEqual(purse({ ruby: 1, onyx: 1, pearl: 1 }));
    expect(s.bank).toMatchObject({ ruby: 3, onyx: 3, pearl: 3, emerald: 4 });
    expect(s.currentPlayerId).toBe('p2');
    refuses(s, 'p2', take(['ruby', 'ruby']));
    s = play(s, take(['emerald', 'emerald']));
    expect(s.players.p2.tokens.emerald).toBe(2);
    expect(play(s, take(['ruby'])).players.p1.tokens.ruby).toBe(2);
  });

  it('refuses other combinations, gold, and piles that are empty', () => {
    const s = table(4, {}, { bank: purse({ ruby: 7, sapphire: 0, emerald: 7, gold: 5 }) });
    for (const gems of [[], ['ruby', 'ruby', 'emerald'], ['ruby', 'ruby', 'ruby'], ['sapphire'], ['gold'], ['ruby', 'emerald', 'pearl', 'onyx']]) {
      refuses(s, 'p1', { type: 'take', gems, giveBack: [] });
    }
  });

  it('keeps ten at most: exactly the surplus goes back, of the player’s own choice', () => {
    const s = table(2, { p1: { tokens: purse({ ruby: 4, sapphire: 4, gold: 1 }) } });
    refuses(s, 'p1', take(['onyx', 'pearl', 'emerald']));
    refuses(s, 'p1', take(['onyx', 'pearl', 'emerald'], ['ruby']));
    refuses(s, 'p1', take(['onyx', 'pearl', 'emerald'], ['ruby', 'ruby', 'ruby']));
    refuses(s, 'p1', take(['onyx'], ['ruby']));
    refuses(s, 'p1', take(['onyx', 'pearl', 'emerald'], ['gold', 'gold']));
    const next = play(s, take(['onyx', 'pearl', 'emerald'], ['ruby', 'onyx']));
    expect(next.players.p1.tokens).toEqual(purse({ ruby: 3, sapphire: 4, emerald: 1, pearl: 1, gold: 1 }));
    expect(countTokens(next.players.p1.tokens)).toBe(10);
  });
});

describe('buying', () => {
  it('takes the price less the discounts, and gold only for what is missing', () => {
    const start = table(2);
    const cardId = start.shop[2][0]!;
    const { cost, color } = JEWELS_CARDS[cardId];
    const [first, second] = JEWELS_COLORS.filter((c) => cost[c] > 0);
    const s = {
      ...start,
      players: {
        ...start.players,
        p1: { ...start.players.p1, cards: cardsOf({ [first]: 1 }), tokens: purse({ ...cost, [first]: 5, [second]: cost[second] - 1, gold: 2 }) },
      },
    };
    const next = play(s, { type: 'buy', cardId });
    expect(next.players.p1.tokens).toMatchObject({ [first]: 5 - (cost[first] - 1), [second]: 0, gold: 1 });
    expect(next.players.p1.cards).toContain(cardId);
    expect(discountsOf(next.players.p1.cards)[color]).toBeGreaterThan(0);
    expect(next.shop[2][0]).toBe(start.decks[2][0]);
    expect(next.decks[2]).toHaveLength(25);
    expect(next.moves.at(-1)).toMatchObject({ kind: 'buy', cardId, level: 2, slot: 0 });
  });

  it('is free once the discounts cover the price', () => {
    const card = JEWELS_CARDS.find((c) => c.level === 1 && c.cost.ruby === 3)!;
    const s = table(2, { p1: { cards: cardsOf({ ruby: 4 }), reserved: [{ cardId: card.id, unseen: false }] } });
    const next = play(s, { type: 'buy', cardId: card.id });
    expect(next.players.p1).toMatchObject({ tokens: emptyPurse(), reserved: [] });
  });

  it('refuses what is too dear, gone, or in somebody else’s hand', () => {
    const s = table(2, { p2: { reserved: [{ cardId: 3, unseen: true }] }, p1: { tokens: purse({ ruby: 9 }) } });
    refuses(s, 'p1', { type: 'buy', cardId: s.shop[3][0]! });
    refuses(s, 'p1', { type: 'buy', cardId: s.decks[1][0] });
    refuses(s, 'p1', { type: 'buy', cardId: 3 });
  });

  it('fills a gap from the next deck when its own has run out, and leaves it only when that is empty too', () => {
    const s = table(2);
    const cardId = s.shop[1][2]!;
    const p1 = { ...s.players.p1, tokens: priceOf(cardId) };
    const poor = { ...s, decks: { ...s.decks, 1: [] }, players: { ...s.players, p1 } };
    const next = play(poor, { type: 'buy', cardId });
    expect(next.shop[1][2]).toBe(s.decks[2][0]);
    expect(next.decks[2]).toEqual(s.decks[2].slice(1));
    refuses(next, 'p2', { type: 'draw', level: 1, giveBack: [] });

    // The card is reserved out of the row it lies in, whatever its own level is.
    const reserved = play(next, { type: 'reserve', cardId: s.decks[2][0], giveBack: [] });
    expect(reserved.moves.at(-1)).toMatchObject({ level: 1, slot: 2, cardId: s.decks[2][0] });
    expect(reserved.shop[1][2]).toBe(s.decks[2][1]);

    const bare = play({ ...poor, decks: { 1: [], 2: [], 3: [] } }, { type: 'buy', cardId });
    expect(bare.shop[1][2]).toBeNull();
  });
});

describe('reserving', () => {
  it('puts an open card aside with a gold, up to three', () => {
    let s = table(2);
    for (const slot of [0, 1, 2]) {
      const cardId = s.shop[3][slot]!;
      s = play(s, { type: 'reserve', cardId, giveBack: [] });
      expect(s.shop[3][slot]).not.toBe(cardId);
      expect(s.players.p1.tokens.gold).toBe(slot + 1);
      s = play(s, take(['ruby']));
    }
    refuses(s, 'p1', { type: 'reserve', cardId: s.shop[1][0]!, giveBack: [] });
    refuses(s, 'p1', { type: 'draw', level: 1, giveBack: [] });
    expect(game.projectPublic(s).players[0].reserved.every((r) => r.cardId !== null)).toBe(true);
  });

  it('gives no gold when there is none, and asks for a gem back at ten', () => {
    const full = { p1: { tokens: purse({ ruby: 5, onyx: 5 }) } };
    const s = table(2, full);
    const cardId = s.shop[1][0]!;
    refuses(s, 'p1', { type: 'reserve', cardId, giveBack: [] });
    expect(play(s, { type: 'reserve', cardId, giveBack: ['onyx'] }).players.p1.tokens).toEqual(purse({ ruby: 5, onyx: 4, gold: 1 }));
    const dry = table(2, full, { bank: purse({ ruby: 4 }) });
    expect(play(dry, { type: 'reserve', cardId: dry.shop[1][0]!, giveBack: [] }).players.p1.tokens).toEqual(purse({ ruby: 5, onyx: 5 }));
  });

  it('keeps a card drawn from the deck secret from everybody else until the end', () => {
    const s = table(3);
    const top = s.decks[3][0];
    const next = play(s, { type: 'draw', level: 3, giveBack: [] });
    expect(game.projectPrivate(next, 'p1').reserved).toEqual([top]);
    expect(game.projectPrivate(next, 'p2').reserved).toEqual([]);
    const pub = game.projectPublic(next);
    expect(pub.players[0].reserved).toEqual([{ level: 3, cardId: null }]);
    expect(pub.moves.at(-1)).toMatchObject({ kind: 'reserve', cardId: null, level: 3 });
    const over = game.projectPublic({ ...next, phase: 'game_over' });
    expect(over.players[0].reserved).toEqual([{ level: 3, cardId: top }]);
  });
});

describe('guests', () => {
  const ready = { cards: cardsOf(JEWELS_GUESTS.duchess) };

  it('come by themselves at the end of a turn, whatever was done in it', () => {
    const s = play(table(2, { p1: ready }, { guests: ['duchess', 'admiral'] }), take(['ruby']));
    expect(s.players.p1.guests).toEqual(['duchess']);
    expect(s.guests).toEqual(['admiral']);
    expect(game.projectPublic(s).players[0].points).toBe(3);
    expect(s.moves.at(-1)).toMatchObject({ kind: 'take', guestId: 'duchess' });
    expect(settle(s).currentPlayerId).toBe('p2');
  });

  it('are shown to everybody before the next player’s time begins', () => {
    const s = play(table(2, { p1: ready }, { guests: ['duchess'] }), take(['ruby']));
    expect(s).toMatchObject({ phase: 'visit', currentPlayerId: 'p1' });
    for (const id of ['p1', 'p2']) expect(act(s, id, take(['ruby']))).toEqual({ state: s });
    expect(act(s, 'p2', { type: 'goal', cardId: s.shop[1][0] }).state.goals.p2).toBeDefined();
    vi.setSystemTime(s.phaseDeadline!);
    const next = timeOut(s).state;
    expect(next).toMatchObject({ phase: 'turn', currentPlayerId: 'p2' });
    expect(next.phaseDeadline! - Date.now()).toBe(40_000);
  });

  it('are chosen when several want to come, one per turn', () => {
    const both = { cards: cardsOf({ ruby: 4, sapphire: 4, emerald: 4 }) };
    const s = play(table(2, { p1: both }, { guests: ['duchess', 'admiral', 'pianist'] }), take(['ruby']));
    expect(s).toMatchObject({ phase: 'guest', currentPlayerId: 'p1', guestChoice: ['duchess', 'admiral'] });
    refuses(s, 'p1', { type: 'welcome', guestId: 'pianist' });
    refuses(s, 'p2', { type: 'welcome', guestId: 'duchess' });
    expect(act(s, 'p1', take(['ruby']))).toEqual({ state: s });
    const next = play(s, { type: 'welcome', guestId: 'admiral' });
    expect(next.players.p1.guests).toEqual(['admiral']);
    const again = play(play(settle(next), take(['pearl'])), take(['ruby']));
    expect(again.players.p1.guests).toEqual(['admiral', 'duchess']);
  });

  it('come even when the player does not choose in time', () => {
    const both = { cards: cardsOf({ ruby: 4, sapphire: 4, emerald: 4 }) };
    const s = play(table(2, { p1: both }, { guests: ['duchess', 'admiral'] }), take(['ruby']));
    const next = timeOut(s).state;
    expect(next.players.p1.guests).toEqual(['duchess']);
    expect(settle(next).currentPlayerId).toBe('p2');
  });
});

describe('the end', () => {
  const five = worth(5).id;
  const four = JEWELS_CARDS.filter((c) => c.points === 4).map((c) => c.id);

  it('finishes the round once somebody reaches the target', () => {
    const hand = [{ cardId: five, unseen: false }];
    const s = table(3, { p2: { cards: [four[0], four[1], worth(3).id], reserved: hand, tokens: priceOf(five) } }, { currentPlayerId: 'p2' });
    const bought = act(s, 'p2', { type: 'buy', cardId: five });
    expect(bought).toMatchObject({ sfx: 'gavelBang', voiceClip: 'jewels_last_round' });
    expect(bought.state).toMatchObject({ lastRound: true, currentPlayerId: 'p2', phase: 'last_call' });
    const last = settle(bought.state);
    expect(last).toMatchObject({ currentPlayerId: 'p3', phase: 'turn' });
    const closing = play(last, take(['ruby']));
    expect(closing).toMatchObject({ phase: 'closing', currentPlayerId: null });
    const end = timeOut(closing);
    expect(end.state.phase).toBe('game_over');
    expect(end.state.rankings![0]).toMatchObject({ playerId: 'p2', place: 1, score: 16, points: 2 });
    expect(end.scoreDeltas).toEqual({ p2: 2, p1: 1, p3: 1 });
  });

  it('calls the last round once, and not when nobody is left to play it', () => {
    const rich = { cards: [four[0], four[1], four[2], five], tokens: purse({ ruby: 1 }) };
    const s = settle(play(table(3, { p1: rich, p2: rich, p3: rich }), take(['ruby'])));
    const second = play(s, take(['onyx']));
    expect(second).toMatchObject({ phase: 'turn', currentPlayerId: 'p3' });
    expect(play(second, take(['pearl'])).phase).toBe('closing');
    expect(play(table(3, { p3: rich }, { currentPlayerId: 'p3' }), take(['ruby'])).phase).toBe('closing');
  });

  it('lets a guest be seen before the last call when the guest brings the last points', () => {
    const cards = [...cardsOf(JEWELS_GUESTS.duchess), four[0], four[1], four[2]];
    const s = play(table(2, { p1: { cards } }, { guests: ['duchess'], target: 15 }), take(['ruby']));
    expect(s).toMatchObject({ phase: 'visit', lastRound: false });
    expect(timeOut(s)).toMatchObject({ voiceClip: 'jewels_last_round', state: { phase: 'last_call', lastRound: true } });
  });

  it.each([
    [2, [1, 0]],
    [3, [2, 1, 0]],
    [4, [2, 1, 0, 0]],
    [5, [3, 2, 1, 0, 0]],
    [6, [3, 2, 1, 0, 0, 0]],
  ])('gives the first places of %i players match points', (count, expected) => {
    const ids = makeSeats(count).map((s) => s.id);
    // p1 owns the most points, the last player none.
    const threes = JEWELS_CARDS.filter((c) => c.points === 3).map((c) => c.id);
    const players = Object.fromEntries(ids.map((id, i) => [id, { cards: threes.slice(i, count - 1) }]));
    const closing = play(table(count, players, { currentPlayerId: ids.at(-1), lastRound: true }), take(['ruby']));
    const { state } = timeOut(closing);
    expect(state.rankings!.map((r) => r.playerId)).toEqual(ids);
    expect(state.rankings!.map((r) => r.points)).toEqual(expected);
  });

  it('puts fewer cards first on equal points, and shares a place when that is equal too', () => {
    const zero = cardsOf({ ruby: 2 });
    const s = table(
      5,
      { p1: { cards: [four[0], zero[0]] }, p2: { cards: [four[1]] }, p3: { cards: [four[2]] }, p4: { cards: [worth(3).id] } },
      { phase: 'closing' },
    );
    const end = timeOut(s);
    expect(end.state.rankings!.map((r) => [r.playerId, r.place, r.points])).toEqual([
      ['p2', 1, 3],
      ['p3', 1, 3],
      ['p1', 3, 1],
      ['p4', 4, 0],
      ['p5', 5, 0],
    ]);
    expect(end.scoreDeltas).toEqual({ p2: 3, p3: 3, p1: 1 });
  });

  it('comes after a fixed number of rounds at the latest', () => {
    let s = table(2, {}, { round: JEWELS_LAST_ROUND - 1, currentPlayerId: 'p2' });
    s = play(s, take(['ruby']));
    expect(s).toMatchObject({ round: JEWELS_LAST_ROUND, lastRound: true });
    expect(play(play(s, take(['ruby'])), take(['ruby'])).phase).toBe('closing');
  });
});

describe('goals', () => {
  it('are private, and tell when somebody else took the card', () => {
    const s = table(3);
    const cardId = s.shop[1][0]!;
    let next = act(s, 'p2', { type: 'goal', cardId }).state;
    expect(game.projectPrivate(next, 'p2').goal).toEqual({ cardId, takenBy: null });
    expect(game.projectPrivate(next, 'p1').goal).toBeNull();
    expect(JSON.stringify(game.projectPublic(next))).toBe(JSON.stringify(game.projectPublic(s)));
    next = play(next, { type: 'reserve', cardId, giveBack: [] });
    expect(game.projectPrivate(next, 'p2').goal).toEqual({ cardId, takenBy: 'p1' });
    expect(game.projectPrivate(play(next, take(['ruby'])), 'p2').goal).toBeNull();
    expect(act(next, 'p2', { type: 'goal', cardId: null }).state.goals).toEqual({});
  });

  it('stay with a card its owner reserves, and end when it is bought', () => {
    const s = table(2);
    const cardId = s.shop[1][0]!;
    let next = play(act(s, 'p1', { type: 'goal', cardId }).state, { type: 'reserve', cardId, giveBack: [] });
    expect(game.projectPrivate(next, 'p1').goal).toEqual({ cardId, takenBy: null });
    next = { ...next, currentPlayerId: 'p1', players: { ...next.players, p1: { ...next.players.p1, tokens: priceOf(cardId) } } };
    expect(game.projectPrivate(play(next, { type: 'buy', cardId }), 'p1').goal).toBeNull();
  });

  it('must be a card the player can see', () => {
    const s = table(2, { p2: { reserved: [{ cardId: 7, unseen: true }] } });
    refuses(s, 'p1', { type: 'goal', cardId: s.decks[1][0] });
    refuses(s, 'p1', { type: 'goal', cardId: 7 });
  });
});

describe('the clock', () => {
  it('gives useful gems once, the goal first, and passes the player over after that', () => {
    let s = table(2);
    const goal = JEWELS_CARDS[s.shop[3].find((id) => id !== null)!];
    s = act(s, 'p1', { type: 'goal', cardId: goal.id }).state;
    const step = timeOut(s);
    const move = step.state.moves.at(-1)!;
    expect(move).toMatchObject({ playerId: 'p1', kind: 'take', timedOut: true });
    expect(new Set(move.gained).size).toBe(3);
    const wanted = JEWELS_COLORS.filter((c) => goal.cost[c] > 0);
    const got = move.gained.filter((c) => (wanted as JewelsToken[]).includes(c));
    expect(got).toHaveLength(Math.min(3, wanted.length));

    s = play(step.state, take(['ruby']));
    expect(s.idleIds).toEqual(['p1']);
    expect(s.phaseDeadline! - NOW).toBe(10_000);
    s = timeOut(s).state;
    expect(s.moves.at(-1)).toMatchObject({ playerId: 'p1', kind: 'pass', timedOut: true });
  });

  it('gives full time again to somebody who is back', () => {
    const s = table(2, {}, { idleIds: ['p1', 'p2'], phaseDeadline: NOW + 3_000 });
    const back = act(s, 'p1', { type: 'back' }).state;
    expect(back).toMatchObject({ idleIds: ['p2'], phaseDeadline: NOW + 40_000 });
    expect(act(back, 'p1', { type: 'back' }).state).toBe(back);
    expect(act(back, 'p2', { type: 'back' }).state.phaseDeadline).toBe(NOW + 40_000);
    expect(play(s, take(['ruby'])).idleIds).toEqual(['p2']);
  });

  it('never hands out more than ten', () => {
    const s = table(2, { p1: { tokens: purse({ ruby: 4, onyx: 5 }) } });
    expect(timeOut(s).state.players.p1.tokens).toSatisfy((t: JewelsPurse) => countTokens(t) === 10);
    const full = table(2, { p1: { tokens: purse({ ruby: 5, onyx: 5 }) } });
    expect(timeOut(full).state.moves.at(-1)).toMatchObject({ kind: 'pass', timedOut: true });
    expect(usefulGems(game.projectPublic({ ...s, bank: emptyPurse() }), 'p1', null)).toEqual([]);
  });

  it('moves with a pause', () => {
    const s = table(2);
    const later = game.shiftDeadlines!(s, 5_000);
    expect(later.phaseDeadline! - s.phaseDeadline!).toBe(5_000);
    expect(later.turnStartedAt - s.turnStartedAt).toBe(5_000);
  });
});

describe('the moments in which everybody only looks', () => {
  const cards = [...cardsOf(JEWELS_GUESTS.duchess), ...JEWELS_CARDS.filter((c) => c.points === 4).slice(0, 3).map((c) => c.id)];
  const visit = () => play(table(3, { p1: { cards } }, { guests: ['duchess'], target: 15 }), take(['ruby']));

  it('take no moves, by nobody, and the AI waits', () => {
    for (const s of [visit(), timeOut(visit()).state]) {
      for (const id of ['p1', 'p2', 'p3']) {
        for (const move of [take(['onyx']), { type: 'pass' }, { type: 'welcome', guestId: 'duchess' }]) {
          expect(act(s, id, move)).toEqual({ state: s });
        }
        expect(game.computeBotAction(s, id, makeSeats(3))).toBeNull();
      }
    }
  });

  it('can be skipped by the host and are held by a pause', () => {
    const skipped = game.forceSkipCurrent!(visit(), makeSeats(3)).state;
    expect(skipped.phase).toBe('last_call');
    expect(game.forceSkipCurrent!(skipped, makeSeats(3)).state).toMatchObject({ phase: 'turn', currentPlayerId: 'p2' });
    for (const s of [visit(), skipped]) {
      const later = game.shiftDeadlines!(s, 60_000);
      expect(game.onTick!(later, s.phaseDeadline!, makeSeats(3))).toBeNull();
      expect(game.onTick!(later, s.phaseDeadline! + 60_000, makeSeats(3))).not.toBeNull();
    }
  });
});

describe('passing', () => {
  it('is only for those who can do nothing else', () => {
    refuses(table(2), 'p1', { type: 'pass' });
    const hand = [worth(5).id, worth(4).id, worth(3).id].map((cardId) => ({ cardId, unseen: false }));
    const stuck = table(2, { p1: { reserved: hand } }, { bank: emptyPurse() });
    expect(game.computeBotAction({ ...stuck, turnStartedAt: 0 }, 'p1', makeSeats(2))).toEqual({ type: 'pass', turn: stuck.turn });
    expect(play(stuck, { type: 'pass' }).currentPlayerId).toBe('p2');
  });
});

describe('what the table is told', () => {
  it('is the same whatever is hidden: decks, unseen cards and goals', () => {
    const start = table(3);
    const drawn = play(start, { type: 'draw', level: 2, giveBack: [] });
    const [top, next, ...rest] = start.decks[2];
    const other: JewelsState = {
      ...drawn,
      players: { ...drawn.players, p1: { ...drawn.players.p1, reserved: [{ cardId: next, unseen: true }] } },
      decks: { ...drawn.decks, 1: [...drawn.decks[1]].reverse(), 2: [...rest, top] },
      goals: { p2: { cardId: start.shop[1][0]!, takenBy: null }, p3: { cardId: start.shop[3][0]!, takenBy: 'p1' } },
    };
    expect(game.projectPublic(other)).toEqual(game.projectPublic(drawn));
    expect(game.projectPrivate(other, 'p1').goal).toBeNull();
    expect(game.projectPrivate(other, 'p2').reserved).toEqual([]);
    // Nor does the AI hesitate longer or shorter over them.
    for (const wait of [0, 1_000, 3_000, 5_000]) {
      vi.setSystemTime(NOW + wait);
      const acts = [drawn, other].map((s) => game.computeBotAction(s, 'p2', makeSeats(3)) !== null);
      expect(acts[0]).toBe(acts[1]);
    }
  });
});

describe('unwanted input', () => {
  const types = ['take', 'reserve', 'draw', 'buy', 'pass', 'welcome', 'goal'];
  const junk = [undefined, null, NaN, -1, 1.5, 1e99, '', 'ruby', '__proto__', {}, [], [null], ['ruby', 'ruby', 'ruby'], ['__proto__']];

  it('is refused without changing anything', () => {
    const s = table(3, { p1: { tokens: purse({ ruby: 5, onyx: 5 }) } });
    for (const type of types) {
      for (const value of junk) {
        const action = { type, gems: value, giveBack: value, cardId: value, level: value, guestId: value };
        const { state, error } = act(s, 'p1', action);
        if (type === 'goal' && value === null) continue;
        expect(error, `${type} ${JSON.stringify(value)}`).toBeDefined();
        expect(state).toBe(s);
      }
    }
    for (const type of ['__proto__', 'constructor', 'nothing']) expect(act(s, 'p1', { type })).toEqual({ state: s });
    for (const turn of [undefined, NaN, '1', 99]) refuses(s, 'p1', { ...take(['ruby'], ['onyx']), turn });
  });

  it('includes moves by others, by strangers, and after the end', () => {
    const s = table(3);
    refuses(s, 'p2', take(['ruby']));
    expect(act(s, 'nobody', take(['ruby']))).toEqual({ state: s });
    const over = { ...s, phase: 'game_over' as const };
    expect(act(over, 'p1', take(['ruby']))).toEqual({ state: over });
  });

  it('includes a second tap and a tap that comes too late', () => {
    const s = table(2);
    const next = play(s, take(['ruby', 'onyx']));
    expect(act(next, 'p1', { ...take(['ruby', 'onyx']), turn: s.turn })).toEqual({ state: next });
    const mine = play(next, take(['pearl']));
    expect(act(mine, 'p1', { ...take(['ruby', 'onyx']), turn: s.turn })).toEqual({ state: mine });
  });
});

describe('whole matches', () => {
  const initial = new Map<number, JewelsPurse>();

  /** Nothing is lost or doubled, nobody holds too much, and nobody is told an unseen card. */
  function checkTable(state: JewelsState) {
    const players = Object.values(state.players);
    const total = initial.get(players.length)!;
    for (const token of JEWELS_TOKENS) {
      const held = players.map((p) => p.tokens[token]);
      for (const n of [...held, state.bank[token]]) expect(n).toBeGreaterThanOrEqual(0);
      expect(held.reduce((a, b) => a + b, state.bank[token])).toBe(total[token]);
    }
    const cards = [
      ...JEWELS_LEVELS.flatMap((l) => [...state.shop[l].filter((id) => id !== null), ...state.decks[l]]),
      ...players.flatMap((p) => [...p.cards, ...p.reserved.map((r) => r.cardId)]),
    ];
    expect(new Set(cards).size).toBe(90);
    expect(cards).toHaveLength(90);
    for (const p of players) {
      expect(countTokens(p.tokens)).toBeLessThanOrEqual(10);
      expect(p.reserved.length).toBeLessThanOrEqual(3);
    }
    if (state.phase === 'game_over') return;
    const pub = game.projectPublic(state);
    const unseen = players.flatMap((p) => p.reserved.filter((r) => r.unseen).map((r) => r.cardId));
    const told = [...pub.players.flatMap((p) => p.reserved.map((r) => r.cardId)), ...pub.moves.map((m) => m.cardId)];
    for (const id of unseen) expect(told).not.toContain(id);
    expect(pub).not.toHaveProperty('decks');
    expect(pub).not.toHaveProperty('goals');
  }

  const run = (players: number, seed: number, more: object = {}) => {
    initial.set(players, game.createInitialState(makeSeats(players), game.defaultOptions).state.bank);
    return simulate(game, { players, seed, onStep: checkTable, ...more });
  };

  it.each([2, 3, 4, 5, 6])('end with a fair result for %i AI players', (players) => {
    for (const seed of [1, 2, 3]) {
      const { state, scores } = run(players, seed);
      const rankings = state.rankings!;
      expect(rankings).toHaveLength(players);
      expect(rankings[0].score).toBeGreaterThanOrEqual(state.target);
      expect(state.round).toBeLessThan(JEWELS_LAST_ROUND);
      expect(scores).toEqual(Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])));
    }
  });

  it.each([
    [2, 13],
    [2, 18],
    [6, 15],
    [6, 18],
  ])('end for %i players who play to %i', (players, target) => {
    const { state } = run(players, 4, { options: { target } });
    expect(state.rankings![0].score).toBeGreaterThanOrEqual(target);
    expect(state.round).toBeLessThan(JEWELS_LAST_ROUND);
  });

  it('end when some or all players are away', () => {
    expect(run(4, 8, { absent: ['p1', 'p3'] }).state.phase).toBe('game_over');
    const nobody = run(3, 9, { absent: ['p1', 'p2', 'p3'] });
    expect(nobody.state.round).toBe(JEWELS_LAST_ROUND);
    expect(nobody.state.rankings!.every((r) => r.place === 1)).toBe(true);
  });

  it('see the AI buy most of what it reserves instead of blocking cards', () => {
    const left = [11, 12, 13, 14, 15, 16].flatMap((seed) =>
      Object.values(run(4, seed).state.players).map((p) => p.reserved.length),
    );
    expect(left.reduce((a, b) => a + b, 0) / left.length).toBeLessThan(1.6);
  });

  it('let the AI buy what it can afford at the end', () => {
    const start = table(2, {}, { lastRound: true, turnStartedAt: 0 });
    const cardId = start.shop[3][1]!;
    const s = { ...start, players: { ...start.players, p1: { ...start.players.p1, tokens: priceOf(cardId) } } };
    expect(quoteFor(JEWELS_CARDS[cardId], game.projectPublic(s).players[0]).short).toBe(0);
    expect(game.computeBotAction(s, 'p1', makeSeats(2))).toMatchObject({ type: 'buy', cardId });
  });
});
