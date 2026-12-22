import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eventText } from '../src/client/games/monopoly/text.js';
import { shiftGameDeadlines } from '../src/server/games/engine.js';
import { monopolyGame as game, startingCash, type MonopolyState } from '../src/server/games/monopoly.js';
import { seedRandom } from '../src/server/lib/random.js';
import {
  MONOPOLY_CARDS,
  MONOPOLY_PROPERTIES,
  MONOPOLY_SALARY,
  MONOPOLY_TILES,
  netWorthOf,
  ownedTiles,
  propertyAt,
  rentOf,
  rollMs,
  suggestSales,
  type MonopolyAction,
  type MonopolyDeck,
  type MonopolyEvent,
  type MonopolyPlayer,
} from '../src/shared/types/monopoly.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const NOW = 1_700_000_000_000;
let restoreRandom: () => void;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  restoreRandom = seedRandom(3);
});
afterEach(() => {
  vi.useRealTimers();
  restoreRandom();
});

type Owned = Record<number, [owner: string, floors?: number]>;

/** A match where p1 is about to roll and everybody has 5,000. */
function table(
  players: number,
  { owned = {}, each = {}, ...over }: Partial<Omit<MonopolyState, 'players'>> & {
    owned?: Owned;
    each?: Record<string, Partial<MonopolyPlayer>>;
  } = {},
): MonopolyState {
  const { state } = game.createInitialState(makeSeats(players), game.defaultOptions);
  const properties = { ...state.properties };
  for (const [index, [ownerId, floors = 0]] of Object.entries(owned)) properties[Number(index)] = { ownerId, floors };
  return {
    ...state,
    players: makeSeats(players).map((s, i) => ({
      ...state.players[i],
      playerId: s.id,
      color: i,
      cash: 5_000,
      ...each[s.id],
    })),
    properties,
    ...over,
  };
}

const act = (s: MonopolyState, id: string, action: MonopolyAction) =>
  game.applyAction(s, id, action, makeSeats(s.players.length));
const timeOut = (s: MonopolyState) => game.onTick!(s, s.phaseDeadline!, makeSeats(s.players.length))!;
const cashOf = (s: MonopolyState, id: string) => s.players.find((p) => p.playerId === id)!.cash;
const kinds = (s: MonopolyState) => s.log.map((e) => e.kind);
const activeId = (s: MonopolyState) => game.projectPublic(s).activePlayerId;

/** Rolls until the dice show this sum; `double` picks whether they must match. */
function roll(s: MonopolyState, sum: number, double = false, prepare?: (deck: MonopolyState) => void) {
  const id = s.players[s.cursor].playerId;
  for (let seed = 1; seed < 5_000; seed++) {
    const restore = seedRandom(seed);
    const from = structuredClone(s);
    prepare?.(from);
    const step = act(from, id, { type: 'roll', turn: s.turn });
    restore();
    const [a, b] = step.state.roll!.dice;
    if (a + b === sum && (a === b) === double) return step;
  }
  throw new Error(`no throw of ${sum}`);
}
/** Puts p1 on a tile with a plain throw of 5. */
const landOn = (s: MonopolyState, tile: number, prepare?: (deck: MonopolyState) => void) => {
  const players = s.players.map((p, i) => (i === s.cursor ? { ...p, position: tile - 5 } : p));
  return roll({ ...s, players }, 5, false, prepare);
};
const drawing = (deck: MonopolyDeck, index: number) => (s: MonopolyState) => {
  s.decks[deck] = [index];
};

/** p1 has just said no to the Amber Opera (price 1,200, opens at 600). */
function auction(players = 4, over: Parameters<typeof table>[1] = {}) {
  const { state } = landOn(table(players, over), 9);
  return act(state, 'p1', { type: 'decline', turn: state.turn }).state;
}
const bid = (s: MonopolyState, id: string, amount: number) => act(s, id, { type: 'bid', auction: s.auctionNo, amount });
const leave = (s: MonopolyState, id: string) => act(s, id, { type: 'leave', auction: s.auctionNo });

describe('starting', () => {
  it('lets somebody else start each match of the evening until everybody has', () => {
    const seats = makeSeats(5);
    const usedContent: string[] = [];
    for (let i = 0; i < 10; i++) {
      const { state, usedContent: used } = game.createInitialState(seats, game.defaultOptions, { language: 'zh', usedContent });
      expect(activeId(state)).toBe(used![0]);
      usedContent.push(...used!);
    }
    expect(new Set(usedContent.slice(0, 5)).size).toBe(5);
    expect(new Set(usedContent.slice(5)).size).toBe(5);
  });

  it('draws the first starter by lot', () => {
    const starters = new Set(
      Array.from({ length: 40 }, () => activeId(game.createInitialState(makeSeats(4), game.defaultOptions).state)),
    );
    expect(starters.size).toBe(4);
  });

  it('gives later starters a little more money and goes around clockwise', () => {
    const { state } = game.createInitialState(makeSeats(6), game.defaultOptions);
    const cash = state.players.map((p) => p.cash);
    expect(cash[0]).toBe(startingCash(6));
    expect(cash).toEqual([...cash].sort((a, b) => a - b));
    const seats = state.players.map((p) => p.color);
    seats.forEach((seat, i) => expect(seat).toBe((seats[0] + i) % 6));
  });
});

