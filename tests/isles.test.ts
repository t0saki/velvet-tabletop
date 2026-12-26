import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ISLES_SUPPLY, dealIsland } from '../src/server/data/islesIsland.js';
import type { IslesPlayer, IslesState } from '../src/server/data/islesTable.js';
import { islesGame as game } from '../src/server/games/isles.js';
import { seedRandom } from '../src/server/lib/random.js';
import {
  ISLES_MAPS,
  ISLES_PIECES,
  ISLES_RESOURCES,
  buildingPoints,
  cardCount,
  exchangeRates,
  finaleMs,
  isFreeSpot,
  noCards,
  pipsOf,
  roadLengthOf,
  roadPaths,
  throwMs,
  villageSpots,
  type IslesCards,
  type IslesChanceKind,
  type IslesMove,
  type IslesOptions,
  type IslesResource,
} from '../src/shared/types/isles.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const map = ISLES_MAPS.small;
const cards = (some: Partial<IslesCards>): IslesCards => ({ ...noCards(), ...some });

function newMatch(players: number, options: Partial<IslesOptions> = {}) {
  return game.createInitialState(makeSeats(players), { ...game.defaultOptions, ...options }).state;
}
const active = (s: IslesState) => s.players[s.cursor];
const player = (s: IslesState, id: string) => s.players.find((p) => p.playerId === id)!;

/** A tap from a phone that is up to date. */
function tap(s: IslesState, id: string, move: IslesMove) {
  return game.applyAction(s, id, { ...move, step: s.step, move: player(s, id).moves }, []);
}
function done(s: IslesState, id: string, move: IslesMove): IslesState {
  const result = tap(s, id, move);
  if (result.error) throw new Error(`${move.type} refused: ${result.error.en}`);
  expect(result.state, move.type).not.toBe(s);
  return result.state;
}
const refused = (s: IslesState, id: string, move: IslesMove) => {
  const result = tap(s, id, move);
  expect(result.state).toBe(s);
  expect(result.error?.zh, JSON.stringify(move)).toBeTruthy();
  expect(result.error?.en).toBeTruthy();
};
const timeOut = (s: IslesState): IslesState => game.onTick!(s, s.phaseDeadline!, [])!.state;

/** A table in the building part of a turn, with `ready` in the active player's hand and nothing in the others'. */
function buildingTurn(players: number, ready: Partial<IslesCards> = {}): { s: IslesState; me: string; others: string[] } {
  let s = newMatch(players, { opening: 'quick' });
  s = timeOut(s);
  s = {
    ...s,
    phase: 'act',
    rolled: true,
    phaseDeadline: Date.now() + 90_000,
    players: s.players.map((p, i) => ({ ...p, cards: i === s.cursor ? cards(ready) : noCards() })),
  };
  return { s, me: active(s).playerId, others: s.players.map((p) => p.playerId).filter((id) => id !== active(s).playerId) };
}
const change = (s: IslesState, id: string, what: Partial<IslesPlayer>): IslesState => ({
  ...s,
  players: s.players.map((p) => (p.playerId === id ? { ...p, ...what } : p)),
});
/** Makes the next throw of the active player show this sum, and plays it to its end. */
function throwing(s: IslesState, sum: number): IslesState {
  const start: IslesState = { ...s, phase: 'roll', rolled: false };
  for (let seed = 1; seed < 500; seed++) {
    const restore = seedRandom(seed);
    const rolled = done(start, active(start).playerId, { type: 'roll' });
    restore();
    if (rolled.throw!.dice[0] + rolled.throw!.dice[1] === sum) return rolled;
  }
  throw new Error('no such throw');
}
const pathOf = (a: number, b: number) => map.spots[a].paths.find((p) => map.paths[p].ends.includes(b))!;
/** The paths along a walk over corners. */
const walk = (...spots: number[]) => spots.slice(1).map((spot, i) => pathOf(spots[i], spot));

let restoreRandom: () => void;
beforeEach(() => {
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
  restoreRandom = seedRandom(5);
});
afterEach(() => {
  restoreRandom();
  vi.useRealTimers();
});

describe('the island', () => {
  it('has the right numbers of everything', () => {
    expect([map.hexes.length, map.spots.length, map.paths.length, map.coast.length]).toEqual([19, 54, 72, 30]);
    const large = ISLES_MAPS.large;
    expect([large.hexes.length, large.spots.length, large.paths.length, large.coast.length]).toEqual([30, 80, 109, 38]);
  });

  it.each(['small', 'large'] as const)('is dealt fairly (%s)', (size) => {
    const { hexes, spots, paths } = ISLES_MAPS[size];
    for (let i = 0; i < 150; i++) {
      const { terrain, numbers, harbours } = dealIsland(size);
      const count = (list: readonly unknown[], x: unknown) => list.filter((y) => y === x).length;
      for (const [kind, often] of Object.entries(ISLES_SUPPLY[size].terrain)) expect(count(terrain, kind)).toBe(often);
      expect(numbers.filter((n) => n > 0).sort()).toEqual([...ISLES_SUPPLY[size].numbers].sort());
      for (const { id } of hexes) expect(numbers[id] === 0).toBe(terrain[id] === 'desert');
      for (const p of paths.filter((path) => path.hexes.length === 2)) {
        const [a, b] = p.hexes.map((h) => numbers[h]);
        expect(pipsOf(a) === 5 && pipsOf(b) === 5, 'two of the best numbers side by side').toBe(false);
        if (a > 0) expect(a).not.toBe(b);
      }
      for (const spot of spots) {
        expect(spot.hexes.reduce((n, h) => n + pipsOf(numbers[h]), 0)).toBeLessThanOrEqual(12);
      }
      const ends = harbours.flatMap((h) => paths[h.path].ends);
      expect(new Set(ends).size, 'harbours do not share a corner').toBe(ends.length);
      expect(harbours.every((h) => paths[h.path].hexes.length === 1)).toBe(true);
      for (const r of ISLES_RESOURCES) expect(harbours.some((h) => h.kind === r)).toBe(true);
    }
  });
});

