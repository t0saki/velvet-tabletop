import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { vaultGame as game, type VaultAction, type VaultState } from '../src/server/games/vault.js';
import { seedRandom } from '../src/server/lib/random.js';
import {
  VAULT_DANGERS,
  VAULT_DOORS,
  afterTurn,
  chestTotal,
  gemsOnFloor,
  relicsOnFloor,
  turnTiming,
  vaultPlaces,
  vaultRisk,
  type VaultChoice,
  type VaultDanger,
  type VaultFind,
} from '../src/shared/types/vault.js';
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

const gems = (value: number): VaultFind => ({ kind: 'gems', value });
const danger = (name: VaultDanger): VaultFind => ({ kind: 'danger', danger: name });
const relic = (value: number): VaultFind => ({ kind: 'relic', value });

const seatsOf = (state: VaultState) => makeSeats(state.seatOrder.length);
const timeOut = (state: VaultState) => game.onTick!(state, state.phaseDeadline!, seatsOf(state))!;
const act = (state: VaultState, id: string, action: VaultAction) =>
  game.applyAction(state, id, action, seatsOf(state));
const choose = (state: VaultState, id: string, choice: VaultChoice) =>
  act(state, id, { type: 'choose', step: state.step, choice });

/** A match whose next doors hide exactly these finds, in front of the first one. */
function vault(players: number, finds: VaultFind[], over: Partial<VaultState> = {}): VaultState {
  const { state } = game.createInitialState(makeSeats(players), game.defaultOptions);
  return timeOut({ ...state, deck: [...finds, ...state.deck.slice(finds.length)], ...over }).state;
}

/** Everybody inside decides at once: those named go home, the others go on. Opens the next door. */
function goHome(state: VaultState, ...ids: string[]): VaultState {
  let next = state;
  for (const id of state.insideIds) next = choose(next, id, ids.includes(id) ? 'home' : 'on').state;
  next = timeOut(next).state;
  return next.phase === 'door' ? timeOut(next).state : next;
}

const open = (state: VaultState) => timeOut(state).state;

describe('what lies behind the doors', () => {
  it('shares gems equally and leaves the rest on the floor', () => {
    const s = open(vault(4, [gems(11)]));
    expect(s.phase).toBe('choose');
    expect(s.rooms).toEqual([{ find: gems(11), share: 2, floor: 3 }]);
    expect(s.bags).toEqual({ p1: 2, p2: 2, p3: 2, p4: 2 });
  });

  it('leaves everything on the floor when there is less than one each', () => {
    const s = open(vault(4, [gems(3)]));
    expect(s.rooms[0]).toMatchObject({ share: 0, floor: 3 });
  });

  it('shares later piles only among those still inside', () => {
    const s = goHome(open(vault(4, [danger('fire'), gems(11)])), 'p1', 'p2');
    expect(s.bags).toEqual({ p3: 5, p4: 5 });
    expect(s.rooms[1].floor).toBe(1);
  });

  it('warns once, and ends the expedition with the second danger of the same kind', () => {
    let s = goHome(open(vault(3, [gems(9), danger('fire'), danger('rocks'), danger('fire')])));
    s = goHome(s);
    expect(s).toMatchObject({ phase: 'choose', collapse: null });
    s = goHome(s);
    expect(s.phase).toBe('collapse');
    expect(s.collapse).toEqual({ danger: 'fire', losses: { p1: 3, p2: 3, p3: 3 } });
    s = timeOut(s).state;
    expect(s.phase).toBe('camp');
    expect(Object.values(s.chests).map(chestTotal)).toEqual([0, 0, 0]);
  });

  it('takes one card of the danger that struck out of the vault for good', () => {
    let s = goHome(open(vault(3, [danger('fire'), danger('fire')])));
    s = timeOut(timeOut(s).state).state;
    expect(s).toMatchObject({ phase: 'enter', expedition: 2, removed: ['fire'], rooms: [] });
    const left = (name: VaultDanger) => s.deck.filter((f) => f.kind === 'danger' && f.danger === name).length;
    expect(VAULT_DANGERS.map(left)).toEqual([3, 3, 3, 2, 3]);
  });

  it('keeps the chests of those already home safe from a collapse', () => {
    const s = goHome(goHome(open(vault(3, [gems(9), danger('fire'), danger('fire')])), 'p1'));
    expect(s.collapse!.losses).toEqual({ p2: 3, p3: 3 });
    expect(chestTotal(timeOut(s).state.chests.p1)).toBe(3);
  });

  it('gives bigger tables bigger piles, but less for each', () => {
    const total = (players: number) =>
      game
        .createInitialState(makeSeats(players), game.defaultOptions)
        .state.deck.reduce((sum, f) => sum + (f.kind === 'gems' ? f.value : 0), 0);
    expect(total(5)).toBe(165);
    for (let players = 4; players <= 10; players++) {
      expect(total(players)).toBeGreaterThan(total(players - 1));
      expect(total(players) / players).toBeLessThan(total(players - 1) / (players - 1));
    }
  });
});