describe('the board', () => {
  it('has 28 tiles in order, and seven groups of two streets', () => {
    expect(MONOPOLY_TILES.map((t) => t.index)).toEqual(Array.from({ length: 28 }, (_, i) => i));
    const groups = MONOPOLY_PROPERTIES.flatMap((t) => (t.kind === 'street' ? [t.group] : []));
    expect(groups).toHaveLength(14);
    expect(new Set(groups).size).toBe(7);
  });

  it('is not sent to the clients with every update', () => {
    const pub = game.projectPublic(table(10));
    expect(JSON.stringify(pub)).not.toContain('Neon Alley');
    expect(pub).not.toHaveProperty('decks');
  });
});

describe('moving', () => {
  it('buys the property somebody lands on, by name', () => {
    const landed = landOn(table(3), 9).state;
    expect(landed.phase).toBe('buy');
    const { state } = act(landed, 'p1', { type: 'buy', turn: landed.turn });
    expect(state.properties[9].ownerId).toBe('p1');
    expect(cashOf(state, 'p1')).toBe(3_800);
    const text = eventText(state.log.find((e) => e.kind === 'bought')!, (id) => `<${id}>`);
    expect(text.zh).toContain('<p1>');
    expect(text.zh).toContain('琥珀歌剧院');
    expect(text.en).toContain('<p1> bought Amber Opera');
  });

  it('pays rent to the owner and says who paid whom', () => {
    const { state } = landOn(table(3, { owned: { 9: ['p2'] } }), 9);
    expect(cashOf(state, 'p1')).toBe(4_800);
    expect(cashOf(state, 'p2')).toBe(5_200);
    const text = eventText(state.log.at(-1)!, (id) => `<${id}>`);
    expect(text.en).toBe('<p1> landed on Amber Opera and paid <p2> ¥200');
  });

  it('mentions the salary even when the same throw ends on a property', () => {
    const { state } = roll(table(3, { owned: { 3: ['p2'] }, each: { p1: { position: 26 } } }), 5);
    expect(cashOf(state, 'p1')).toBe(5_000 + MONOPOLY_SALARY - 100);
    expect(kinds(state)).toEqual(expect.arrayContaining(['salary', 'rent']));
  });

  it('puts taxes into the pot and pays the pot out on the square', () => {
    const taxed = landOn(table(3), 20).state;
    expect([cashOf(taxed, 'p1'), taxed.pot]).toEqual([4_500, 1_000]);
    const won = landOn(table(3, { pot: 1_700 }), 14).state;
    expect([cashOf(won, 'p1'), won.pot]).toEqual([6_700, 500]);
  });

  it.each([
    ['chance', 0, 6_000],
    ['chance', 1, 4_500],
    ['chance', 7, 5_400],
    ['chance', 8, 5_600],
    ['vault', 6, 4_550],
  ] as const)('plays the %s card %i', (deck, index, cash) => {
    const start = table(3, { owned: { 1: ['p1', 2], 3: ['p1', 1] } });
    const { state } = landOn(start, deck === 'chance' ? 11 : 18, drawing(deck, index));
    expect(cashOf(state, 'p1')).toBe(cash);
    expect(state.log.at(-1)!.kind).toBe('card');
  });

  it('settles whatever is on the tile a card sends somebody to', () => {
    const { state } = landOn(table(3, { owned: { 27: ['p3'] } }), 11, drawing('chance', 5));
    expect(state.roll).toMatchObject({ steps: 5, hop: 27 });
    expect(cashOf(state, 'p3')).toBe(5_620);
    const free = landOn(table(3), 11, drawing('chance', 4)).state;
    expect([free.phase, free.players[0].position]).toEqual(['buy', 25]);
  });

  it('gives the clock the time the screens need for the throw', () => {
    const { state } = landOn(table(3), 9);
    expect(state.phaseDeadline).toBe(NOW + rollMs(state.roll!) + 20_000);
  });

  it('charges the same surcharge on streets, stations and utilities', () => {
    const { properties } = table(2, { owned: { 1: ['p2'], 4: ['p2'], 7: ['p2'] } });
    for (const index of [1, 4, 7]) {
      const tile = propertyAt(index)!;
      expect(rentOf(properties, tile, 8, true)).toBeCloseTo(rentOf(properties, tile, 8, false) * 1.25, -1);
    }
  });

  it('doubles the rent of a complete set at every height', () => {
    for (const floors of [0, 1, 2, 3]) {
      const half = table(2, { owned: { 1: ['p1', floors] } }).properties;
      const whole = table(2, { owned: { 1: ['p1', floors], 3: ['p1'] } }).properties;
      const tile = propertyAt(1)!;
      expect(rentOf(whole, tile, 7, false)).toBe(2 * rentOf(half, tile, 7, false));
    }
  });
});