describe('settling', () => {
  it('goes around once and back, and the second village pays at once', () => {
    let s = newMatch(4);
    const order = s.players.map((p) => p.playerId);
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      const me = active(s).playerId;
      seen.push(me);
      const spot = map.spots.find((x) => isFreeSpot(map, s.players, x.id))!;
      s = done(s, me, { type: 'village', spot: spot.id });
      const land = spot.hexes.filter((h) => s.island.terrain[h] !== 'desert').length;
      expect(cardCount(player(s, me).cards)).toBe(i < 4 ? 0 : land);
      // The road has to start at the new village.
      refused(s, me, { type: 'road', path: map.paths.find((p) => !p.ends.includes(spot.id))!.id });
      s = done(s, me, { type: 'road', path: spot.paths[0] });
    }
    expect(seen).toEqual([...order, ...[...order].reverse()]);
    expect(s.phase).toBe('roll');
    expect(active(s).playerId).toBe(order[0]);
  });

  it('keeps villages two roads apart', () => {
    let s = newMatch(3);
    const spot = map.spots[20];
    s = done(s, active(s).playerId, { type: 'village', spot: spot.id });
    s = done(s, active(s).playerId, { type: 'road', path: spot.paths[0] });
    refused(s, active(s).playerId, { type: 'village', spot: spot.id });
    for (const next of spot.next) refused(s, active(s).playerId, { type: 'village', spot: next });
    refused(s, player(s, s.players[2].playerId).playerId, { type: 'village', spot: 0 });
  });

  it('can be skipped, and then everyone has two villages, two roads and resources', () => {
    let s = newMatch(5, { opening: 'quick' });
    expect(s.phase).toBe('opening');
    for (const p of s.players) {
      expect([p.villages.length, p.roads.length]).toEqual([2, 2]);
      expect(cardCount(p.cards)).toBeGreaterThan(0);
    }
    s = timeOut(s);
    expect(s.phase).toBe('roll');
  });

  it('lets somebody else begin the next match', () => {
    const first = new Set<string>();
    let used: string[] = [];
    for (let i = 0; i < 4; i++) {
      const step = game.createInitialState(makeSeats(4), game.defaultOptions, { language: 'zh', usedContent: used });
      used = [...used, ...step.usedContent!];
      first.add(step.state.players[0].playerId);
    }
    expect(first.size).toBe(4);
  });
});

describe('a throw', () => {
  /** One player lives on hex 9 in the middle, the bank and everyone else are empty-handed. */
  function onHex(count: { mine: 'village' | 'town'; theirs?: 'village' | 'town' }) {
    const { s, me, others } = buildingTurn(3);
    const hex = map.hexes[9];
    const island = {
      ...s.island,
      terrain: s.island.terrain.map(() => 'ore' as const),
      numbers: s.island.numbers.map((_, i) => (i === 9 ? 5 : 9)),
    };
    const at = (what: 'village' | 'town' | undefined, spot: number) => ({
      villages: what === 'village' ? [spot] : [],
      towns: what === 'town' ? [spot] : [],
      roads: [],
    });
    let t: IslesState = { ...s, island, pirate: 0 };
    t = change(t, me, at(count.mine, hex.spots[0]));
    t = change(t, others[0], at(count.theirs, hex.spots[2]));
    t = change(t, others[1], at(undefined, 0));
    return { s: t, me, other: others[0] };
  }

  it('pays a village one and a town two, only once the dice have been seen', () => {
    const { s, me, other } = onHex({ mine: 'village', theirs: 'town' });
    const rolled = throwing(s, 5);
    expect(rolled.phase).toBe('rolled');
    expect(player(rolled, me).cards.ore).toBe(0);
    expect(rolled.phaseDeadline).toBe(Date.now() + throwMs(rolled.throw!));
    const after = timeOut(rolled);
    expect(after.phase).toBe('act');
    expect(player(after, me).cards).toEqual(cards({ ore: 1 }));
    expect(player(after, other).cards).toEqual(cards({ ore: 2 }));
    expect(after.bank.ore).toBe(s.bank.ore - 3);
  });

  it('pays nothing for another number or under the pirate', () => {
    const { s, me } = onHex({ mine: 'town' });
    expect(cardCount(player(timeOut(throwing(s, 6)), me).cards)).toBe(0);
    expect(cardCount(player(timeOut(throwing({ ...s, pirate: 9 }, 5)), me).cards)).toBe(0);
  });

  it('pays nobody when the bank cannot pay everybody', () => {
    const { s, me, other } = onHex({ mine: 'village', theirs: 'town' });
    const after = timeOut(throwing({ ...s, bank: { ...s.bank, ore: 2 } }, 5));
    expect([player(after, me).cards.ore, player(after, other).cards.ore, after.bank.ore]).toEqual([0, 0, 2]);
    expect(after.throw!.short).toEqual(['ore']);
  });

  it('gives a single claimant what the bank has left', () => {
    const { s, me } = onHex({ mine: 'town' });
    const after = timeOut(throwing({ ...s, bank: { ...s.bank, ore: 1 } }, 5));
    expect([player(after, me).cards.ore, after.bank.ore]).toEqual([1, 0]);
  });
});

describe('a seven', () => {
  it('costs half of every hand over seven, rounded down, then the pirate moves', () => {
    const { s, me, others } = buildingTurn(4, { wood: 9 });
    let t = change(s, others[0], { cards: cards({ grain: 4, ore: 4 }) });
    t = change(t, others[1], { cards: cards({ wool: 7 }) });
    t = timeOut(throwing(t, 7));
    expect(t.phase).toBe('discard');
    expect(t.discards).toEqual({ [me]: 4, [others[0]]: 4 });
    refused(t, me, { type: 'discard', cards: cards({ wood: 3 }) });
    refused(t, me, { type: 'discard', cards: cards({ wood: 3, brick: 1 }) });
    t = done(t, me, { type: 'discard', cards: cards({ wood: 4 }) });
    // Somebody who has nothing to drop, or has dropped already, changes nothing.
    expect(tap(t, me, { type: 'discard', cards: cards({ wood: 4 }) }).state).toBe(t);
    expect(tap(t, others[1], { type: 'discard', cards: cards({ wool: 3 }) }).state).toBe(t);
    t = done(t, others[0], { type: 'discard', cards: cards({ grain: 1, ore: 3 }) });
    expect(t.phase).toBe('pirate');
    expect([player(t, me).cards.wood, player(t, others[0]).cards.grain]).toEqual([5, 3]);
  });

  it('steals one card from a chosen neighbour of the hex', () => {
    const { s, me, others } = buildingTurn(3);
    const [victim, poor] = others;
    let t = change(s, victim, { cards: cards({ wool: 2 }) });
    t = timeOut(throwing(t, 7));
    expect(t.phase).toBe('pirate');
    const near = (id: string, not: string[]) =>
      map.hexes.find(
        (h) =>
          h.id !== t.pirate &&
          h.spots.some((x) => player(t, id).villages.includes(x)) &&
          !h.spots.some((x) => not.some((o) => player(t, o).villages.includes(x))),
      )!.id;
    const hex = near(victim, [me, poor]);
    refused(t, me, { type: 'pirate', hex: t.pirate, victimId: null });
    refused(t, me, { type: 'pirate', hex, victimId: null });
    refused(t, me, { type: 'pirate', hex, victimId: me });
    refused(t, me, { type: 'pirate', hex, victimId: poor });
    const after = done(t, me, { type: 'pirate', hex, victimId: victim });
    expect([after.phase, after.pirate]).toEqual(['act', hex]);
    expect([player(after, me).cards.wool, player(after, victim).cards.wool]).toEqual([1, 1]);
    // Only the two of them learn what it was.
    expect(game.projectPrivate(after, me).theft?.resource).toBe('wool');
    expect(game.projectPrivate(after, victim).theft?.resource).toBe('wool');
    expect(game.projectPrivate(after, poor).theft).toBeNull();
    expect(JSON.stringify(game.projectPublic(after))).not.toContain('theft');
    // Somebody without cards cannot be robbed.
    const alone = done(t, me, { type: 'pirate', hex: near(poor, [me, victim]), victimId: null });
    expect(cardCount(player(alone, me).cards)).toBe(0);
  });
});