describe('going home', () => {
  it('shares the floor of all rooms among those who leave together and leaves the rest', () => {
    const s = goHome(open(vault(5, [gems(8)])));
    const rooms = [...s.rooms.slice(0, 1), { find: gems(14), share: 2, floor: 4 }];
    const next = goHome({ ...s, rooms }, 'p1', 'p2');
    expect(next.chests.p1).toEqual({ gems: s.bags.p1 + 3, relics: [] });
    expect(next.chests.p2).toEqual(next.chests.p1);
    // Seven lay there; the last one stays in the first room.
    expect(next.rooms.map((r) => r.floor).slice(0, 2)).toEqual([1, 0]);
  });

  it('gives a relic only to somebody who leaves alone', () => {
    const start = open(vault(4, [relic(6), danger('fire'), danger('rocks')]));
    const together = goHome(start, 'p1', 'p2');
    expect(relicsOnFloor(together.rooms)).toEqual([6]);
    expect(together.chests.p1.relics).toEqual([]);
    const alone = goHome(together, 'p3');
    expect(alone.chests.p3).toEqual({ gems: 0, relics: [6] });
    expect(chestTotal(alone.chests.p3)).toBe(6);
    expect(alone.rooms[0].relicTo).toBe('p3');
    expect(relicsOnFloor(alone.rooms)).toEqual([]);
  });

  it('lets one person take several relics at once', () => {
    const s = goHome(goHome(open(vault(3, [relic(6), relic(8), danger('fire')]))), 'p2');
    expect(s.chests.p2.relics).toEqual([6, 8]);
  });

  it('gives a relic to the last one inside', () => {
    const s = goHome(goHome(open(vault(3, [relic(6), danger('fire')])), 'p1', 'p2'), 'p3');
    expect(s).toMatchObject({ phase: 'camp', chests: { p3: { relics: [6] } } });
  });

  it('buries a relic that was found and not taken, and hides one that was not found again', () => {
    const next = (finds: VaultFind[]) => {
      const start = open(vault(3, finds));
      const s = goHome(start, 'p1', 'p2', 'p3');
      return timeOut(s).state.deck.flatMap((f) => (f.kind === 'relic' ? [f.value] : [])).sort();
    };
    expect(next([relic(4)])).toEqual([6]);
    expect(next([danger('fire')])).toEqual([4, 6]);
  });

  it('lets a lone explorer go on while everybody else is home', () => {
    let s = goHome(open(vault(3, [danger('fire'), gems(9), danger('rocks'), gems(10)])), 'p1', 'p2');
    expect(s.bags).toEqual({ p3: 9 });
    s = goHome(goHome(s));
    expect(s.bags).toEqual({ p3: 19 });
    expect(goHome(s, 'p3').chests.p3.gems).toBe(19);
  });

  it('takes the gems nearest to the door first and leaves the last ones where they lie', () => {
    const start = open(vault(4, [gems(7), gems(6), gems(5)]));
    const s = goHome(goHome(start), 'p1', 'p2');
    // 3 + 2 lay there: two each, and one is left in the first room.
    expect(s.chests.p1.gems).toBe(1 + 1 + 2);
    expect(s.rooms.slice(0, 2).map((r) => r.floor)).toEqual([1, 0]);
  });

  it('sends everybody in again until the last expedition is over', () => {
    let s = vault(3, []);
    for (let expedition = 1; expedition <= 5; expedition++) {
      expect(s.expedition).toBe(expedition);
      s = goHome(open(s), 'p1', 'p2', 'p3');
      if (expedition < 5) {
        expect(s.phase).toBe('camp');
        s = timeOut(timeOut(s).state).state;
      }
    }
    expect(s.phase).toBe('game_over');
  });
});