describe('what the host voice says', () => {
  const arrival = (s: MonopolyState) => NOW + rollMs(s.roll!);
  const tick = (s: MonopolyState, now: number) => game.onTick!(s, now, []);

  it.each([
    ['bankrupt', { owned: { 21: ['p2', 3] } as Owned, each: { p1: { cash: 10 } } }],
    ['auction_open', { each: { p1: { cash: 10 } } }],
  ])('waits with "%s" until the piece has arrived', (clip, over) => {
    const landed = landOn(table(3, over), 21);
    expect(landed.voiceClip).toBeUndefined();
    expect(tick(landed.state, arrival(landed.state) - 1)).toBeNull();
    const spoken = tick(landed.state, arrival(landed.state))!;
    expect([spoken.voiceClip, spoken.state.phase]).toEqual([clip, landed.state.phase]);
    expect(tick(spoken.state, arrival(landed.state) + 100)).toBeNull();
  });

  it('does not come early after a pause, or late once the game has moved on', () => {
    const { state } = landOn(table(3, { each: { p1: { cash: 10 } } }), 21);
    const resumed = shiftGameDeadlines(game, state, 60_000);
    expect(tick(resumed, arrival(state) + 59_999)).toBeNull();
    expect(tick(resumed, arrival(state) + 60_000)!.voiceClip).toBe('auction_open');
    const over = ['p2', 'p3'].reduce((s, id) => leave(s, id).state, state);
    expect(over.phase).toBe('show');
    expect(tick(over, arrival(state))).toBeNull();
  });
});

describe('doubles and jail', () => {
  it('gives another go after doubles', () => {
    const landed = roll(table(3), 2, true).state;
    const next = timeOut(landed).state;
    expect([next.phase, activeId(next)]).toEqual(['roll', 'p1']);
    expect(game.projectPublic(next).rollAgain).toBe(true);
  });

  it('sends the third double to jail, and nobody is told to roll again', () => {
    const { state } = roll(table(3, { doubles: 2, each: { p1: { position: 1 } } }), 4, true);
    expect(state.players[0]).toMatchObject({ position: 8, inJail: true });
    expect(game.projectPublic(state).rollAgain).toBe(false);
    expect(activeId(timeOut(state).state)).toBe('p2');
  });

  it('leaves jail with doubles, but without another go', () => {
    const { state } = roll(table(3, { each: { p1: { position: 8, inJail: true } } }), 6, true);
    expect(state.players[0]).toMatchObject({ position: 14, inJail: false });
    expect(activeId(timeOut(state).state)).toBe('p2');
  });

  it('stays twice at most', () => {
    let s = table(2, { each: { p1: { position: 8, inJail: true } } });
    for (const attempt of [1, 2]) {
      s = { ...roll(s, 7).state, phase: 'roll' };
      expect(s.players[0]).toMatchObject({ inJail: true, jailTurns: attempt, position: 8 });
    }
    expect(roll(s, 6 + 1).state.players[0]).toMatchObject({ inJail: false, position: 15 });
  });

  it('can be left with cash or a card, before a normal throw', () => {
    const jailed = table(3, { each: { p1: { position: 8, inJail: true, pardons: 1 } } });
    const paid = act(jailed, 'p1', { type: 'bail', turn: jailed.turn, pay: 'cash' }).state;
    expect([paid.players[0].inJail, cashOf(paid, 'p1'), paid.pot, paid.phase]).toEqual([false, 4_700, 800, 'roll']);
    const carded = act(jailed, 'p1', { type: 'bail', turn: jailed.turn, pay: 'card' }).state;
    expect([carded.players[0].pardons, cashOf(carded, 'p1')]).toEqual([0, 5_000]);
  });

  it('an AI player uses a release card even when it is short of cash', () => {
    const s = table(3, { each: { p1: { position: 8, inJail: true, pardons: 1, cash: 200 } } });
    expect(game.computeBotAction(s, 'p1', [])).toEqual({ type: 'bail', turn: s.turn, pay: 'card' });
  });
});

describe('taps that come twice or too late', () => {
  it('ignores the second tap of every double tap', () => {
    const s = table(3, { owned: { 1: ['p1'] } });
    const rolled = landOn(s, 9).state;
    expect(act(rolled, 'p1', { type: 'roll', turn: s.turn }).state).toBe(rolled);
    // The tap on "roll" must never buy, not even when it is sent as a purchase.
    expect(act(rolled, 'p1', { type: 'buy', turn: s.turn })).toEqual({ state: rolled });
    const bought = act(rolled, 'p1', { type: 'buy', turn: rolled.turn }).state;
    expect(act(bought, 'p1', { type: 'buy', turn: rolled.turn })).toEqual({ state: bought });
    expect(act(bought, 'p1', { type: 'build', turn: rolled.turn, tile: 9 })).toEqual({ state: bought });

    const built = act(s, 'p1', { type: 'build', turn: s.turn, tile: 1 }).state;
    expect(act(built, 'p1', { type: 'build', turn: s.turn, tile: 1 })).toEqual({ state: built });
  });

  it('does not let a late tap reach the next auction', () => {
    const s = auction();
    expect(act(s, 'p2', { type: 'bid', auction: s.auctionNo - 1, amount: 900 })).toEqual({ state: s });
    expect(act(s, 'p2', { type: 'leave', auction: s.auctionNo - 1 })).toEqual({ state: s });
  });
});

