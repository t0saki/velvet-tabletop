import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { derbyGame as game, type DerbyAction, type DerbyState } from '../src/server/games/derby.js';
import { legOdds } from '../src/server/data/derbyOdds.js';
import { seedRandom } from '../src/server/lib/random.js';
import {
  DERBY_FINISH,
  DERBY_ROLLS,
  DERBY_SLIPS,
  DERBY_SPACES,
  DERBY_TORTOISES,
  applyMove,
  diceLeftIn,
  finaleTimeline,
  moveMs,
  resolveMove,
  tortoiseOrder,
  type DerbyBoardSide,
  type DerbyPile,
  type DerbyRoll,
  type DerbyTortoise,
  type DerbyTrack,
} from '../src/shared/types/derby.js';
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

const trackOf = (stacks: Record<number, DerbyTortoise[]>): DerbyTrack =>
  Array.from({ length: DERBY_FINISH + 1 }, (_, space) => stacks[space] ?? []);

/** p1 to move, with the tortoises where a test wants them. */
function table(
  stacks: Record<number, DerbyTortoise[]>,
  over: Partial<DerbyState> = {},
  players = 4,
  options: Partial<typeof game.defaultOptions> = {},
): DerbyState {
  const { state } = game.createInitialState(makeSeats(players), { ...game.defaultOptions, ...options });
  const track = trackOf(stacks);
  return {
    ...state,
    odds: legOdds({ track, boards: {}, diceLeft: diceLeftIn(over.drawn ?? []) }),
    phase: 'turn',
    turn: 1,
    currentPlayerId: 'p1',
    coins: Object.fromEntries(state.seatOrder.map((id) => [id, 3])),
    track,
    phaseDeadline: NOW + 30_000,
    ...over,
  };
}

const START: Record<number, DerbyTortoise[]> = { 1: ['coral', 'mustard'], 2: ['cobalt'], 3: ['olive', 'ivory'] };

const seatsOf = (state: DerbyState) => makeSeats(state.seatOrder.length);
const act = (state: DerbyState, id: string, action: DerbyAction) => game.applyAction(state, id, action, seatsOf(state));
const timeOut = (state: DerbyState) => game.onTick!(state, state.phaseDeadline!, seatsOf(state))!;

/** The player whose turn it is moves; the turn number comes along. */
function move(state: DerbyState, action: Record<string, unknown>): DerbyState {
  const { state: next, error } = act(state, state.currentPlayerId, { turn: state.turn, ...action } as DerbyAction);
  if (error) throw new Error(error.en);
  return next;
}
const slip = (state: DerbyState, tortoise: DerbyTortoise) => move(state, { type: 'slip', tortoise });
const board = (state: DerbyState, space: number, side: DerbyBoardSide) => move(state, { type: 'board', space, side });
const bet = (state: DerbyState, pile: DerbyPile, tortoise: DerbyTortoise) => move(state, { type: 'bet', pile, tortoise });

/** Draws until the wanted die comes, and stops while the tortoises walk. */
function rolling(state: DerbyState, tortoise: DerbyTortoise, roll: DerbyRoll): DerbyState {
  for (let seed = 1; seed < 2_000; seed++) {
    const restore = seedRandom(seed);
    const next = move(state, { type: 'draw' });
    restore();
    if (next.move!.tortoise === tortoise && next.move!.roll === roll) return next;
  }
  throw new Error(`the ${tortoise} die never showed ${roll}`);
}
const draw = (state: DerbyState, tortoise: DerbyTortoise, roll: DerbyRoll) => timeOut(rolling(state, tortoise, roll)).state;

const refusal = (state: DerbyState, id: string, action: Record<string, unknown>) => {
  const result = act(state, id, { turn: state.turn, ...action } as DerbyAction);
  expect(result.state).toBe(state);
  return result.error;
};