describe('building', () => {
  it('takes the price, pays it to the bank and scores', () => {
    const { s, me } = buildingTurn(3, { wood: 6, brick: 6, wool: 2, grain: 4, ore: 4 });
    const home = player(s, me).villages[0];
    const bank = cardCount(s.bank);
    let t = done(s, me, { type: 'town', spot: home });
    expect(player(t, me).towns).toEqual([home]);
    expect(buildingPoints(player(t, me))).toBe(3);
    t = done(t, me, { type: 'chance' });
    expect([player(t, me).chance.length, t.deck.length]).toEqual([1, s.deck.length - 1]);
    let spots = villageSpots(map, t.players, player(t, me));
    while (spots.length === 0) {
      t = done(t, me, { type: 'road', path: roadPaths(map, t.players, player(t, me))[0] });
      spots = villageSpots(map, t.players, player(t, me));
    }
    t = done(t, me, { type: 'village', spot: spots[0] });
    expect(buildingPoints(player(t, me))).toBe(4);
    expect(cardCount(t.bank) - bank).toBe(cardCount(player(s, me).cards) - cardCount(player(t, me).cards));
  });

  it('refuses what is too expensive or in the wrong place', () => {
    const { s, me, others } = buildingTurn(3);
    const mine = player(s, me);
    const path = roadPaths(map, s.players, mine)[0];
    refused(s, me, { type: 'road', path });
    refused(s, me, { type: 'town', spot: mine.villages[0] });
    refused(s, me, { type: 'chance' });
    const rich = change(s, me, { cards: cards({ wood: 5, brick: 5, wool: 5, grain: 5, ore: 5 }) });
    const reachable = roadPaths(map, rich.players, mine);
    refused(rich, me, { type: 'road', path: map.paths.find((p) => !reachable.includes(p.id))!.id });
    refused(rich, me, { type: 'town', spot: player(rich, others[0]).villages[0] });
    refused(rich, me, { type: 'village', spot: map.spots.find((x) => isFreeSpot(map, rich.players, x.id))!.id });
    refused(rich, others[0], { type: 'chance' });
    refused({ ...rich, deck: [] }, me, { type: 'chance' });
  });

  it('stops when the pieces run out', () => {
    const { s, me } = buildingTurn(3, { wood: 9, brick: 9, wool: 9, grain: 9, ore: 9 });
    const spots = map.spots.map((x) => x.id);
    const crowded = change(s, me, { villages: spots.slice(0, ISLES_PIECES.village), towns: spots.slice(10, 10 + ISLES_PIECES.town) });
    refused(crowded, me, { type: 'town', spot: 0 });
    expect(villageSpots(map, crowded.players, player(crowded, me))).toEqual([]);
    const paved = change(s, me, { roads: map.paths.slice(0, ISLES_PIECES.road).map((p) => p.id) });
    expect(roadPaths(map, paved.players, player(paved, me))).toEqual([]);
  });

  it('gives a village back when it becomes a town', () => {
    const { s, me } = buildingTurn(3, { grain: 2, ore: 3 });
    const before = player(s, me).villages.length;
    expect(player(done(s, me, { type: 'town', spot: player(s, me).villages[1] }), me).villages).toHaveLength(before - 1);
  });
});