describe('the way out', () => {
  const quiet = [danger('fire'), danger('rocks'), relic(4), ...Array.from({ length: VAULT_DOORS }, () => gems(9))];
  /** Everybody has gone on past all the doors but the last. */
  const atLastDoor = (players: number, last: VaultFind, home: string[] = []) => {
    let s = open(vault(players, [...quiet.slice(0, VAULT_DOORS - 1), last]));
    while (s.rooms.length < VAULT_DOORS - 1) s = goHome(s, ...(s.rooms.length === 2 ? home : []));
    expect(s.phase).toBe('choose');
    return s;
  };

  it('lies behind the last door: whoever is still inside goes home with everything, unasked', () => {
    const before = atLastDoor(4, gems(11));
    const s = goHome(before);
    expect(s).toMatchObject({ phase: 'turn', choices: {} });
    expect(s.rooms).toHaveLength(VAULT_DOORS);
    const floor = gemsOnFloor(s.rooms);
    expect(s.turn).toMatchObject({ onIds: [], homeIds: s.seatOrder, timedOutIds: [], relics: [], floorShare: Math.floor(floor / 4) });
    const home = timeOut(s).state;
    expect(home).toMatchObject({ phase: 'camp', collapse: null, insideIds: [] });
    expect(home.chests.p1).toEqual({ gems: before.bags.p1 + 2 + Math.floor(floor / 4), relics: [] });
  });

  it('gives the relics on the way to somebody who gets out alone', () => {
    const s = goHome(atLastDoor(3, gems(5), ['p1', 'p2']));
    expect(s.turn).toMatchObject({ homeIds: ['p3'], relics: [4] });
    expect(timeOut(s).state.chests.p3.relics).toEqual([4]);
  });

  it('is not reached when the last door hides a danger of a kind already met', () => {
    const s = goHome(atLastDoor(3, danger('fire')));
    expect(s.phase).toBe('collapse');
    expect(s.rooms).toHaveLength(VAULT_DOORS);
    expect(goHome(atLastDoor(3, danger('mummy'))).turn!.homeIds).toEqual(['p1', 'p2', 'p3']);
  });

  it('leaves time to see what the last door hid, and takes no more choices or guesses', () => {
    const s = goHome(atLastDoor(3, gems(5), ['p1']));
    expect(turnTiming(s, s.turn!).suspenseMs).toBeGreaterThanOrEqual(2_000);
    expect(choose(s, 'p2', 'on')).toEqual({ state: s });
    expect(act(s, 'p1', { type: 'guess', step: s.step, count: 2 })).toEqual({ state: s });
    expect(timeOut(s).state.memories.goodGuesses).toEqual({ p1: 0, p2: 0, p3: 0 });
  });

  it('ends an expedition even if nobody ever turns back', () => {
    const ends = { out: 0, collapsed: 0 };
    for (let seed = 1; seed <= 30; seed++) {
      const restore = seedRandom(seed);
      let { state } = game.createInitialState(makeSeats(3), { ...game.defaultOptions, expeditions: 7 });
      while (state.phase !== 'game_over') {
        if (state.phase === 'choose') for (const id of state.insideIds) state = choose(state, id, 'on').state;
        else state = timeOut(state).state;
        if (state.phase === 'collapse') ends.collapsed++;
        if (state.phase === 'turn' && state.rooms.length === VAULT_DOORS) ends.out++;
        expect(state.rooms.length).toBeLessThanOrEqual(VAULT_DOORS);
      }
      restore();
    }
    // Counted once at each of these moments, and every expedition ends in one of them.
    expect(ends.out + ends.collapsed).toBe(30 * 7);
    expect(ends.collapsed / (30 * 7)).toBeGreaterThan(0.4);
    expect(ends.collapsed / (30 * 7)).toBeLessThan(0.65);
  });
});