/** Only this die is left in the leg. */
const allDrawnBut = (left: DerbyTortoise) =>
  DERBY_TORTOISES.filter((t) => t !== left).map((tortoise) => ({ tortoise, roll: 1 as const }));

describe('the start', () => {
  it('puts every tortoise on space 1 to 3, later ones on top', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const restore = seedRandom(seed);
      const { state } = game.createInitialState(makeSeats(5), game.defaultOptions);
      restore();
      expect(state.track.slice(1, 4).flat().sort()).toEqual([...DERBY_TORTOISES].sort());
      for (const space of [1, 2, 3]) {
        const arrived = state.lineup.filter((d) => d.roll === space).map((d) => d.tortoise);
        expect(state.track[space]).toEqual(arrived);
      }
    }
  });

  it('gives 3 coins to the first two to move, and 4 to the others', () => {
    const { state } = game.createInitialState(makeSeats(7), game.defaultOptions);
    const at = state.seatOrder.indexOf(state.currentPlayerId);
    const inTurnOrder = [...state.seatOrder.slice(at), ...state.seatOrder.slice(0, at)];
    expect(inTurnOrder.map((id) => state.coins[id])).toEqual([3, 3, 4, 4, 4, 4, 4]);
  });

  it('gives more time in the first round, and less at a big table', () => {
    const turnTime = (players: number, options = {}) => {
      const { state } = game.createInitialState(makeSeats(players), { ...game.defaultOptions, ...options });
      const first = timeOut(state).state;
      const later = slip({ ...first, turn: 50 }, 'coral');
      return [first.phaseDeadline! - state.phaseDeadline!, later.phaseDeadline! - Date.now()].map((ms) => ms / 1_000);
    };
    expect(turnTime(6)).toEqual([45, 30]);
    expect(turnTime(7)).toEqual([35, 20]);
    expect(turnTime(7, { turnSeconds: 45 })).toEqual([60, 45]);
  });
});

describe('moving', () => {
  it('pays 1 coin, carries everybody on top and climbs on those already there', () => {
    const s = draw(table({ 1: ['coral', 'mustard', 'cobalt'], 3: ['olive'], 5: ['ivory'] }), 'mustard', 2);
    expect(s.track[1]).toEqual(['coral']);
    expect(s.track[3]).toEqual(['olive', 'mustard', 'cobalt']);
    expect(s.coins).toEqual({ p1: 4, p2: 3, p3: 3, p4: 3 });
    expect(s.currentPlayerId).toBe('p2');
    expect(s.drawn).toEqual([{ tortoise: 'mustard', roll: 2 }]);
  });

  it('shows the walk before the result counts, for as long as every screen needs', () => {
    const s = rolling(table(START), 'cobalt', 3);
    expect(s.phase).toBe('moving');
    expect(s.track).toEqual(trackOf(START));
    expect(s.coins.p1).toBe(3);
    expect(s.phaseDeadline).toBe(NOW + moveMs(s.move!));
    expect(game.onTick!(s, s.phaseDeadline! - 1, seatsOf(s))).toBeNull();
  });

  it('draws every die once in a leg', () => {
    let s = table(START, { leg: 1 });
    for (let i = 0; i < 4; i++) s = timeOut(move(s, { type: 'draw' })).state;
    expect(new Set(s.drawn.map((d) => d.tortoise)).size).toBe(4);
    expect(diceLeftIn(s.drawn)).toHaveLength(1);
  });
});