describe('the longest road', () => {
  const nobody = { villages: [], towns: [] };
  const me = (roads: number[], villages: number[] = []) => ({ ...nobody, playerId: 'me', roads, villages });
  const rival = (...villages: number[]) => ({ ...nobody, playerId: 'rival', roads: [], villages });
  const length = (roads: number[], ...rivals: number[]) => {
    const mine = me(roads);
    return roadLengthOf(map, [mine, rival(...rivals)], mine);
  };
  const ring = map.hexes[9].spots;
  const outside = (spot: number) => map.spots[spot].next.find((n) => !ring.includes(n))!;

  it('is zero without roads and counts a straight one', () => {
    expect(length([])).toBe(0);
    expect(length(walk(...ring.slice(0, 5)))).toBe(4);
  });

  it('counts only the longest of several branches', () => {
    const fork = [...walk(...ring.slice(0, 4)), ...walk(ring[2], outside(ring[2]))];
    expect(fork).toHaveLength(4);
    expect(length(fork)).toBe(3);
  });

  it('counts a closed ring completely, and a tail on top of it', () => {
    const closed = walk(...ring, ring[0]);
    expect(length(closed)).toBe(6);
    const far = outside(ring[0]);
    const further = map.spots[far].next.find((n) => n !== ring[0])!;
    expect(length([...closed, ...walk(ring[0], far, further)])).toBe(8);
  });

  it('uses no piece twice when two tails leave a ring', () => {
    const closed = walk(...ring, ring[0]);
    // Down one tail, around the ring the long way, and out over the other.
    expect(length([...closed, ...walk(ring[0], outside(ring[0])), ...walk(ring[3], outside(ring[3]))])).toBe(7);
    expect(length([...closed, ...walk(ring[0], outside(ring[0])), ...walk(ring[1], outside(ring[1]))])).toBe(7);
  });

  it('does not add up separate pieces', () => {
    const far = map.hexes[0].spots;
    expect(length([...walk(...ring.slice(0, 4)), ...walk(...far.slice(0, 3))])).toBe(3);
  });

  it('is cut by a village of somebody else, but not by an own one', () => {
    const line = walk(...ring.slice(0, 6));
    expect(length(line)).toBe(5);
    expect(length(line, ring[2])).toBe(3);
    expect(length(line, ring[0])).toBe(5);
    const mine = me(line, [ring[2]]);
    expect(roadLengthOf(map, [mine, rival()], mine)).toBe(5);
    // A ring that is cut once is still one long road that begins and ends there.
    expect(length(walk(...ring, ring[0]), ring[0])).toBe(6);
  });

  /** Two players with roads of these lengths around two far hexes, the first one to build. */
  function racing(mine: number, theirs: number) {
    const { s, me: a, others } = buildingTurn(3, { wood: 5, brick: 5, wool: 5, grain: 5 });
    const [b, c] = others;
    const [left, right] = [map.hexes[7].spots, map.hexes[11].spots];
    let t = change(s, a, { roads: walk(...left, left[0]).slice(0, mine), villages: [left[0]], towns: [] });
    t = change(t, b, { roads: walk(...right, right[0]).slice(0, theirs), villages: [right[0]], towns: [] });
    t = change(t, c, { roads: [], villages: [], towns: [] });
    return { t, a, b, c, left, right };
  }

  it('needs five, and is worth two points', () => {
    const { t, a, left } = racing(3, 0);
    let s = done(t, a, { type: 'road', path: pathOf(left[3], left[4]) });
    expect(s.longestRoadId).toBeNull();
    s = done(s, a, { type: 'road', path: pathOf(left[4], left[5]) });
    expect(s.longestRoadId).toBe(a);
    expect(game.projectPublic(s).players.find((p) => p.playerId === a)!.points).toBe(3);
  });

  it('stays with its holder in a tie and changes hands when beaten', () => {
    const { t, a, b, left } = racing(4, 5);
    let s = done({ ...t, longestRoadId: b }, a, { type: 'road', path: pathOf(left[4], left[5]) });
    expect(s.longestRoadId).toBe(b);
    s = done(s, a, { type: 'road', path: pathOf(left[5], left[0]) });
    expect(s.longestRoadId).toBe(a);
  });

  it('goes to nobody when it is cut below five', () => {
    const { t, a, b, right } = racing(1, 5);
    // The builder gets a road to the middle of the other one.
    const target = right[3];
    const from = map.spots[target].next.find((n) => !right.includes(n))!;
    let s: IslesState = change({ ...t, longestRoadId: b }, a, { roads: [pathOf(from, target)] });
    s = done(s, a, { type: 'village', spot: target });
    expect(player(s, b).roadLength).toBe(3);
    expect(s.longestRoadId).toBeNull();
    expect(s.log.at(-1)).toMatchObject({ kind: 'title_lost', playerId: b });
  });

  it('goes to nobody when cutting it leaves two others level, and to the one who is ahead otherwise', () => {
    const { t, a, b, c, right } = racing(5, 5);
    const target = right[3];
    const from = map.spots[target].next.find((n) => !right.includes(n))!;
    const cutter = (theirs: number[]) => {
      let s: IslesState = change({ ...t, longestRoadId: b }, c, { roads: theirs });
      s = change(s, a, { roads: [...player(s, a).roads, pathOf(from, target)] });
      return done(s, a, { type: 'village', spot: target }).longestRoadId;
    };
    const top = map.hexes[0].spots;
    expect(cutter(walk(...top))).toBeNull();
    expect(cutter([])).toBe(a);
  });
});

describe('trading', () => {
  const twoSides = () => {
    const { s, me, others } = buildingTurn(4, { wood: 3, grain: 1 });
    const t = change(change(s, others[0], { cards: cards({ ore: 2 }) }), others[1], { cards: cards({ ore: 1, wool: 1 }) });
    return { s: t, me, others };
  };

  it('asks everyone, and the asking player picks whom to trade with', () => {
    const { s, me, others } = twoSides();
    let t = done(s, me, { type: 'offer', give: cards({ wood: 1 }), want: cards({ ore: 1 }) });
    expect(t.phase).toBe('trade');
    refused(t, me, { type: 'deal', withId: others[0] });
    refused(t, others[2], { type: 'reply', yes: true });
    t = done(t, others[0], { type: 'reply', yes: true });
    t = done(t, others[1], { type: 'reply', yes: true });
    refused(t, me, { type: 'deal', withId: others[2] });
    refused(t, me, { type: 'deal', withId: me });
    t = done(t, me, { type: 'deal', withId: others[1] });
    expect(t.phase).toBe('act');
    expect(player(t, me).cards).toEqual(cards({ wood: 2, grain: 1, ore: 1 }));
    expect(player(t, others[1]).cards).toEqual(cards({ wood: 1, wool: 1 }));
    expect(player(t, others[0]).cards).toEqual(cards({ ore: 2 }));
  });

  it('allows other terms, seen from the player whose turn it is', () => {
    const { s, me, others } = twoSides();
    let t = done(s, me, { type: 'offer', give: cards({ wood: 1 }), want: cards({ ore: 1 }) });
    refused(t, others[1], { type: 'counter', give: cards({ wood: 1 }), want: cards({ ore: 2 }) });
    t = done(t, others[0], { type: 'counter', give: cards({ wood: 3 }), want: cards({ ore: 1 }) });
    // Asking for more than the other one has is possible, but then there is no deal.
    t = done(t, others[1], { type: 'counter', give: cards({ wood: 4 }), want: cards({ ore: 1 }) });
    refused(t, me, { type: 'deal', withId: others[1] });
    t = done(t, me, { type: 'deal', withId: others[0] });
    expect(player(t, me).cards).toEqual(cards({ grain: 1, ore: 1 }));
    expect(player(t, others[0]).cards).toEqual(cards({ wood: 3, ore: 1 }));
  });

  it('lets people change their mind, and ends when everybody has said no', () => {
    const { s, me, others } = twoSides();
    let t = done(s, me, { type: 'offer', give: cards({ wood: 1 }), want: cards({ ore: 1 }) });
    t = done(t, others[0], { type: 'reply', yes: true });
    t = done(t, others[0], { type: 'reply', yes: false });
    refused(t, me, { type: 'deal', withId: others[0] });
    t = done(t, others[1], { type: 'reply', yes: false });
    t = done(t, others[2], { type: 'reply', yes: false });
    expect([t.phase, t.offer]).toEqual(['act', null]);
    expect(t.log.at(-1)?.kind).toBe('no_deal');
  });

  it('stops the clock of the turn, and gives time back afterwards', () => {
    const { s, me } = twoSides();
    vi.setSystemTime(Date.now() + 40_000);
    let t = done(s, me, { type: 'offer', give: cards({ wood: 1 }), want: cards({ ore: 1 }) });
    expect(t.phaseDeadline).toBe(Date.now() + 20_000);
    vi.setSystemTime(t.phaseDeadline!);
    t = timeOut(t);
    expect(t.phase).toBe('act');
    expect(t.phaseDeadline).toBe(Date.now() + 50_000);
  });

  it('refuses gifts, equal kinds, cards nobody has and too many offers', () => {
    const { s, me } = twoSides();
    refused(s, me, { type: 'offer', give: cards({ wood: 1 }), want: noCards() });
    refused(s, me, { type: 'offer', give: noCards(), want: cards({ ore: 1 }) });
    refused(s, me, { type: 'offer', give: cards({ wood: 2 }), want: cards({ wood: 1 }) });
    refused(s, me, { type: 'offer', give: cards({ wood: 4 }), want: cards({ ore: 1 }) });
    // More than exist of a kind would only make a mess of everybody's screen.
    refused(s, me, { type: 'offer', give: cards({ wood: 1 }), want: cards({ ore: 1_000_000 }) });
    let t = s;
    while (t.offersLeft > 0) {
      t = done(t, me, { type: 'offer', give: cards({ wood: 1 }), want: cards({ ore: 1 }) });
      t = done(t, me, { type: 'withdraw' });
    }
    refused(t, me, { type: 'offer', give: cards({ wood: 1 }), want: cards({ ore: 1 }) });
  });

  it('costs four at the bank, three or two at a harbour', () => {
    const { s, me } = buildingTurn(3, { wood: 4 });
    const home = (...villages: number[]) => change(s, me, { villages });
    const inland = map.spots.find((x) => x.hexes.length === 3)!.id;
    const corner = (kind: IslesResource | 'any') => map.paths[s.island.harbours.find((h) => h.kind === kind)!.path].ends[0];
    const cost = (t: IslesState) => 4 - player(done(t, me, { type: 'bank', give: 'wood', get: 'ore' }), me).cards.wood;
    expect(cost(home(inland))).toBe(4);
    expect(cost(home(corner('any')))).toBe(3);
    expect(cost(home(corner('wood')))).toBe(2);
    expect(cost(home(corner('brick')))).toBe(4);
    expect(exchangeRates(map, s.island, player(home(corner('any'), corner('ore')), me))).toEqual({ wood: 3, brick: 3, wool: 3, grain: 3, ore: 2 });
    refused(change(home(inland), me, { cards: cards({ wood: 3 }) }), me, { type: 'bank', give: 'wood', get: 'ore' });
    refused({ ...home(inland), bank: { ...s.bank, ore: 0 } }, me, { type: 'bank', give: 'wood', get: 'ore' });
    refused(home(inland), me, { type: 'bank', give: 'wood', get: 'wood' });
  });
});