describe('auctions', () => {
  it('starts at half price when the lander declines, and everybody may bid', () => {
    const s = auction();
    expect(s.auction).toMatchObject({ tile: 9, minBid: 600, reason: 'declined' });
    expect(bid(s, 'p2', 500).error).toBeDefined();
    expect(bid(s, 'p1', 600).state.auction!.leaderId).toBe('p1');
  });

  it('starts at once when the lander cannot afford it', () => {
    const { state } = landOn(table(3, { each: { p1: { cash: 700 } } }), 9);
    expect(state.auction).toMatchObject({ tile: 9, reason: 'short' });
  });

  it('takes the amount on the button and refuses it once somebody was faster', () => {
    const s = bid(auction(), 'p2', 700).state;
    const faster = bid(s, 'p3', 1_000).state;
    const late = bid(faster, 'p4', 800);
    expect(late.state).toBe(faster);
    expect(late.error!.en).toContain('1100');
    expect(bid(faster, 'p4', 1_100).state.auction).toMatchObject({ highestBid: 1_100, leaderId: 'p4' });
  });

  it('never lets the leader outbid themselves', () => {
    const s = bid(auction(), 'p2', 700).state;
    const again = bid(s, 'p2', 1_200);
    expect(again.error).toBeDefined();
    expect(again.state).toBe(s);
  });

  it('is over as soon as nobody else can or wants to bid', () => {
    const poor = { p1: { cash: 5_000 }, p3: { cash: 650 }, p4: { cash: 100 } };
    const open = bid(auction(4, { each: poor }), 'p2', 600).state;
    expect(open.phase).toBe('auction');
    const { state, sfx } = leave(open, 'p1');
    expect([state.phase, sfx]).toEqual(['show', 'gavelBang']);
    expect(state.properties[9].ownerId).toBe('p2');
    expect(cashOf(state, 'p2')).toBe(4_400);
  });

  it('is over right after a bid nobody can top', () => {
    const s = auction(3, { each: { p2: { cash: 900 }, p3: { cash: 850 } } });
    expect(bid(s, 'p1', 900).state.properties[9].ownerId).toBe('p1');
  });

  it('leaves the property free when everybody passes', () => {
    let s = auction(3);
    for (const id of ['p1', 'p2', 'p3']) s = leave(s, id).state;
    expect(s.properties[9].ownerId).toBeNull();
    expect(s.log.at(-1)!.kind).toBe('auction_unsold');
  });

  it('keeps the rest of the clock when a pause moved the deadline', () => {
    const s = auction();
    const resumed = { ...s, phaseDeadline: s.phaseDeadline! + 60_000 };
    vi.setSystemTime(NOW + 60_000);
    expect(bid(resumed, 'p2', 600).state.phaseDeadline).toBe(resumed.phaseDeadline);
  });

  it('gives the others time to answer a late bid', () => {
    const s = auction();
    vi.setSystemTime(s.phaseDeadline! - 500);
    expect(bid(s, 'p2', 600).state.phaseDeadline).toBe(s.phaseDeadline! - 500 + 7_000);
  });

  it('sells one free property at the end of every round but the last', () => {
    const s = table(3, { cursor: 2, phase: 'show' });
    const { state } = timeOut(s);
    expect([state.phase, state.auction!.reason, state.round]).toEqual(['auction', 'round', 1]);
    const next = timeOut(timeOut(state).state).state;
    expect([next.phase, next.round, activeId(next)]).toEqual(['roll', 2, 'p1']);
    expect(timeOut({ ...s, round: s.maxRounds }).state.phase).toBe('game_over');
  });

  it('is not held when nobody at the table could bid', () => {
    const each = { p1: { cash: 100 }, p2: { cash: 100 }, p3: { cash: 100 } };
    const { state } = landOn(table(3, { each }), 9);
    expect([state.phase, state.auction]).toEqual(['show', null]);
    expect(state.log.at(-1)).toMatchObject({ kind: 'no_buyer', playerId: 'p1', tile: 9 });
  });
});