describe('boards', () => {
  const far: Record<number, DerbyTortoise[]> = { 2: ['coral', 'mustard'], 5: ['cobalt'], 7: ['olive'], 9: ['ivory'] };

  it('springs a group one space on, on top of those there, and pays the owner', () => {
    const s = draw({ ...board(table(far), 4, 'spring') }, 'coral', 2);
    expect(s.track[5]).toEqual(['cobalt', 'coral', 'mustard']);
    expect(s.coins).toEqual({ p1: 4, p2: 4, p3: 3, p4: 3 });
  });

  it('sends a group in the mud one space back, under those there', () => {
    const s = draw(board(table(far), 6, 'mud'), 'cobalt', 1);
    expect(s.track[5]).toEqual(['cobalt']);
    const under = draw(board(table({ ...far, 5: ['cobalt', 'olive'], 7: [] }), 6, 'mud'), 'olive', 1);
    expect(under.track[5]).toEqual(['olive', 'cobalt']);
    const group = draw(board(table({ 3: ['coral', 'mustard'], 5: ['cobalt', 'olive', 'ivory'] }), 6, 'mud'), 'coral', 3);
    expect(group.track[5]).toEqual(['coral', 'mustard', 'cobalt', 'olive', 'ivory']);
  });

  it('pay for the die and for the visit when a player lands on their own board', () => {
    const s = { ...board(table(far), 4, 'mud'), currentPlayerId: 'p1' };
    const after = draw(s, 'coral', 2);
    expect(after.coins).toEqual({ p1: 5, p2: 3, p3: 3, p4: 3 });
    expect(after.track[3]).toEqual(['coral', 'mustard']);
    expect(after.log.at(-1)).toMatchObject({ kind: 'draw', board: { playerId: 'p1', side: 'mud' } });
  });

  it('may throw a tortoise over the line, or hold it back in front of it', () => {
    const near: Record<number, DerbyTortoise[]> = { 14: ['coral'], 3: ['mustard', 'cobalt', 'olive', 'ivory'] };
    expect(draw(board(table(near), 16, 'spring'), 'coral', 2).phase).toBe('leg_end');
    const held = draw(board(table(near), 16, 'mud'), 'coral', 2);
    expect(held.phase).toBe('turn');
    expect(held.track[15]).toEqual(['coral']);
  });

  it('go only on empty spaces, not on the first, and not next to the board of somebody else', () => {
    const s = board(table(START), 6, 'mud');
    for (const space of [1, 2, 3, 5, 6, 7, 17, 0, -1, 4.5, NaN, '8', null]) {
      expect(refusal(s, 'p2', { type: 'board', space, side: 'mud' }), String(space)).toBeTruthy();
    }
    for (const space of [4, 8, 16]) expect(board(s, space, 'spring').boards.p2.space).toBe(space);
  });

  it('can be moved next to their own old place or turned over, but not left as they are', () => {
    const s = { ...board(table(START), 6, 'mud'), currentPlayerId: 'p1' };
    expect(refusal(s, 'p1', { type: 'board', space: 6, side: 'mud' })).toBeTruthy();
    expect(board(s, 6, 'spring').boards).toEqual({ p1: { space: 6, side: 'spring' } });
    expect(board(s, 7, 'mud').boards).toEqual({ p1: { space: 7, side: 'mud' } });
  });
});