describe('choosing', () => {
  const start = () => open(vault(4, [gems(11)]));

  it('can be changed until everybody has chosen, and shows only who has', () => {
    let s = choose(start(), 'p2', 'home').state;
    s = choose(s, 'p2', 'on').state;
    s = choose(s, 'p2', 'on').state;
    expect(game.projectPublic(s).chosenIds).toEqual(['p2']);
    expect(game.projectPrivate(s, 'p2').choice).toBe('on');
    expect(game.projectPrivate(s, 'p1').choice).toBeNull();
    for (const id of ['p1', 'p3', 'p4']) s = choose(s, id, 'home').state;
    expect(s.turn).toMatchObject({ onIds: ['p2'], homeIds: ['p1', 'p3', 'p4'], timedOutIds: [] });
  });

  it('sends home whoever runs out of time, and says so', () => {
    const s = timeOut(choose(start(), 'p2', 'on').state).state;
    expect(s.turn).toMatchObject({ onIds: ['p2'], homeIds: ['p1', 'p3', 'p4'], timedOutIds: ['p1', 'p3', 'p4'] });
    expect(s.turn!.hauls).toEqual({ p1: 3, p3: 3, p4: 3 });
  });

  it('counts running out of time as going home for everybody at once, with their share of the floor', () => {
    const s = timeOut(start()).state;
    expect(s.turn).toMatchObject({ homeIds: ['p1', 'p2', 'p3', 'p4'], floorShare: 0, timedOutIds: s.seatOrder });
    expect(timeOut(s).state).toMatchObject({ phase: 'camp', brought: { p1: 2, p2: 2, p3: 2, p4: 2 } });
  });

  it('takes no notice of the second half of a double tap on the last choice', () => {
    let s = start();
    for (const id of ['p1', 'p2', 'p3']) s = choose(s, id, 'on').state;
    const tap = { type: 'choose', step: s.step, choice: 'on' } as const;
    const once = act(s, 'p4', tap);
    expect(once.state.phase).toBe('turn');
    expect(act(once.state, 'p4', tap)).toEqual({ state: once.state });
    let next = timeOut(timeOut(once.state).state).state;
    if (next.phase === 'choose') {
      next = act(next, 'p4', tap).state;
      expect(next.choices).toEqual({});
    }
  });

  it('ignores a tap that arrives after the door has opened', () => {
    const before = start();
    const s = goHome(before, 'p1');
    expect(act(s, 'p2', { type: 'choose', step: before.step, choice: 'home' })).toEqual({ state: s });
    const turning = [...before.insideIds].reduce((t, id) => choose(t, id, 'on').state, before);
    expect(choose(turning, 'p1', 'home')).toEqual({ state: turning });
  });

  it('lets those at home guess how many turn back, and only them', () => {
    let s = goHome(start(), 'p1');
    while (s.rooms.length < 2) s = open(s);
    const guess = (state: VaultState, id: string, count: number) =>
      act(state, id, { type: 'guess', step: state.step, count });
    expect(guess(s, 'p2', 1).error).toBeDefined();
    expect(choose(s, 'p1', 'on').error).toBeDefined();
    expect(guess(s, 'p1', 4).error).toBeDefined();
    s = guess(guess(s, 'p1', 0).state, 'p1', 2).state;
    expect(game.projectPrivate(s, 'p1').guess).toBe(2);
    expect(JSON.stringify(game.projectPublic(s))).not.toContain('guess');
    for (const [id, choice] of [['p2', 'home'], ['p3', 'home'], ['p4', 'on']] as const) s = choose(s, id, choice).state;
    expect(s.turn!.goodGuessIds).toEqual(['p1']);
    expect(game.projectPrivate(timeOut(s).state, 'p1').goodGuesses).toBe(1);
  });

  it('counts the highest guess as that many or more', () => {
    let s = goHome(open(vault(6, [danger('fire'), danger('rocks')])), 'p1');
    s = act(s, 'p1', { type: 'guess', step: s.step, count: 3 }).state;
    for (const id of s.insideIds) s = choose(s, id, 'home').state;
    expect(s.turn!.goodGuessIds).toEqual(['p1']);
  });
});