describe('chance cards', () => {
  const holding = (...kinds: IslesChanceKind[]) => {
    const { s, me, others } = buildingTurn(3);
    return { s: change(s, me, { chance: kinds.map((kind) => ({ kind, fresh: false })) }), me, others };
  };

  it('wait until the next turn, and only one is used per turn', () => {
    const { s, me } = holding('harvest', 'harvest');
    const take: IslesMove = { type: 'play', card: 'harvest', cards: cards({ ore: 2 }) };
    const t = done(s, me, take);
    expect(player(t, me).cards.ore).toBe(2);
    refused(t, me, take);
    const fresh = change(s, me, { chance: [{ kind: 'harvest', fresh: true }] });
    refused(fresh, me, take);
    let later = done(fresh, me, { type: 'end' });
    while (active(later).playerId !== me || later.phase !== 'roll') {
      later = later.phase === 'act' ? done(later, active(later).playerId, { type: 'end' }) : timeOut(later);
    }
    expect(player(done(later, me, take), me).cards.ore).toBeGreaterThanOrEqual(2);
  });

  it('take what the bank has, and no more', () => {
    const { s, me } = holding('harvest');
    refused(s, me, { type: 'play', card: 'harvest', cards: cards({ ore: 3 }) });
    refused({ ...s, bank: { ...s.bank, ore: 1 } }, me, { type: 'play', card: 'harvest', cards: cards({ ore: 2 }) });
  });

  it('collect every card of one kind', () => {
    const { s, me, others } = holding('corner');
    let t = change(s, others[0], { cards: cards({ wool: 3, ore: 1 }) });
    t = change(t, others[1], { cards: cards({ wool: 2 }) });
    t = done(t, me, { type: 'play', card: 'corner', resource: 'wool' });
    expect(t.players.map((p) => p.cards.wool).sort()).toEqual([0, 0, 5]);
    expect(player(t, others[0]).cards.ore).toBe(1);
  });

  it('build two free roads, which are lost at the end of the turn', () => {
    const { s, me } = holding('roads');
    let t = done(s, me, { type: 'play', card: 'roads' });
    expect(t.freeRoads).toBe(2);
    t = done(t, me, { type: 'road', path: roadPaths(map, t.players, player(t, me))[0] });
    expect([t.freeRoads, cardCount(player(t, me).cards)]).toEqual([1, 0]);
    t = done(t, me, { type: 'end' });
    expect(t.freeRoads).toBe(0);
    // With a single piece left there is only one road to build.
    const last = change(s, me, { roads: map.paths.slice(0, ISLES_PIECES.road - 1).map((p) => p.id) });
    expect(done(last, me, { type: 'play', card: 'roads' }).freeRoads).toBe(1);
  });

  it('move the pirate before or after rolling, without making anybody drop cards', () => {
    const { s, me, others } = holding('guard', 'guard');
    const rich = change(s, others[0], { cards: cards({ ore: 9 }) });
    const hex = map.hexes.find((h) => h.id !== rich.pirate && h.spots.every((x) => rich.players.every((p) => !p.villages.includes(x))))!.id;
    const before = done({ ...rich, phase: 'roll', rolled: false }, me, { type: 'play', card: 'guard' });
    expect(before.phase).toBe('pirate');
    const rolling = done(before, me, { type: 'pirate', hex, victimId: null });
    expect(rolling.phase).toBe('roll');
    const after = done(done(rich, me, { type: 'play', card: 'guard' }), me, { type: 'pirate', hex, victimId: null });
    expect(after.phase).toBe('act');
    expect(player(after, others[0]).cards.ore).toBe(9);
  });

  it('build free roads also when they are played before the throw', () => {
    const { s, me } = holding('roads');
    let t = done({ ...s, phase: 'roll', rolled: false }, me, { type: 'play', card: 'roads' });
    expect([t.phase, t.freeRoads]).toEqual(['roll', 2]);
    // Even a seven in between does not take them away.
    t = timeOut(throwing(t, 7));
    const nobodyThere = map.hexes.find((h) => h.id !== t.pirate && h.spots.every((x) => t.players.every((p) => !p.villages.includes(x))))!;
    t = done(t, me, { type: 'pirate', hex: nobodyThere.id, victimId: null });
    expect([t.phase, t.freeRoads]).toEqual(['act', 2]);
    t = done(t, me, { type: 'road', path: roadPaths(map, t.players, player(t, me))[0] });
    expect(t.freeRoads).toBe(1);
  });

  it('can win the match with the third guard, before the throw', () => {
    const { s, me } = holding('guard', ...Array.from({ length: 6 }, () => 'landmark' as const));
    const close = { ...change(s, me, { ...player(s, me), guards: 2 }), phase: 'roll' as const, rolled: false };
    expect(done(close, me, { type: 'play', card: 'guard' })).toMatchObject({ phase: 'finale', winnerId: me });
  });

  it('give the most guards two points from three on, and only more take them away', () => {
    const { s, me, others } = holding('guard');
    const guards = (mine: number, theirs: number, holder: string | null) => {
      const t = change(change({ ...s, mostGuardsId: holder }, me, { guards: mine }), others[0], { guards: theirs });
      return done(t, me, { type: 'play', card: 'guard' }).mostGuardsId;
    };
    expect(guards(1, 0, null)).toBeNull();
    expect(guards(2, 0, null)).toBe(me);
    expect(guards(2, 3, others[0])).toBe(others[0]);
    expect(guards(3, 3, others[0])).toBe(me);
  });

  it('cannot be played without having them, and a landmark never', () => {
    const { s, me, others } = holding('landmark');
    refused(s, me, { type: 'play', card: 'guard' });
    refused(s, me, { type: 'play', card: 'landmark' } as unknown as IslesMove);
    refused(change(s, others[0], { chance: [{ kind: 'guard', fresh: false }] }), others[0], { type: 'play', card: 'guard' });
  });
});