describe('the end of a leg', () => {
  /** The olive die is the last one; olive stays behind the leaders whatever it shows. */
  const lastDie = (over: Partial<DerbyState> = {}) =>
    table({ 2: ['olive'], 7: ['coral'], 9: ['mustard', 'cobalt', 'ivory'] }, { drawn: allDrawnBut('olive'), ...over });

  it('pays the slips: their value for the leader, 1 for the second, minus 1 for the rest', () => {
    let s = lastDie();
    for (const t of ['ivory', 'ivory', 'cobalt', 'coral', 'ivory', 'ivory'] as const) s = slip(s, t);
    expect(s.slips.p1).toEqual([{ tortoise: 'ivory', value: 5 }, { tortoise: 'ivory', value: 2 }]);
    expect(refusal(s, 'p3', { type: 'slip', tortoise: 'ivory' })).toBeTruthy();
    const end = draw(s, 'olive', 1);
    expect(end.phase).toBe('leg_end');
    expect(end.legResult!.order).toEqual(['ivory', 'cobalt', 'mustard', 'coral', 'olive']);
    expect(end.coins).toEqual({ p1: 3, p2: 3, p3: 4, p4: 3 });
    const next = timeOut(end).state;
    expect(next.coins).toEqual({ p1: 3 + 7, p2: 3 + 5, p3: 4 + 1, p4: 3 - 1 });
  });

  it('never leaves anybody with less than nothing', () => {
    const s = slip(slip(lastDie({ coins: { p1: 0, p2: 1, p3: 3, p4: 3 } }), 'coral'), 'coral');
    const end = draw(s, 'olive', 2);
    expect(end.legResult!.payouts.map((p) => [p.playerId, p.gain, p.coins])).toEqual([['p2', -1, 0], ['p1', 0, 0]]);
  });

  it('starts a new leg with all dice and slips, without boards, and the next player to move', () => {
    const s = timeOut(draw(board(slip(lastDie(), 'ivory'), 12, 'spring'), 'olive', 3)).state;
    expect(s).toMatchObject({ phase: 'turn', leg: 2, drawn: [], boards: {}, currentPlayerId: 'p4', legResult: null });
    expect(s.slipsLeft.ivory).toEqual(DERBY_SLIPS);
    expect(Object.values(s.slips).flat()).toEqual([]);
  });
});