describe('building', () => {
  it('is offered before every throw, once per turn, whatever happened last time', () => {
    const s = table(3, { owned: { 1: ['p1'], 3: ['p2'] } });
    const { state } = act(s, 'p1', { type: 'build', turn: s.turn, tile: 1 });
    expect(state.properties[1].floors).toBe(1);
    expect(cashOf(state, 'p1')).toBe(4_700);
    expect([state.phase, activeId(state)]).toEqual(['roll', 'p1']);
    expect(act(state, 'p1', { type: 'build', turn: state.turn, tile: 1 }).error).toBeDefined();
  });

  it('is refused on foreign, full, unaffordable and unbuildable tiles', () => {
    const s = table(3, { owned: { 1: ['p1', 3], 3: ['p2'], 4: ['p1'], 27: ['p1'] }, each: { p1: { cash: 1_000 } } });
    for (const tile of [1, 3, 4, 27, 9]) {
      expect(act(s, 'p1', { type: 'build', turn: s.turn, tile }).error).toBeDefined();
    }
  });
});

describe('offers', () => {
  const offered = (price = 1_500) => {
    const s = table(3, { owned: { 1: ['p1'], 3: ['p2', 1] } });
    return act(s, 'p1', { type: 'offer', turn: s.turn, tile: 3, price }).state;
  };

  it('moves the property with its floors when the owner accepts', () => {
    const s = offered();
    const { state } = act(s, 'p2', { type: 'answer', turn: s.turn, accept: true });
    expect(state.properties[3]).toEqual({ ownerId: 'p1', floors: 1 });
    expect([cashOf(state, 'p1'), cashOf(state, 'p2')]).toEqual([3_500, 6_500]);
    expect(state.log.at(-1)).toMatchObject({ kind: 'set', playerId: 'p1', group: 'violet' });
    expect([state.phase, activeId(state)]).toEqual(['roll', 'p1']);
  });

  it('changes nothing when the owner refuses or does not answer', () => {
    const s = offered();
    const refused = act(s, 'p2', { type: 'answer', turn: s.turn, accept: false }).state;
    const silent = timeOut(s).state;
    for (const state of [refused, silent]) {
      expect(state.properties[3].ownerId).toBe('p2');
      expect(cashOf(state, 'p1')).toBe(5_000);
      expect(state.phase).toBe('roll');
    }
    expect(silent.log.at(-1)).toMatchObject({ kind: 'offer_no', timedOut: true });
  });

  it('is limited to one extra per turn, to cash in hand, and to other people’s property', () => {
    const s = table(3, { owned: { 1: ['p1'], 3: ['p2'] } });
    const offer = (tile: number, price: number) => act(s, 'p1', { type: 'offer', turn: s.turn, tile, price }).error;
    expect(offer(3, 5_001)).toBeDefined();
    expect(offer(1, 500)).toBeDefined();
    expect(offer(9, 500)).toBeDefined();
    expect(offer(0, 500)).toBeDefined();
    const asked = offered();
    const back = act(asked, 'p2', { type: 'answer', turn: asked.turn, accept: false }).state;
    expect(act(back, 'p1', { type: 'build', turn: back.turn, tile: 1 }).error).toBeDefined();
  });

  it('can only be answered by the owner', () => {
    const s = offered();
    expect(act(s, 'p3', { type: 'answer', turn: s.turn, accept: true }).state).toBe(s);
    expect(act(s, 'p1', { type: 'answer', turn: s.turn, accept: true }).state).toBe(s);
  });

  it('is not repeated by AI players who were refused twice', () => {
    const s = table(2, {
      owned: { 1: ['p1'], 3: ['p2'] },
      each: { p1: { cash: 9_000 } },
      refusals: { 'p1:3': { price: 900, times: 2 } },
    });
    expect(game.computeBotAction(s, 'p1', [])!.type).not.toBe('offer');
    expect(game.computeBotAction({ ...s, refusals: {} }, 'p1', [])).toMatchObject({ type: 'offer', tile: 3 });
  });
});