describe('the chance that the next door ends it', () => {
  it('counts what everybody has seen', () => {
    let s = open(vault(3, [gems(9), danger('fire'), danger('rocks'), relic(4)]));
    expect(vaultRisk(s)).toEqual({ deadly: 0, hidden: 30 });
    s = goHome(s);
    expect(vaultRisk(s)).toEqual({ deadly: 2, hidden: 29 });
    s = goHome(s);
    expect(vaultRisk(s)).toEqual({ deadly: 4, hidden: 28 });
  });

  it('is exact at every door of whole matches', () => {
    for (let seed = 1; seed <= 6; seed++) {
      simulate(game, {
        players: 5,
        seed,
        onStep: (state) => {
          if (state.phase !== 'choose') return;
          const met = new Set(state.rooms.flatMap((r) => (r.find.kind === 'danger' ? [r.find.danger] : [])));
          const deadly = state.deck.filter((f) => f.kind === 'danger' && met.has(f.danger)).length;
          expect(vaultRisk(state)).toEqual({ deadly, hidden: state.deck.length });
        },
      });
    }
  });
});

describe('the pace', () => {
  const toDoor = (state: VaultState) => {
    let s = state;
    for (const id of s.insideIds) s = choose(s, id, 'on').state;
    const suspense = turnTiming(s, s.turn!).suspenseMs;
    return { suspense, door: timeOut(s).state.phaseDeadline! - s.phaseDeadline! };
  };

  it('slows down as the danger grows', () => {
    const calm = toDoor(open(vault(3, [gems(9)])));
    let s = open(vault(3, [danger('fire'), danger('rocks'), danger('mummy')]));
    const tense = toDoor(s);
    s = goHome(goHome(s));
    const deadly = toDoor(s);
    expect(calm.suspense).toBeLessThan(tense.suspense);
    expect(calm.door).toBeLessThan(tense.door);
    expect(tense.door).toBeLessThan(deadly.door);
    expect(deadly.door).toBeLessThanOrEqual(2_500);
  });
});