describe('the end of the race', () => {
  const near: Record<number, DerbyTortoise[]> = { 4: ['mustard'], 8: ['cobalt', 'olive'], 15: ['coral', 'ivory'] };

  it('comes as soon as somebody is over the line, and the top of the stack wins', () => {
    const s = draw(slip(table(near), 'ivory'), 'coral', 2);
    expect(s).toMatchObject({ phase: 'leg_end', legResult: { raceOver: true } });
    expect(s.legResult!.order).toEqual(['ivory', 'coral', 'olive', 'cobalt', 'mustard']);
    const over = timeOut(s);
    expect(over.state.phase).toBe('game_over');
    expect(over.state.coins).toEqual({ p1: 8, p2: 4, p3: 3, p4: 3 });
  });

  it('pays the bets on the race in the order they were placed, the last first', () => {
    let s = table(near);
    s = bet(s, 'winner', 'ivory'); // p1
    s = bet(s, 'winner', 'coral');
    s = bet(s, 'winner', 'ivory');
    s = bet(s, 'last', 'mustard'); // p4
    s = bet(s, 'last', 'mustard'); // p1
    s = bet(s, 'last', 'olive');
    s = timeOut(draw(s, 'coral', 3)).state;
    expect(s.phase).toBe('finale');
    expect(s.finale!.map((r) => [r.playerId, r.pile, r.gain, r.coins])).toEqual([
      ['p4', 'last', 8, 11],
      ['p1', 'last', 5, 8],
      ['p2', 'last', -1, 2],
      ['p1', 'winner', 8, 16],
      ['p2', 'winner', -1, 1],
      ['p3', 'winner', 5, 9],
    ]);
    // Nothing is paid twice, and the coins are still the old ones while the bets are being opened.
    expect(s.coins).toEqual({ p1: 3, p2: 3, p3: 4, p4: 3 });
    expect(timeOut(s).state.coins).toEqual({ p1: 16, p2: 1, p3: 9, p4: 11 });
  });

  it('pays the sixth right bet as much as the fifth', () => {
    let s = table(near, {}, 7);
    for (let i = 0; i < 7; i++) s = bet(s, 'winner', 'ivory');
    s = timeOut(draw(s, 'coral', 3)).state;
    expect(s.finale!.map((r) => r.gain)).toEqual([8, 5, 3, 2, 1, 1, 1]);
  });

  it('announces each pile, and leaves time to read its last bet', () => {
    let s = table(near);
    for (const [pile, name] of [['last', 'coral'], ['winner', 'ivory'], ['last', 'mustard']] as const) s = bet(s, pile, name);
    s = timeOut(draw(s, 'coral', 3)).state;
    const { steps, totalMs } = finaleTimeline(s.finale!);
    expect(steps.map((step) => [step.pile, step.opened])).toEqual([['last', 0], ['last', 1], ['last', 2], ['winner', 2], ['winner', 3]]);
    const times = [...steps.map((step) => step.atMs), totalMs];
    expect(times[0]).toBe(0);
    for (const [i, at] of times.slice(1).entries()) expect(at - times[i]).toBeGreaterThanOrEqual(1_000);
  });

  it('takes nothing from a player who has nothing, whatever the bet', () => {
    let s = bet(table(near, { coins: { p1: 0, p2: 0, p3: 3, p4: 3 } }), 'last', 'ivory');
    s = bet(s, 'winner', 'ivory');
    s = timeOut(draw(s, 'coral', 3)).state;
    expect(s.finale!.map((r) => [r.playerId, r.gain, r.coins])).toEqual([['p1', 0, 0], ['p2', 8, 8]]);
  });

  it('gives 2 points and 1 to three or four players', () => {
    const coins = { p1: 9, p2: 12, p3: 5, p4: 3 };
    const { state, scoreDeltas } = timeOut(draw(table(near, { coins }), 'coral', 3));
    expect(state.rankings!.map((r) => [r.playerId, r.points])).toEqual([['p2', 2], ['p1', 1], ['p3', 0], ['p4', 0]]);
    expect(scoreDeltas).toEqual({ p2: 2, p1: 1 });
    const allEven = { p1: 6, p2: 7, p3: 7, p4: 7 };
    expect(timeOut(draw(table(near, { coins: allEven }), 'coral', 3)).scoreDeltas).toEqual({ p1: 2, p2: 2, p3: 2, p4: 2 });
  });

  it('shares places and points when players have equally many coins', () => {
    const coins = { p1: 9, p2: 12, p3: 13, p4: 3, p5: 7 };
    const { state, scoreDeltas } = timeOut(draw(table(near, { coins }, 5), 'coral', 3));
    // p1 gets 1 coin for the die.
    expect(state.rankings!.map((r) => [r.playerId, r.place, r.coins, r.points])).toEqual([
      ['p3', 1, 13, 3],
      ['p2', 2, 12, 2],
      ['p1', 3, 10, 1],
      ['p5', 4, 7, 0],
      ['p4', 5, 3, 0],
    ]);
    expect(scoreDeltas).toEqual({ p3: 3, p2: 2, p1: 1 });
    const tie = timeOut(draw(table(near, { coins: { ...coins, p3: 12 } }, 5), 'coral', 3));
    expect(tie.state.rankings!.map((r) => [r.place, r.points])).toEqual([[1, 3], [1, 3], [3, 1], [4, 0], [5, 0]]);
    expect(tie.scoreDeltas).toEqual({ p2: 3, p3: 3, p1: 1 });
  });
});

describe('secret bets', () => {
  it('use each tortoise once, for either pile', () => {
    const s = { ...bet(table(START), 'winner', 'coral'), currentPlayerId: 'p1' };
    expect(game.projectPrivate(s, 'p1')).toEqual({
      playerId: 'p1',
      cards: ['mustard', 'cobalt', 'olive', 'ivory'],
      bets: [{ pile: 'winner', tortoise: 'coral' }],
    });
    expect(refusal(s, 'p1', { type: 'bet', pile: 'last', tortoise: 'coral' })).toBeTruthy();
    expect(game.projectPrivate(s, 'p2').cards).toHaveLength(5);
  });

  it('show their owner and pile, but nothing that depends on the tortoise', () => {
    const start = table(START);
    const worlds = (['coral', 'ivory'] as const).map((tortoise) => {
      const step = act(start, 'p1', { type: 'bet', turn: 1, pile: 'last', tortoise });
      const { state, ...effects } = step;
      const watched = ['p2', 'p3'].map((id) => game.projectPrivate(state, id));
      return { pub: game.projectPublic(state), effects, watched };
    });
    expect(worlds[0]).toEqual(worlds[1]);
    expect(worlds[0].pub.piles).toEqual({ winner: [], last: ['p1'] });
    expect(worlds[0].pub).not.toHaveProperty('bets');
  });
});