describe('running out of money', () => {
  // Skyline Tower with two floors costs 1,760.
  const broke = (owned: Owned, cash = 100) =>
    landOn(table(3, { owned: { 21: ['p2', 2], ...owned }, each: { p1: { cash } } }), 21).state;

  it('lets the debtor choose what to sell, and says what it was', () => {
    const s = broke({ 1: ['p1', 2], 9: ['p1'], 13: ['p1'], 27: ['p1'] });
    expect([s.phase, s.debt!.amount]).toEqual(['debt', 1_760]);
    const sales = [
      { tile: 27, floors: 0, land: true },
      { tile: 1, floors: 1, land: false },
    ];
    const { state } = act(s, 'p1', { type: 'sell', turn: s.turn, sales });
    expect(cashOf(state, 'p1')).toBe(100 + 1_600 + 150 - 1_760);
    expect(cashOf(state, 'p2')).toBe(6_760);
    expect(state.properties[27].ownerId).toBeNull();
    expect(state.properties[1]).toEqual({ ownerId: 'p1', floors: 1 });
    const text = eventText(state.log.find((e) => e.kind === 'sold')!, (id) => `<${id}>`);
    expect(text.en).toContain('<p1> sold Imperial Peak and 1 floor of Neon Alley for ¥1,750');
  });

  it('refuses a choice that does not cover the debt', () => {
    const s = broke({ 9: ['p1'], 27: ['p1'] });
    const result = act(s, 'p1', { type: 'sell', turn: s.turn, sales: [{ tile: 9, floors: 0, land: true }] });
    expect(result.error).toBeDefined();
    expect(result.state).toBe(s);
  });

  it('sells sensibly when the clock runs out, sets last, and says that it was automatic', () => {
    const s = broke({ 1: ['p1'], 3: ['p1'], 13: ['p1'], 27: ['p1'] }, 900);
    const { state } = timeOut(s);
    expect(ownedTiles(state.properties, 'p1').map((t) => t.index)).toEqual([1, 3, 13]);
    expect(state.log.find((e) => e.kind === 'sold')).toMatchObject({ timedOut: true });
  });

  it('suggests no more than needed', () => {
    const { properties } = table(2, { owned: { 1: ['p1'], 9: ['p1', 3], 27: ['p1'] } });
    expect(suggestSales(properties, 'p1', 200)).toEqual([{ tile: 9, floors: 1, land: false }]);
    expect(suggestSales(properties, 'p1', 280)).toEqual([{ tile: 1, floors: 0, land: true }]);
  });

  it('is bankrupt when everything together is not enough', () => {
    const s = broke({ 1: ['p1', 1] });
    expect(s.players[0]).toMatchObject({ cash: 0, outPlace: 3 });
    expect(cashOf(s, 'p2')).toBe(5_000 + 100 + 300 + 150);
    expect(s.properties[1]).toEqual({ ownerId: null, floors: 0 });
    const text = eventText(s.log.at(-1)!, (id) => `<${id}>`);
    expect(text.zh).toContain('破产');
    expect(text.zh).toContain('霓虹夜市');
    expect(act(s, 'p1', { type: 'roll', turn: s.turn }).error!.en).toContain('out of the game');
    expect(game.computeBotAction(s, 'p1', [])).toBeNull();
  });
});

describe('the end', () => {
  const last = (each: Record<string, Partial<MonopolyPlayer>>, players = 4) =>
    timeOut(table(players, { each, phase: 'show', cursor: players - 1, round: 99 }));

  it('ranks by total worth and shares places when it is equal', () => {
    const { state, scoreDeltas } = last({ p1: { cash: 3_000 }, p2: { cash: 6_000 }, p4: { cash: 6_000 } });
    expect(state.rankings!.map((r) => [r.playerId, r.place])).toEqual([['p2', 1], ['p4', 1], ['p3', 3], ['p1', 4]]);
    expect(scoreDeltas).toEqual({ p2: 3, p4: 3, p3: 1 });
  });

  it('ranks bankrupt players by how long they lasted, without points', () => {
    const { state, scoreDeltas } = last({
      p1: { cash: 0, outPlace: 4 },
      p3: { cash: 0, outPlace: 2 },
      p4: { cash: 0, outPlace: 3 },
    });
    expect(state.rankings!.map((r) => r.playerId)).toEqual(['p2', 'p3', 'p4', 'p1']);
    expect(scoreDeltas).toEqual({ p2: 3 });
  });

  it('ends at once when one player is left', () => {
    const s = landOn(table(2, { owned: { 21: ['p2', 3] }, each: { p1: { cash: 10 } } }), 21).state;
    expect(s.phase).toBe('show');
    const over = timeOut(s);
    expect([over.state.phase, over.voiceClip]).toEqual(['game_over', 'tycoon_winner']);
    expect(over.scoreDeltas).toEqual({ p2: 3 });
    expect(timeOut({ ...over.state, phaseDeadline: NOW }).state.phase).toBe('game_over');
  });
});

describe('players who are not there', () => {
  it('moves for them, then waits only briefly until they tap again', () => {
    const s = table(3);
    const rolled = timeOut(s).state;
    expect(game.projectPublic(rolled).players[0].away).toBe(true);
    const again = { ...rolled, phase: 'show' as const, cursor: 2, roundAuctionDone: true };
    const next = timeOut(again).state;
    expect([activeId(next), next.phaseDeadline]).toEqual(['p1', NOW + 6_000]);
    const back = act(next, 'p1', { type: 'back' }).state;
    expect(back.awayIds).toEqual([]);
    expect(back.phaseDeadline).toBe(NOW + 15_000);
  });

  it('does not buy for them and does not wait for them in auctions', () => {
    const landed = landOn(table(3), 9).state;
    const { state } = timeOut(landed);
    expect(state.log.find((e) => e.kind === 'declined')).toMatchObject({ timedOut: true });
    expect(state.auction!.outIds).toEqual(['p1']);
    expect(bid(state, 'p1', 600).state.auction!.leaderId).toBe('p1');
  });

  it('takes "not for me" from somebody who was away as a sign that they are back', () => {
    const { state } = timeOut(landOn(table(3), 9).state);
    const back = leave(state, 'p1').state;
    expect(back.awayIds).toEqual([]);
    expect(back.auction!.outIds).toEqual(['p1']);
    expect(bid(back, 'p1', 600).error).toBeDefined();
  });
});