describe('winning', () => {
  const landmarks = (n: number) => Array.from({ length: n }, () => ({ kind: 'landmark' as const, fresh: false }));
  /** What the finale leads to. */
  const results = (s: IslesState) => {
    expect(s.phase).toBe('finale');
    const step = game.onTick!(s, s.phaseDeadline!, [])!;
    expect(step.state.phase).toBe('game_over');
    return step;
  };

  it('happens at once with enough points on the own turn, hidden ones included', () => {
    const { s, me, others } = buildingTurn(3, { grain: 2, ore: 3 });
    const t = change(s, me, { chance: landmarks(7) });
    const last = results(done(t, me, { type: 'town', spot: player(t, me).villages[0] }));
    const [first] = last.state.rankings!;
    expect(first).toMatchObject({ playerId: me, place: 1, total: 10, landmarks: 7 });
    expect(last.scoreDeltas).toEqual({ [me]: 2, [others[0]]: 1, [others[1]]: 1 });
    expect(game.projectPublic(last.state).players.find((p) => p.playerId === me)).toMatchObject({ points: 3, landmarks: 7 });
  });

  it('shows the last piece and then the hidden points before the results', () => {
    const { s, me, others } = buildingTurn(3, { grain: 2, ore: 3 });
    const town: IslesMove = { type: 'town', spot: player(s, me).villages[0] };
    const close = change(s, me, { chance: landmarks(7) });
    expect(game.projectPublic(close).players.map((p) => p.landmarks)).toEqual([null, null, null]);
    const step = tap(close, me, town);
    expect([step.state.phase, step.scoreDeltas]).toEqual(['finale', undefined]);
    expect(step.state.phaseDeadline).toBe(Date.now() + finaleMs(true));
    const seen = game.projectPublic(step.state);
    expect([seen.winnerId, seen.rankings]).toEqual([me, null]);
    expect(seen.players.find((p) => p.playerId === me)!.landmarks).toBe(7);
    // Nobody can do anything any more, and a host who skips only skips the show.
    for (const id of [me, others[0]]) expect(tap(step.state, id, { type: 'end' }).state.phase).toBe('finale');
    expect(game.forceSkipCurrent(step.state, []).scoreDeltas).toMatchObject({ [me]: 2 });
    // Without anything hidden it is shorter.
    const open = { ...s, target: 3 };
    expect(done(open, me, town).phaseDeadline).toBe(Date.now() + finaleMs(false));
  });

  it('works with a card bought this very turn', () => {
    const { s, me } = buildingTurn(3, { wool: 1, grain: 1, ore: 1 });
    const t = { ...change(s, me, { chance: landmarks(7) }), deck: ['landmark' as const] };
    expect(done(t, me, { type: 'chance' })).toMatchObject({ phase: 'finale', winnerId: me });
  });

  it('waits for the own turn when the points come between turns', () => {
    const { s, me, others } = buildingTurn(5);
    const third = s.players[2].playerId;
    let t = change(s, third, { chance: landmarks(5), cards: cards({ grain: 2, ore: 3 }) });
    expect(t.target).toBe(8);
    t = done(t, me, { type: 'end' });
    expect(t.phase).toBe('extra');
    t = done(t, third, { type: 'town', spot: player(t, third).villages[0] });
    expect(t.phase).toBe('roll');
    expect(active(t).playerId).toBe(others[0]);
    while (t.phase !== 'game_over') t = timeOut(t);
    expect(t.rankings![0]).toMatchObject({ playerId: third, place: 1 });
    expect(t.round).toBe(1);
  });

  it('leaves the first place to the winner even if somebody else has as many points', () => {
    const { s, me, others } = buildingTurn(3, { grain: 2, ore: 3 });
    const t = change(change(s, me, { chance: landmarks(7) }), others[1], { chance: landmarks(8) });
    const { rankings } = results(done(t, me, { type: 'town', spot: player(t, me).villages[0] })).state;
    expect(rankings!.map((r) => [r.place, r.points])).toEqual([[1, 2], [2, 1], [3, 0]]);
  });

  it('needs as many points as the host has chosen', () => {
    const targets = (players: number) => [0, 8, 10].map((target) => newMatch(players, { target }).target);
    for (const players of [3, 4]) expect(targets(players)).toEqual([10, 8, 10]);
    for (const players of [5, 6]) expect(targets(players)).toEqual([8, 8, 10]);
  });

  it('is shared after the last round if several lead', () => {
    const { s } = buildingTurn(3);
    let t: IslesState = { ...s, cursor: 2, round: s.maxRounds };
    t = { ...t, phase: 'act' };
    const over = results(done(t, active(t).playerId, { type: 'end' }));
    expect(over.state.rankings!.map((r) => r.place)).toEqual([1, 1, 1]);
    expect(Object.values(over.scoreDeltas!)).toEqual([2, 2, 2]);
  });
});