describe('the odds', () => {
  it('are exact', () => {
    // Coral is 2 behind and moves last: it must climb on top with a 2 or pass with a 3.
    const odds = legOdds({
      track: trackOf({ 1: ['mustard', 'olive'], 4: ['coral'], 6: ['cobalt', 'ivory'] }),
      boards: {},
      diceLeft: ['coral'],
    });
    expect(odds.lead.coral).toBeCloseTo(2 / 3, 10);
    expect(odds.lead.ivory).toBeCloseTo(1 / 3, 10);
    expect(odds.second.ivory).toBeCloseTo(2 / 3, 10);
    expect(odds.second.cobalt).toBeCloseTo(1 / 3, 10);
    expect([5, 6, 7].map((space) => odds.hit[space])).toEqual([1 / 3, 1 / 3, 1 / 3]);
  });

  it('count boards and the finish, and agree with the engine in every case', () => {
    const boards = { p1: { space: 13, side: 'mud' }, p2: { space: 15, side: 'spring' } } as const;
    const expected = { lead: {} as Record<string, number>, second: {} as Record<string, number>, hit: [] as number[], finish: 0 };
    const add = (counts: Record<string, number>, key: string | number, share: number) => {
      counts[key] = (counts[key] ?? 0) + share;
    };
    /** The rules of the table, played through every order and roll of three dice. */
    const play = (track: DerbyTrack, dice: DerbyTortoise[], share: number, visited: number[]) => {
      if (dice.length === 0 || track[DERBY_FINISH].length > 0) {
        const [first, second] = tortoiseOrder(track);
        add(expected.lead, first, share);
        add(expected.second, second, share);
        for (const space of new Set(visited)) add(expected.hit as unknown as Record<number, number>, space, share);
        if (track[DERBY_FINISH].length > 0) expected.finish += share;
        return;
      }
      for (const tortoise of dice) {
        for (const roll of DERBY_ROLLS) {
          const step = resolveMove(track, boards, { tortoise, roll });
          const left = dice.filter((t) => t !== tortoise);
          play(applyMove(track, step), left, share / (dice.length * DERBY_ROLLS.length), [...visited, step.landed]);
        }
      }
    };
    const track = trackOf({ 10: ['ivory'], 12: ['coral', 'mustard'], 14: ['cobalt', 'olive'] });
    const diceLeft: DerbyTortoise[] = ['coral', 'mustard', 'olive'];
    play(track, diceLeft, 1, []);
    const odds = legOdds({ track, boards, diceLeft });
    for (const t of DERBY_TORTOISES) {
      expect(odds.lead[t], t).toBeCloseTo(expected.lead[t] ?? 0, 10);
      expect(odds.second[t], t).toBeCloseTo(expected.second[t] ?? 0, 10);
    }
    for (let space = 1; space <= DERBY_SPACES; space++) expect(odds.hit[space], `space ${space}`).toBeCloseTo(expected.hit[space] ?? 0, 10);
    expect(expected.finish).toBeGreaterThan(0.1);
    expect(odds.finish).toBeCloseTo(expected.finish, 10);
  });

  it('can be switched off', () => {
    expect(game.projectPublic(table(START, {}, 4, { showOdds: false })).odds).toBeNull();
  });
});