describe('a pause', () => {
  it('leaves exactly the time that was left, in every phase with a clock', () => {
    const owned: Owned = { 1: ['p1', 1], 3: ['p2'], 21: ['p2', 2], 27: ['p1'] };
    const start = table(3, { owned });
    const running = [
      start,
      landOn(start, 9).state,
      landOn(start, 14).state,
      bid(auction(3), 'p2', 600).state,
      act(start, 'p1', { type: 'offer', turn: start.turn, tile: 3, price: 900 }).state,
      landOn(table(3, { owned, each: { p1: { cash: 10 } } }), 21).state,
    ];
    expect(running.map((s) => s.phase)).toEqual(['roll', 'buy', 'show', 'auction', 'offer', 'debt']);
    for (const s of running) {
      const resumed = shiftGameDeadlines(game, s, 60_000);
      expect(resumed.phaseDeadline).toBe(s.phaseDeadline! + 60_000);
      expect(game.onTick!(resumed, s.phaseDeadline! + 59_999, [])?.state.phase ?? s.phase).toBe(s.phase);
      if (s.auction) expect(resumed.auction!.movedAt).toBe(s.auction.movedAt + 60_000);
    }
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, NaN, Infinity, -1, 1.5, 1e30, '1', 'abc', '__proto__', {}, [], true];
  const states = () => {
    const owned: Owned = { 1: ['p1', 1], 3: ['p2'], 21: ['p2', 2], 27: ['p1'] };
    const start = table(3, { owned });
    return [
      start,
      landOn(start, 9).state,
      bid(auction(3), 'p2', 600).state,
      act(start, 'p1', { type: 'offer', turn: start.turn, tile: 3, price: 900 }).state,
      landOn(table(3, { owned, each: { p1: { cash: 10 } } }), 21).state,
    ];
  };

  it('refuses every malformed field and leaves the state alone', () => {
    for (const s of states()) {
      const before = JSON.stringify(s);
      for (const bad of junk) {
        const turn = s.turn;
        const attempts = [
          { type: 'roll', turn: bad },
          { type: 'buy', turn: bad },
          { type: 'build', turn, tile: bad === 1 ? 'x' : bad },
          { type: 'offer', turn, tile: bad, price: 500 },
          { type: 'offer', turn, tile: 3, price: bad },
          { type: 'bail', turn, pay: bad },
          { type: 'answer', turn, accept: bad === true ? 'yes' : bad },
          { type: 'bid', auction: s.auctionNo, amount: bad },
          { type: 'bid', auction: bad, amount: 700 },
          { type: 'leave', auction: bad },
          { type: 'sell', turn, sales: bad },
          { type: 'sell', turn, sales: [bad] },
          { type: 'sell', turn, sales: [{ tile: bad, floors: 0, land: true }] },
          { type: 'sell', turn, sales: [{ tile: 27, floors: bad, land: true }] },
          { type: 'sell', turn, sales: [{ tile: 27, floors: 0, land: bad === true ? 1 : bad }] },
          { type: String(bad), turn },
        ];
        for (const action of attempts) {
          for (const id of ['p1', 'p2', 'nobody', '__proto__']) {
            expect(act(s, id, action as unknown as MonopolyAction).state).toBe(s);
          }
        }
      }
      expect(JSON.stringify(s)).toBe(before);
    }
  });

  it('does not sell the same thing twice, other people’s property, or land under standing floors', () => {
    const s = states()[4];
    const land = (tile: number, floors = 0) => ({ tile, floors, land: true });
    for (const sales of [[land(27), land(27)], [land(3), land(27)], [land(1, 0), land(27)], [land(1, 2), land(27)]]) {
      expect(act(s, 'p1', { type: 'sell', turn: s.turn, sales }).error).toBeDefined();
    }
  });
});

describe('texts', () => {
  it('has a text for every card', () => {
    for (const deck of Object.keys(MONOPOLY_CARDS) as MonopolyDeck[]) {
      MONOPOLY_CARDS[deck].forEach((_, index) => {
        const event: MonopolyEvent = { kind: 'card', playerId: 'p1', card: { deck, index } };
        expect(eventText(event, () => 'Ann').en).toMatch(/^Ann: \S.{10}/);
      });
    }
  });

  it('says how much came together when everybody pays', () => {
    const event: MonopolyEvent = { kind: 'card', playerId: 'p1', card: { deck: 'chance', index: 7 }, amount: 350 };
    const { zh, en } = eventText(event, () => 'Ann');
    expect(zh).toContain('¥350');
    expect(en).toContain('¥350');
  });
});

describe('whole matches', () => {
  const check = (s: MonopolyState) => {
    for (const p of s.players) {
      if (!Number.isSafeInteger(p.cash) || p.cash < 0) throw new Error(`cash ${p.cash}`);
      if (p.outPlace !== undefined && ownedTiles(s.properties, p.playerId).length > 0) throw new Error('owns while out');
    }
    for (const [index, { ownerId, floors }] of Object.entries(s.properties)) {
      const tile = propertyAt(Number(index))!;
      if (floors < 0 || floors > 3 || (floors > 0 && (tile.kind !== 'street' || !ownerId))) throw new Error('floors');
    }
    if (s.phase !== 'game_over' && !s.phaseDeadline) throw new Error(`no deadline in ${s.phase}`);
    if (s.auction && s.auction.leaderId && cashOf(s, s.auction.leaderId) < s.auction.highestBid) throw new Error('bid');
    const { zh, en } = eventText(s.log.at(-1)!, (id) => id);
    if (/undefined|NaN/.test(zh + en)) throw new Error(en);
  };

  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])('%i AI players finish, with auctions and complete sets', (players) => {
    let auctions = 0;
    let sets = 0;
    for (const seed of [1, 2]) {
      const seen = new Set<number>();
      const { state, scores } = simulate(game, {
        players,
        seed,
        options: { length: 'short' },
        onStep: (s) => {
          check(s);
          for (const e of s.log) {
            if (seen.has(e.seq)) continue;
            seen.add(e.seq);
            if (e.kind === 'auction') auctions += 1;
            if (e.kind === 'set') sets += 1;
          }
        },
      });
      const { rankings } = state;
      expect(rankings).toHaveLength(players);
      expect(rankings![0].netWorth).toBe(
        Math.max(...state.players.map((p) => netWorthOf(state.properties, p))),
      );
      expect(Math.max(...Object.values(scores))).toBe(3);
    }
    expect(auctions).toBeGreaterThanOrEqual(8);
    expect(sets).toBeGreaterThanOrEqual(1);
  });

  it.each([2, 5, 10])('%i players: the events on screen explain every single yuan', (players) => {
    for (const length of ['short', 'long']) {
      const cash: Record<string, number> = {};
      let pot = 500;
      let told = 0;
      const book = (s: MonopolyState, e: MonopolyEvent) => {
        if (e.kind === 'opening') return;
        const payer = 'playerId' in e ? e.playerId! : '';
        if (e.kind === 'salary') cash[payer] += 1_500;
        if (e.kind === 'bought' || e.kind === 'auction_won' || e.kind === 'built') cash[payer] -= e.amount;
        if (e.kind === 'sold') cash[payer] += e.amount;
        if (e.kind === 'rent' || e.kind === 'offer_yes') {
          cash[payer] -= e.amount;
          cash[e.toId] += e.amount;
        }
        if (e.kind === 'tax' || (e.kind === 'freed' && e.how === 'cash')) {
          const amount = e.kind === 'tax' ? 500 : 300;
          cash[payer] -= amount;
          pot += amount;
        }
        if (e.kind === 'jackpot') {
          expect(e.amount).toBe(pot);
          cash[payer] += pot;
          pot = 500;
        }
        if (e.kind === 'card' && e.amount) {
          cash[payer] += e.amount;
          if (e.amount < 0) pot -= e.amount;
          if (e.toId) cash[e.toId] -= e.amount;
          const effect = MONOPOLY_CARDS[e.card.deck][e.card.index];
          if (effect.kind === 'collect') {
            for (const p of s.players) if (p.playerId !== payer) cash[p.playerId] -= Math.min(cash[p.playerId], effect.amount);
          }
        }
        if (e.kind === 'bankrupt') {
          // The unpaid sum was already booked for a card; what is there goes to the creditor.
          if (e.debt.reason === 'card') pot -= e.debt.amount;
          cash[payer] = 0;
          if (e.debt.toId) cash[e.debt.toId] += e.paid;
          else pot += e.paid;
        }
      };
      simulate(game, {
        players,
        seed: 11,
        options: { length, partyTurboRent: true },
        onStep: (s) => {
          if (told === 0) for (const p of s.players) cash[p.playerId] = p.cash;
          for (const e of s.log.filter((entry) => entry.seq > told)) book(s, e);
          told = s.logSeq;
          if (s.debt) return;
          expect(Object.fromEntries(s.players.map((p) => [p.playerId, p.cash]))).toEqual(cash);
          expect(s.pot).toBe(pot);
        },
      });
    }
  });

  it('is carried by the clock when nobody is there, in the usual time', () => {
    const { state, ms } = simulate(game, { players: 10, seed: 5, absent: makeSeats(10).map((s) => s.id) });
    expect(state.phase).toBe('game_over');
    expect(ms / 60_000).toBeLessThan(40);
  });

  it('is carried by the clock when some are missing', () => {
    const { state } = simulate(game, { players: 5, seed: 6, absent: ['p2', 'p4'], onStep: check });
    expect(state.phase).toBe('game_over');
  });

  it('can be skipped by the host in every phase', () => {
    let { state } = game.createInitialState(makeSeats(4), game.defaultOptions);
    for (let i = 0; i < 3_000 && state.phase !== 'game_over'; i++) state = game.forceSkipCurrent(state, []).state;
    expect(state.phase).toBe('game_over');
  });
});