describe('the end', () => {
  const chests = (...all: [number, number[]][]) =>
    Object.fromEntries(all.map(([g, relics], i) => [`p${i + 1}`, { gems: g, relics }]));
  const finish = (state: VaultState) => {
    const last = open({ ...state, expedition: 5, deck: [danger('fire'), ...state.deck] });
    let s = last;
    for (const id of last.insideIds) s = choose(s, id, 'home').state;
    return timeOut(s);
  };

  it('ranks by gems and relics together, then by the number of relics', () => {
    const end = finish({ ...vault(5, []), chests: chests([20, []], [6, [6, 8]], [10, [10]], [3, []], [21, []]) });
    expect(end.state.rankings).toEqual([
      { playerId: 'p5', place: 1, points: 3, total: 21 },
      { playerId: 'p2', place: 2, points: 2, total: 20 },
      { playerId: 'p3', place: 3, points: 1, total: 20 },
      { playerId: 'p1', place: 4, points: 0, total: 20 },
      { playerId: 'p4', place: 5, points: 0, total: 3 },
    ]);
    expect(end.scoreDeltas).toEqual({ p5: 3, p2: 2, p3: 1 });
    expect(end.state.phaseDeadline).toBeUndefined();
  });

  it('shares a place between equals, and gives four players 2 and 1', () => {
    const end = finish({ ...vault(4, []), chests: chests([9, []], [9, []], [5, []], [4, []]) });
    expect(end.state.rankings!.map((r) => [r.playerId, r.place, r.points])).toEqual([
      ['p1', 1, 2],
      ['p2', 1, 2],
      ['p3', 3, 0],
      ['p4', 4, 0],
    ]);
  });

  it('puts people in the same order between expeditions as at the end', () => {
    const s = { ...vault(5, []), chests: chests([20, []], [6, [6, 8]], [10, [10]], [20, []], [21, []]) };
    const places = vaultPlaces(s);
    expect(places.map((p) => [p.playerId, p.place])).toEqual([['p5', 1], ['p2', 2], ['p3', 3], ['p1', 4], ['p4', 4]]);
    expect(finish(s).state.rankings!.map(({ points: _, ...place }) => place)).toEqual(places);
  });

  it('shares even the first place between several, relics and all', () => {
    const end = finish({ ...vault(6, []), chests: chests([9, [6]], [9, [6]], [9, [6]], [15, []], [1, []], [0, []]) });
    expect(end.scoreDeltas).toEqual({ p1: 3, p2: 3, p3: 3 });
    expect(end.state.rankings!.find((r) => r.playerId === 'p4')).toMatchObject({ place: 4, points: 0 });
  });

  it('gives nothing to people who bring nothing home', () => {
    expect(finish(vault(3, [])).scoreDeltas).toEqual({});
  });

  it('remembers the best haul and what was buried', () => {
    let s = goHome(open(vault(3, [gems(12), danger('fire'), danger('fire')])), 'p1');
    s = goHome(s);
    expect(s.memories).toMatchObject({ bestHaul: { p1: 4, p2: 0 }, buried: { p1: 0, p2: 4, p3: 4 } });
    expect(game.projectPublic(s).memories).toBeNull();
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, NaN, Infinity, -1, 1.5, 1e99, '1', '__proto__', {}, [], [1], true];

  it('leaves the state alone in every phase', () => {
    const choosing = goHome(open(vault(4, [danger('fire'), gems(9), danger('fire')])), 'p1');
    const turning = ['p2', 'p3', 'p4'].reduce((s, id) => choose(s, id, 'on').state, choosing);
    const door = timeOut(turning).state;
    const fallen = timeOut(door).state;
    const camp = timeOut(fallen).state;
    expect([turning, door, fallen, camp].map((s) => s.phase)).toEqual(['turn', 'door', 'collapse', 'camp']);
    for (const state of [vault(4, []), choosing, turning, door, fallen, camp]) {
      const before = JSON.stringify(state);
      for (const id of ['p1', 'p2', 'nobody', '__proto__', 'constructor']) {
        const send = (action: object) => expect(act(state, id, action as VaultAction).state).toBe(state);
        for (const value of junk) {
          send({ type: value, step: state.step });
          send({ type: 'choose', step: value, choice: 'home' });
          send({ type: 'choose', step: state.step, choice: value });
          send({ type: 'guess', step: value, count: 1 });
          send({ type: 'guess', step: state.step, count: value });
        }
        send({ type: 'constructor', step: state.step });
        send({ type: 'choose', step: state.step + 1, choice: 'home' });
      }
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});

describe('what the room can see', () => {
  it('is the same whatever hides behind the next door and whatever people choose', () => {
    const seen = ([['on', gems(9)], ['home', danger('fire')]] as const).map(([choice, next]) => {
      let s = open(vault(4, [danger('fire'), next]));
      const step = choose(s, 'p2', choice);
      s = step.state;
      const { state: _, ...effects } = step;
      return [game.projectPublic(s), effects, ['p1', 'p3'].map((id) => game.projectPrivate(s, id))];
    });
    expect(seen[0]).toEqual(seen[1]);
  });

  it('is not told what those at home have guessed', () => {
    const s = goHome(open(vault(4, [danger('fire'), gems(9)])), 'p1');
    const guessed = act(s, 'p1', { type: 'guess', step: s.step, count: 2 });
    const { state, ...effects } = guessed;
    expect(state.guesses).toEqual({ p1: 2 });
    expect(game.projectPublic(state)).toEqual(game.projectPublic(s));
    expect(game.projectPrivate(state, 'p2')).toEqual(game.projectPrivate(s, 'p2'));
    expect(effects).toEqual({});
  });

  it('does not learn at the door what is behind it', () => {
    const atDoor = [gems(9), danger('fire'), relic(4)].map((next) => {
      let s = open(vault(3, [danger('fire'), next]));
      for (const id of s.insideIds) s = choose(s, id, 'on').state;
      const { state, ...effects } = timeOut(s);
      expect(state.phase).toBe('door');
      return [game.projectPublic(state), effects];
    });
    expect(atDoor[1]).toEqual(atDoor[0]);
    expect(atDoor[2]).toEqual(atDoor[0]);
  });
});

describe('AI players', () => {
  const decide = (state: VaultState, id: string) => {
    const action = game.computeBotAction(state, id, seatsOf(state));
    return action?.type === 'choose' ? action.choice : null;
  };

  it('know no more than the table does', () => {
    const s = goHome(goHome(open(vault(5, [gems(24), danger('fire'), danger('rocks')]))));
    for (let seed = 1; seed <= 30; seed++) {
      const moves = [s, { ...s, deck: s.deck.toReversed(), choices: { p1: 'home' as const } }].map((state) => {
        const restore = seedRandom(seed);
        const move = decide(state, 'p2');
        restore();
        return move;
      });
      expect(moves[0]).not.toBeNull();
      expect(moves[0]).toBe(moves[1]);
    }
  });

  it('walk on while nothing can happen, and mostly turn back when a full bag is in danger', () => {
    const safe = open(vault(5, [gems(24)]));
    const rich = { ...goHome(goHome(open(vault(5, [danger('fire'), danger('rocks'), danger('mummy')])))) };
    rich.bags = Object.fromEntries(rich.insideIds.map((id) => [id, 40]));
    for (const id of safe.insideIds) {
      expect(decide(safe, id)).toBe('on');
      const home = Array.from({ length: 40 }, () => decide(rich, id)).filter((c) => c === 'home').length;
      expect(home).toBeGreaterThan(30);
    }
  });

  it('do not all think alike', () => {
    const s = goHome(goHome(open(vault(5, [gems(24), danger('fire'), gems(18)]))));
    const homes = s.insideIds.map((id) => Array.from({ length: 200 }, () => decide(s, id)).filter((c) => c === 'home').length);
    expect(new Set(homes).size).toBeGreaterThan(2);
  });

  it('never go home to certain defeat in the last expedition', () => {
    const s = goHome(open(vault(3, [danger('fire'), danger('rocks')])), 'p1');
    const last = { ...s, expedition: 5, chests: { ...s.chests, p1: { gems: 50, relics: [] } }, bags: { p2: 20, p3: 20 } };
    expect(Array.from({ length: 30 }, () => decide(last, 'p2'))).not.toContain('home');
    const sure = { ...last, insideIds: ['p2'], chests: { ...s.chests, p3: { gems: 2, relics: [] } } };
    expect(Array.from({ length: 30 }, () => decide(sure, 'p2'))).not.toContain('on');
  });

  it('have nothing to decide once they are home', () => {
    expect(decide(goHome(open(vault(3, [danger('fire')])), 'p1'), 'p1')).toBeNull();
  });
});

describe('whole matches', () => {
  /** Every gem found is in a chest, in somebody's hands or on the floor, until it is buried. */
  const check = (players: number) => {
    let chestsBefore = 0;
    let found = 0;
    let atDoor = false;
    let shown: object | null = null;
    const inChests = (state: VaultState) => Object.values(state.chests).reduce((sum, c) => sum + c.gems, 0);
    return (state: VaultState) => {
      const pub = game.projectPublic(state);
      // What the screens show as soon as the choices are open is what the engine makes of them.
      if (shown && state.phase === 'door') expect(pub).toMatchObject(shown);
      shown = pub.turn && afterTurn(pub, pub.turn);
      expect(JSON.stringify(pub)).toBe(JSON.stringify(game.projectPublic({ ...state, deck: [] })));
      if (state.phase === 'enter') {
        found = 0;
        chestsBefore = inChests(state);
      }
      const last = state.rooms.at(-1)?.find;
      const entered = state.phase === 'choose' || state.phase === 'turn';
      if (atDoor && entered && last?.kind === 'gems') found += last.value;
      atDoor = state.phase === 'door';
      expect(state.rooms.length).toBeLessThanOrEqual(VAULT_DOORS);
      if (entered) {
        const carried = Object.values(state.bags).reduce((a, b) => a + b, 0);
        expect(inChests(state) - chestsBefore + carried + gemsOnFloor(state.rooms)).toBe(found);
        expect(Object.keys(state.bags)).toEqual(state.insideIds);
        expect(state.insideIds.length).toBeGreaterThan(0);
      }
      for (const { floor, share } of state.rooms) expect(Math.min(floor, share)).toBeGreaterThanOrEqual(0);
      if (state.phase === 'game_over') {
        expect(state.rankings!.map((r) => r.playerId).sort()).toEqual([...state.seatOrder].sort());
        expect(state.rankings).toHaveLength(players);
      } else {
        expect(state.phaseDeadline).toBeGreaterThan(Date.now());
      }
    };
  };

  it.each([3, 4, 5, 6, 7, 8, 9, 10])('end in good time with %i AI players', (players) => {
    for (const [seed, options] of [
      [1, {}],
      [2, { expeditions: 7, showRisk: false }],
      [3, { expeditions: 3, choiceSeconds: 10 }],
    ] as const) {
      const { state, scores, ms } = simulate(game, { players, seed, options, onStep: check(players) });
      expect(ms).toBeLessThan(15 * 60_000);
      const shown = state.rankings!.filter((r) => r.points > 0).map((r) => [r.playerId, r.points]);
      expect(scores).toEqual(Object.fromEntries(shown));
    }
  });

  it('are carried by the clock when players put their phones down', () => {
    for (const absent of [['p1'], ['p1', 'p2', 'p3', 'p4']]) {
      const { state } = simulate(game, { players: 4, seed: 11, absent, onStep: check(4) });
      expect(state.phase).toBe('game_over');
    }
  });

  it('can be skipped through by the host', () => {
    let { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    const seen = new Set<string>();
    for (let i = 0; i < 100 && state.phase !== 'game_over'; i++) {
      seen.add(state.phase);
      state = game.forceSkipCurrent(state, makeSeats(3)).state;
    }
    expect([...seen]).toEqual(['enter', 'door', 'choose', 'turn', 'camp']);
    expect(state.phase).toBe('game_over');
    expect(game.forceSkipCurrent(state, makeSeats(3)).state).toBe(state);
  });
});