describe('the clock', () => {
  it('draws a die for whoever does nothing, says so, and does not wait long for them again', () => {
    const { state, sfx } = timeOut(table(START));
    expect(state).toMatchObject({ phase: 'moving', awayIds: ['p1'], move: { playerId: 'p1', timedOut: true } });
    expect(sfx).toBe('diceRoll');
    let s = timeOut(state).state;
    expect(s.log.at(-1)).toMatchObject({ kind: 'draw', playerId: 'p1', timedOut: true });
    vi.setSystemTime(s.phaseDeadline! - 1_000);
    for (let i = 0; i < 3; i++) s = slip(s, 'coral');
    expect(s.currentPlayerId).toBe('p1');
    expect(s.phaseDeadline! - Date.now()).toBeLessThan(10_000);
    const back = act(s, 'p1', { type: 'back' }).state;
    expect(back.awayIds).toEqual([]);
    expect(back.phaseDeadline! - Date.now()).toBeGreaterThanOrEqual(30_000);
    expect(slip(s, 'coral').awayIds).toEqual([]);
  });

  it('keeps its distance over a pause', () => {
    const s = table(START);
    const later = game.shiftDeadlines!(s, 5_000);
    expect(later.phaseDeadline).toBe(s.phaseDeadline! + 5_000);
    expect(later.turnStartedAt).toBe(s.turnStartedAt + 5_000);
  });
});