describe('building between turns', () => {
  const rich = cards({ wood: 1, brick: 1 });

  it('is offered to those who can afford something, except the next player', () => {
    const { s, me, others } = buildingTurn(6);
    let t = others.reduce((x, id) => change(x, id, { cards: rich }), s);
    t = change(t, others[4], { cards: noCards() });
    t = done(t, me, { type: 'end' });
    expect(t.phase).toBe('extra');
    expect(t.extraIds).toEqual([others[1], others[2], others[3]]);
    expect(others.map((id) => game.projectPrivate(t, id).extraOpen)).toEqual([false, true, true, true, false]);
    // Who is asked would tell the others something about their cards.
    expect(JSON.stringify(game.projectPublic(t))).not.toContain('extraIds');
    refused(t, others[1], { type: 'village', spot: 0 });
    refused(t, others[1], { type: 'bank', give: 'wood', get: 'ore' });
    expect(tap(t, others[0], { type: 'road', path: 0 }).state).toBe(t);
    t = done(t, others[1], { type: 'road', path: roadPaths(map6(t), t.players, player(t, others[1]))[0] });
    t = done(t, others[2], { type: 'pass', rest: false });
    expect(t.phase).toBe('extra');
    t = done(t, others[3], { type: 'pass', rest: true });
    expect(t.phase).toBe('roll');
    expect(t.restingIds).toEqual([others[3]]);
  });

  it('can cut the longest road, too', () => {
    const { s, me, others } = buildingTurn(5);
    const board = map6(s);
    const ring = board.hexes[14].spots;
    const cutter = others[1];
    const outside = board.spots[ring[2]].next.find((n) => !ring.includes(n))!;
    const path = (a: number, b: number) => board.spots[a].paths.find((p) => board.paths[p].ends.includes(b))!;
    const line = ring.slice(1).map((spot, i) => path(ring[i], spot));
    let t: IslesState = { ...s, longestRoadId: me, players: s.players.map((p) => ({ ...p, roads: [], villages: [], towns: [] })) };
    t = change(t, me, { roads: line, villages: [ring[0]] });
    t = change(t, cutter, { roads: [path(outside, ring[2])], cards: cards({ wood: 1, brick: 1, wool: 1, grain: 1 }) });
    t = done(t, me, { type: 'end' });
    expect(t.phase).toBe('extra');
    t = done(t, cutter, { type: 'village', spot: ring[2] });
    expect([t.longestRoadId, player(t, me).roadLength]).toEqual([null, 3]);
  });

  it('does not happen when nobody can build, or with four players', () => {
    const five = buildingTurn(5);
    expect(done(five.s, five.me, { type: 'end' }).phase).toBe('roll');
    const four = buildingTurn(4);
    const t = four.others.reduce((x, id) => change(x, id, { cards: rich }), four.s);
    expect(done(t, four.me, { type: 'end' }).phase).toBe('roll');
  });

  const map6 = (s: IslesState) => ISLES_MAPS[s.island.size];
});

describe('the clock', () => {
  it('does the least harmful thing and says so', () => {
    let s = newMatch(3);
    const first = active(s).playerId;
    s = timeOut(s);
    expect(player(s, first).villages).toHaveLength(1);
    expect(s.log.at(-1)).toMatchObject({ kind: 'settled', timedOut: true });
    s = timeOut(s);
    expect(player(s, first).roads).toHaveLength(1);

    const { s: t, me, others } = buildingTurn(3, { wood: 5, ore: 4 });
    const rolled = timeOut({ ...change(t, others[0], { cards: cards({ grain: 3 }) }), phase: 'roll', rolled: false });
    expect(rolled.log.at(-1)).toMatchObject({ kind: 'threw', timedOut: true });
    const dropping = timeOut(throwing(t, 7));
    const pirate = timeOut(dropping);
    expect(player(pirate, me).cards).toEqual(cards({ wood: 2, ore: 3 }));
    const stayed = timeOut(pirate);
    expect(stayed.pirate).toBe(pirate.pirate);
    expect(stayed.log.at(-1)).toMatchObject({ kind: 'pirate', victimId: null, timedOut: true });
    expect(timeOut(stayed).log.at(-1)).toMatchObject({ kind: 'time_up' });
  });

  it('gives a turn as long as the host has chosen', () => {
    for (const turnSeconds of [60, 90, 120]) {
      let s = timeOut(newMatch(3, { opening: 'quick', turnSeconds }));
      s = timeOut(throwing(s, 5));
      expect(s.phaseDeadline).toBe(Date.now() + turnSeconds * 1_000);
    }
  });

  it('hurries along for somebody who is away until they touch the phone', () => {
    const { s, me } = buildingTurn(3);
    let t = timeOut({ ...s, phase: 'roll', rolled: false });
    expect(game.projectPublic(t).players.find((p) => p.playerId === me)!.away).toBe(true);
    while (t.phase !== 'act' && t.phase !== 'pirate') t = timeOut(t);
    expect(t.phaseDeadline! - Date.now()).toBe(4_000);
    const back = game.applyAction(t, me, { type: 'back' } as never, []).state;
    expect(back.awayIds).toEqual([]);
    expect(back.phaseDeadline! - Date.now()).toBeGreaterThanOrEqual(30_000);
    expect(game.applyAction(back, me, { type: 'back' } as never, []).state).toBe(back);
  });

  it('lets the tap that brings somebody back also do what it was meant for', () => {
    const { s, me } = buildingTurn(3);
    const waiting: IslesState = { ...s, phase: 'roll', rolled: false, awayIds: [me] };
    const roll = { type: 'roll', step: waiting.step, move: player(waiting, me).moves } as const;
    // The phone reports the touch first and the button right after it, both from the same screen.
    const back = game.applyAction(waiting, me, { type: 'back' } as never, []).state;
    expect(back.awayIds).toEqual([]);
    expect(game.applyAction(back, me, roll, []).state.phase).toBe('rolled');
  });
});