describe('what phones may send', () => {
  it('takes repeated and late taps without harm', () => {
    const s = table(START);
    const walking = move(s, { type: 'draw' });
    expect(act(walking, 'p1', { type: 'draw', turn: 1 })).toEqual({ state: walking });
    const taken = slip(s, 'coral');
    expect(act(taken, 'p1', { type: 'slip', turn: 1, tortoise: 'coral' })).toEqual({ state: taken });
    expect(act(taken, 'p2', { type: 'draw', turn: 1 })).toEqual({ state: taken });
  });

  it('refuses everything else and leaves the state alone', () => {
    const junk = [undefined, null, NaN, Infinity, -1, 1.5, 99, '', '1', 'constructor', '__proto__', {}, [], ['coral'], true];
    const states = [table(START), rolling(table(START), 'coral', 1), game.createInitialState(makeSeats(4), game.defaultOptions).state];
    for (const state of states) {
      const before = JSON.stringify(state);
      const send = (id: string, action: Record<string, unknown>) =>
        expect(act(state, id, action as DerbyAction).state, JSON.stringify(action)).toBe(state);
      for (const value of junk) {
        for (const type of ['draw', 'slip', 'board', 'bet']) {
          send('p1', { type, turn: value, tortoise: 'coral', space: 9, side: 'mud', pile: 'last' });
          for (const id of ['p2', 'nobody', '__proto__']) {
            send(id, { type, turn: state.turn, tortoise: 'coral', space: 9, side: 'mud', pile: 'last' });
          }
        }
        send('p1', { type: value, turn: state.turn });
        send('p1', { type: 'slip', turn: state.turn, tortoise: value });
        send('p1', { type: 'board', turn: state.turn, space: value, side: 'mud' });
        send('p1', { type: 'board', turn: state.turn, space: 9, side: value });
        send('p1', { type: 'bet', turn: state.turn, pile: value, tortoise: 'coral' });
        send('p1', { type: 'bet', turn: state.turn, pile: 'last', tortoise: value });
        send(String(value), { type: 'back' });
      }
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});

describe('AI players', () => {
  it('know their own bets, not those of the others', () => {
    vi.setSystemTime(NOW + 10_000);
    for (let seed = 1; seed <= 15; seed++) {
      const moves = (['coral', 'ivory'] as const).map((tortoise) => {
        const s = bet(table(START, { leg: 3 }), 'winner', tortoise);
        vi.setSystemTime(s.turnStartedAt + 10_000);
        const restore = seedRandom(seed);
        const choice = game.computeBotAction(s, 'p2', seatsOf(s));
        restore();
        return choice;
      });
      expect(moves[0]).not.toBeNull();
      expect(moves[0]).toEqual(moves[1]);
    }
  });

  it('take a slip that is certain to win, and none that is certain to lose', () => {
    const s = table({ 2: ['olive'], 7: ['coral'], 13: ['mustard', 'cobalt', 'ivory'] }, { drawn: allDrawnBut('olive') });
    vi.setSystemTime(NOW + 10_000);
    const state = { ...s, bets: DERBY_TORTOISES.map((tortoise) => ({ playerId: 'p1', pile: 'last' as const, tortoise })) };
    for (let i = 0; i < 30; i++) {
      expect(game.computeBotAction(state, 'p1', seatsOf(state))).toEqual({ type: 'slip', tortoise: 'ivory', turn: 1 });
    }
  });

  it('give people time to see the last move, and hurry when only AI is left', () => {
    const s = table(START);
    const seats = makeSeats(4).map((p, i) => ({ ...p, isBot: i !== 3 }));
    vi.setSystemTime(NOW + 1_200);
    expect(game.computeBotAction(s, 'p1', seats)).toBeNull();
    expect(game.computeBotAction(s, 'p1', seatsOf(s))).not.toBeNull();
    vi.setSystemTime(NOW + 4_000);
    expect(game.computeBotAction(s, 'p1', seats)).not.toBeNull();
    expect(game.computeBotAction(s, 'p2', seats)).toBeNull();
  });
});

describe('whole matches', () => {
  const check = (players: number) => (state: DerbyState) => {
    const pub = game.projectPublic(state);
    expect([...state.track.flat()].sort()).toEqual([...DERBY_TORTOISES].sort());
    expect(state.track[0]).toEqual([]);
    const isOver = state.phase === 'finale' || state.phase === 'game_over';
    for (const t of isOver ? [] : DERBY_TORTOISES) {
      const held = Object.values(state.slips).flat().filter((s) => s.tortoise === t).map((s) => s.value);
      expect([...held, ...state.slipsLeft[t]].sort()).toEqual([...DERBY_SLIPS].sort());
    }
    for (const id of state.seatOrder) expect(state.coins[id]).toBeGreaterThanOrEqual(0);
    const spaces = Object.values(state.boards).map((b) => b.space).sort((a, b) => a - b);
    spaces.forEach((space, i) => {
      expect(space).toBeGreaterThanOrEqual(2);
      expect(space).toBeLessThanOrEqual(DERBY_SPACES);
      if (i > 0) expect(space - spaces[i - 1]).toBeGreaterThan(1);
      if (state.phase === 'turn') expect(state.track[space]).toEqual([]);
    });
    expect(Object.values(state.odds.lead).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    if (!isOver) {
      const hidden = { ...state, bets: state.bets.map((b) => ({ ...b, tortoise: 'coral' as const })) };
      expect(JSON.stringify(pub)).toBe(JSON.stringify(game.projectPublic(hidden)));
    }
    if (state.phase === 'game_over') {
      expect(state.rankings).toHaveLength(players);
      expect(state.finale ?? []).toHaveLength(state.bets.length);
      for (const r of state.rankings!) expect(r.coins).toBe(state.coins[r.playerId]);
    } else {
      expect(state.phaseDeadline).toBeGreaterThan(Date.now());
    }
  };

  it.each([3, 4, 5, 6, 7, 8])('end in good time with %i AI players', (players) => {
    for (const [seed, options] of [[1, {}], [2, { showOdds: false }], [3, { turnSeconds: 45 }]] as const) {
      const { state, scores, ms } = simulate(game, { players, seed, options, onStep: check(players) });
      expect(ms).toBeLessThan(15 * 60_000);
      expect(scores).toEqual(Object.fromEntries(state.rankings!.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])));
    }
  });

  it('are carried by the clock when players put their phones down', () => {
    for (const absent of [['p2'], ['p1', 'p2', 'p3', 'p4']]) {
      const { state, ms } = simulate(game, { players: 4, seed: 11, absent, onStep: check(4) });
      expect(state.phase).toBe('game_over');
      expect(state.awayIds).toEqual(expect.arrayContaining(absent));
      expect(ms).toBeLessThan(15 * 60_000);
    }
  });
});