describe('what a phone can send', () => {
  it('never counts a tap twice, or one for a moment that has passed', () => {
    const { s, me } = buildingTurn(3, { wood: 3, brick: 3 });
    const path = roadPaths(map, s.players, player(s, me))[0];
    const action = { type: 'road', path, step: s.step, move: player(s, me).moves } as const;
    const once = game.applyAction(s, me, action, []).state;
    const twice = game.applyAction(once, me, action, []);
    expect(twice.state).toBe(once);
    expect(twice.error).toBeUndefined();
    const end = { type: 'end', step: once.step, move: player(once, me).moves } as const;
    const next = game.applyAction(once, me, end, []).state;
    expect(game.applyAction(next, me, end, [])).toEqual({ state: next });
  });

  it('survives nonsense in every field of every move, in every phase', () => {
    const { s, me, others } = buildingTurn(5, { wood: 4, brick: 1, wool: 1, grain: 3, ore: 4 });
    const rich = others.reduce((x, id) => change(x, id, { cards: cards({ wood: 2, brick: 2, ore: 5 }) }), s);
    const all = change(rich, me, {
      chance: (['guard', 'roads', 'harvest', 'corner', 'landmark'] as const).map((kind) => ({ kind, fresh: false })),
    });
    const offer = { give: cards({ wood: 1 }), want: cards({ ore: 1 }) };
    const states: IslesState[] = [
      newMatch(5),
      timeOut(newMatch(5)),
      { ...all, phase: 'roll', rolled: false },
      throwing(all, 5),
      timeOut(throwing(all, 7)),
      { ...all, phase: 'pirate' },
      all,
      done(all, me, { type: 'offer', ...offer }),
      done(all, me, { type: 'end' }),
    ];
    expect(states.map((x) => x.phase)).toEqual([
      'settle_village', 'settle_road', 'roll', 'rolled', 'discard', 'pirate', 'act', 'trade', 'extra',
    ]);
    const types = [
      'village', 'road', 'town', 'chance', 'roll', 'discard', 'pirate', 'bank', 'offer', 'counter', 'reply',
      'deal', 'withdraw', 'play', 'end', 'pass', 'back', 'nonsense', '__proto__',
    ];
    const junk: unknown[] = [
      undefined, null, -1, 1.5, 9_999, NaN, Infinity, '3', 'wood', '__proto__', 'constructor', true, [], {}, [1],
      { wood: -1 }, { wood: 1.5 }, { wood: '1' }, { wood: 1e9 }, { wood: Infinity },
    ];
    for (const state of states) {
      const before = JSON.stringify(state);
      for (const p of state.players) {
        for (const type of types) {
          for (const x of junk) {
            const action = {
              type, step: state.step, move: p.moves, spot: x, path: x, hex: x, victimId: x, cards: x, give: x, want: x,
              get: x, yes: x, withId: x, card: x, resource: x, rest: x,
            };
            const result = game.applyAction(state, p.playerId, action as never, []);
            expect(() => JSON.stringify(result.state)).not.toThrow();
            const sane = result.state.players.every((q) => ISLES_RESOURCES.every((r) => Number.isSafeInteger(q.cards[r]) && q.cards[r] >= 0));
            if (!sane || (result.error && result.state !== state)) throw new Error(`${state.phase} ${type} ${String(x)}`);
          }
          for (const x of junk) {
            const stale = game.applyAction(state, p.playerId, { type, step: x, move: x } as never, []);
            if (type !== 'back' && stale.state !== state) throw new Error(`stale ${state.phase} ${type} ${String(x)}`);
          }
        }
      }
      expect(JSON.stringify(state), 'states are never changed in place').toBe(before);
    }
    expect(game.applyAction(all, 'stranger', { type: 'end', step: all.step, move: 0 }, []).error).toBeTruthy();
  });
});

describe('whole matches', () => {
  const inAll = (s: IslesState, r: IslesResource) => s.bank[r] + s.players.reduce((n, p) => n + p.cards[r], 0);

  function checkTable(s: IslesState) {
    const { bankPerKind, deck } = ISLES_SUPPLY[s.island.size];
    const board = ISLES_MAPS[s.island.size];
    for (const r of ISLES_RESOURCES) {
      expect(inAll(s, r)).toBe(bankPerKind);
      expect(Math.min(s.bank[r], ...s.players.map((p) => p.cards[r]))).toBeGreaterThanOrEqual(0);
    }
    const roads = s.players.flatMap((p) => p.roads);
    const homes = s.players.flatMap((p) => [...p.villages, ...p.towns]);
    expect(new Set(roads).size).toBe(roads.length);
    expect(new Set(homes).size).toBe(homes.length);
    for (const spot of homes) expect(board.spots[spot].next.some((n) => homes.includes(n))).toBe(false);
    for (const p of s.players) {
      expect(p.roads.length).toBeLessThanOrEqual(ISLES_PIECES.road);
      expect(p.villages.length).toBeLessThanOrEqual(ISLES_PIECES.village);
      expect(p.towns.length).toBeLessThanOrEqual(ISLES_PIECES.town);
    }
    const total = Object.values(deck).reduce((a, b) => a + b, 0);
    expect(s.deck.length + s.players.reduce((n, p) => n + p.chance.length, 0)).toBeLessThanOrEqual(total);
    if (s.phase !== 'game_over') expect(s.phaseDeadline, s.phase).toBeGreaterThan(Date.now() - 1);
  }

  /** Nobody's hand, chance cards, landmarks or next card may be read from what everyone receives. */
  function checkSecrets(s: IslesState) {
    if (s.phase === 'finale' || s.phase === 'game_over') return;
    const seen = game.projectPublic(s);
    const shuffled: IslesState = {
      ...s,
      deck: s.deck.map(() => 'landmark' as const),
      restingIds: [],
      extraIds: [],
      theft: null,
      refused: {},
      players: s.players.map((p) => ({
        ...p,
        moves: 0,
        cards: cards({ wood: cardCount(p.cards) }),
        chance: p.chance.map(() => ({ kind: 'landmark' as const, fresh: false })),
      })),
    };
    expect(game.projectPublic(shuffled)).toEqual(seen);
    expect(Object.keys(seen.players[0])).not.toContain('moves');
  }

  it.each([3, 4, 5, 6])('end with a winner and honest books, %i players', (players) => {
    for (const seed of [1, 2]) {
      let previous = '';
      const { state, scores } = simulate(game, {
        players,
        seed,
        options: { opening: seed === 2 ? 'quick' : 'pick' },
        onStep: (s) => {
          checkTable(s);
          checkSecrets(s);
          previous = s.phase;
        },
      });
      expect(previous).toBe('game_over');
      const first = state.rankings![0];
      if (state.round < state.maxRounds) expect(first.total).toBeGreaterThanOrEqual(state.target);
      expect(scores).toEqual(Object.fromEntries(state.rankings!.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])));
      for (const r of state.rankings!) {
        const parts = r.villages + 2 * r.towns + (r.road ? 2 : 0) + (r.guards ? 2 : 0) + r.landmarks;
        expect(parts).toBe(r.total);
      }
    }
  });

  it('end with people who have put their phone down, and with nobody there at all', () => {
    const { state } = simulate(game, { players: 4, seed: 7, absent: ['p1', 'p3'], onStep: checkTable });
    expect(state.phase).toBe('game_over');
    const { state: empty, ms } = simulate(game, { players: 5, seed: 8, absent: ['p1', 'p2', 'p3', 'p4', 'p5'], onStep: checkTable });
    expect(empty.phase).toBe('game_over');
    expect(ms).toBeLessThan(60 * 60_000);
  });
});
