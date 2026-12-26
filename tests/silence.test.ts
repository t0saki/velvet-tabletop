import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { silenceGame as game, type SilenceAction, type SilenceState } from '../src/server/games/silence.js';
import { seedRandom } from '../src/server/lib/random.js';
import { SILENCE_BREATH_MS, SILENCE_STALL_MS, rewardFor, topOf, type SilenceDifficulty } from '../src/shared/types/silence.js';
import type { PlayerSeat } from '../src/shared/types.js';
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

const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const people = (count: number): PlayerSeat[] => makeSeats(count).map((seat) => ({ ...seat, isBot: false }));
const deal = (players: number, difficulty: SilenceDifficulty = 'normal') =>
  game.createInitialState(makeSeats(players), { difficulty }).state;

/** A level in full swing in which everybody holds exactly the given cards. */
function table(hands: number[][], over: Partial<SilenceState> = {}): SilenceState {
  const state = deal(hands.length);
  return {
    ...state,
    phase: 'play',
    level: 2,
    hands: Object.fromEntries(state.seatOrder.map((id, i) => [id, hands[i]])),
    stretch: 1,
    wait: { top: topOf(over.pile ?? []), since: Date.now(), beat: 1 },
    phaseDeadline: Date.now() + SILENCE_STALL_MS,
    ...over,
  };
}

const act = (state: SilenceState, id: string, action: SilenceAction, seats = people(state.seatOrder.length)) =>
  game.applyAction(state, id, action, seats);
const play = (state: SilenceState, id: string, card: number) =>
  act(state, id, { type: 'play', stretch: state.stretch, card }).state;
const ask = (state: SilenceState, id: string) => act(state, id, { type: 'ask_star', stretch: state.stretch });
const answer = (state: SilenceState, id: string, agree: boolean) =>
  act(state, id, { type: 'answer_star', stretch: state.stretch, agree });
const tick = (state: SilenceState, seats = people(state.seatOrder.length)) =>
  game.onTick!(state, Date.now(), seats)?.state ?? state;
/** Lets the current phase run out. */
const timeOut = (state: SilenceState) => {
  vi.setSystemTime(state.phaseDeadline!);
  return game.onTick!(state, Date.now(), people(state.seatOrder.length))!;
};
const pileOf = (state: SilenceState) => state.pile.map(({ card }) => card);

describe('setting the table', () => {
  it.each([
    [2, 12, 2],
    [3, 10, 3],
    [4, 8, 4],
    [5, 8, 5],
    [6, 7, 5],
    [7, 6, 5],
    [8, 6, 5],
  ])('gives %i players %i levels and %i candles', (players, levels, candles) => {
    expect(deal(players)).toMatchObject({ levels, candles, stars: 1, level: 1, phase: 'focus' });
  });

  it('changes candles and stars with the difficulty', () => {
    expect(deal(4, 'easy')).toMatchObject({ candles: 6, stars: 2 });
    expect(deal(4, 'hard')).toMatchObject({ candles: 3, stars: 0 });
    expect(deal(2, 'hard')).toMatchObject({ candles: 1, stars: 0 });
  });

  it('rewards levels 2, 5, 8 with a star and 3, 6, 9 with a candle, but never the last one', () => {
    expect([1, 2, 3, 4, 5, 6].map((level) => rewardFor(level, 7))).toEqual([null, 'star', 'candle', null, 'star', 'candle']);
    expect(rewardFor(8, 8)).toBeNull();
  });
});

describe('holding still before a level', () => {
  const hold = (state: SilenceState, id: string, on = true) => act(state, id, { type: 'hold', level: state.level, on }).state;

  it('starts with a breath once everybody holds at the same time', () => {
    let state = hold(hold(deal(3), 'p1'), 'p2');
    state = hold(hold(state, 'p1', false), 'p3');
    expect(state).toMatchObject({ phase: 'focus', holdingIds: ['p2', 'p3'] });
    state = hold(state, 'p1');
    expect(state.phase).toBe('breath');
    // Letting go is fine from here on.
    expect(hold(state, 'p1', false)).toBe(state);
    expect(timeOut(state).state).toMatchObject({ phase: 'play', stretch: 1 });
  });

  it('does not wait longer than half a minute for anybody', () => {
    const state = deal(3);
    expect(state.phaseDeadline! - NOW).toBe(30_000);
    expect(timeOut(state).state.phase).toBe('breath');
  });

  it('ignores a finger from another level and a second one from the same player', () => {
    const state = hold(deal(3), 'p1');
    expect(hold(state, 'p1')).toBe(state);
    expect(act(state, 'p2', { type: 'hold', level: 2, on: true }).state).toBe(state);
  });
});

describe('playing cards', () => {
  it('lays cards down in rising order and finishes the level with the last one', () => {
    let state = play(table([[10, 40], [20]]), 'p1', 10);
    state = play(state, 'p2', 20);
    expect(state).toMatchObject({ phase: 'play', candles: 2 });
    state = play(state, 'p1', 40);
    expect(state.phase).toBe('level_done');
    expect(pileOf(state)).toEqual([10, 20, 40]);
    expect(timeOut(state).state).toMatchObject({ phase: 'focus', level: 3, stars: 2, candles: 2 });
  });

  it('takes only the lowest card of a hand', () => {
    const state = table([[10, 40], [20]]);
    expect(act(state, 'p1', { type: 'play', stretch: 1, card: 40 })).toMatchObject({ state, error: { en: expect.any(String) } });
  });

  it('ignores the second half of a double tap', () => {
    const state = play(table([[10, 11], [20]]), 'p1', 10);
    expect(act(state, 'p1', { type: 'play', stretch: 1, card: 10 })).toEqual({ state });
  });

  it('costs one candle to play over lower cards, which are all laid aside', () => {
    const played = play(table([[30, 60], [12, 25, 70], [29, 50]]), 'p1', 30);
    later(300);
    const state = tick(played);
    expect(state).toMatchObject({ phase: 'slip', candles: 2, hands: { p1: [60], p2: [70], p3: [50] } });
    expect(state.slip).toEqual({
      cause: { card: 30, playerId: 'p1' },
      stalled: false,
      lower: [{ card: 12, playerId: 'p2' }, { card: 25, playerId: 'p2' }, { card: 29, playerId: 'p3' }],
    });
    expect(timeOut(state).state).toMatchObject({ phase: 'play', stretch: 2, slip: null });
  });

  it('finishes the level when a slip leaves nobody with a card', () => {
    const played = play(table([[30], [12]]), 'p1', 30);
    later(300);
    expect(timeOut(tick(played)).state.phase).toBe('level_done');
  });

  it('does not tell anybody about a slip before it is certain', () => {
    const wrong = play(table([[30, 60], [12, 70]]), 'p1', 30);
    const right = play(table([[30, 60], [42, 70]]), 'p1', 30);
    expect(game.projectPublic(wrong)).toEqual(game.projectPublic(right));
  });
});

describe('two people who play neighbouring numbers', () => {
  const hands = [[10, 12, 40], [11, 41]];

  it('are pointed out until the next card', () => {
    const state = play(play(table(hands), 'p1', 10), 'p2', 11);
    expect(state.pair).toEqual({ by: 'numbers', low: { card: 10, playerId: 'p1' }, high: { card: 11, playerId: 'p2' } });
    expect(play(play(state, 'p1', 12), 'p1', 40).pair).toBeNull();
  });

  it('are not when one person played both, or when the lower card came down before an interruption', () => {
    expect(play(play(table([[10, 11], [40]]), 'p1', 10), 'p1', 11).pair).toBeNull();
    expect(play(table([[40], [11, 41]], { pile: [{ card: 10, playerId: 'p1' }] }), 'p2', 11).pair).toBeNull();
  });
});

describe('two taps at almost the same moment', () => {
  const played = () => play(table([[30, 60], [29, 70], [50, 80]]), 'p1', 30);

  it('puts the cards in order when the lower one follows within a blink', () => {
    const before = played();
    later(240);
    const state = play(before, 'p2', 29);
    expect(pileOf(state)).toEqual([29, 30]);
    later(1_000);
    expect(tick(state)).toMatchObject({ phase: 'play', candles: 3 });
  });

  it('tells the table which card was put in below, until the next one lands', () => {
    const before = played();
    expect(game.projectPublic(before).pair).toBeNull();
    later(200);
    const state = play(before, 'p2', 29);
    expect(game.projectPublic(state).pair).toEqual({
      by: 'taps',
      low: { card: 29, playerId: 'p2' },
      high: { card: 30, playerId: 'p1' },
    });
    later(3_000);
    expect(game.projectPublic(play(state, 'p3', 50)).pair).toBeNull();
  });

  it('is a slip when it follows later, and the late card counts as laid aside', () => {
    const before = played();
    later(320);
    expect(play(before, 'p2', 29)).toMatchObject({ phase: 'slip', candles: 2, slip: { lower: [{ card: 29 }] } });
  });

  it('never costs a second candle for a tap from before the slip was shown', () => {
    const before = played();
    later(100);
    const during = play(before, 'p3', 50);
    expect(during.hands.p3).toEqual([50, 80]);
    later(200);
    const slip = tick(during);
    expect(act(slip, 'p3', { type: 'play', stretch: 1, card: 50 }).state).toBe(slip);
    const resumed = timeOut(slip).state;
    expect(act(resumed, 'p3', { type: 'play', stretch: 1, card: 50 }).state).toBe(resumed);
    expect(resumed).toMatchObject({ phase: 'play', candles: 2 });
  });
});

describe('the shooting star', () => {
  const start = (over: Partial<SilenceState> = {}) => table([[10, 40], [20, 21], [30]], over);

  it('lays everybody’s lowest card aside once all who hold cards agree', () => {
    let state = ask(start(), 'p2').state;
    expect(state).toMatchObject({ phase: 'vote', vote: { proposerId: 'p2', agreedIds: ['p2'] } });
    state = answer(answer(state, 'p1', true).state, 'p3', true).state;
    expect(state).toMatchObject({ phase: 'star', stars: 0, candles: 3, hands: { p1: [40], p2: [21], p3: [] } });
    expect(state.starCards.map(({ card }) => card)).toEqual([10, 20, 30]);
    expect(timeOut(state).state).toMatchObject({ phase: 'play', stretch: 2 });
  });

  it('is kept when somebody refuses, and needs another card before it can be proposed again', () => {
    let state = answer(ask(start(), 'p2').state, 'p1', false).state;
    expect(state).toMatchObject({ phase: 'breath', stars: 1, vote: { refusedId: 'p1' } });
    state = timeOut(state).state;
    expect(ask(state, 'p2').error).toBeDefined();
    expect(ask(play(state, 'p1', 10), 'p2').state.phase).toBe('vote');
  });

  it('can be taken back by anybody who agreed, as long as somebody has yet to answer', () => {
    const asked = ask(start(), 'p2').state;
    expect(answer(asked, 'p2', true).state).toBe(asked);
    expect(answer(asked, 'p2', false).state).toMatchObject({ phase: 'breath', stars: 1, vote: { refusedId: 'p2' } });
    const agreed = answer(asked, 'p1', true).state;
    expect(answer(agreed, 'p1', false).state).toMatchObject({ phase: 'breath', stars: 1, vote: { refusedId: 'p1' } });
  });

  it('is kept when not everybody answers in time', () => {
    const state = ask(start(), 'p2').state;
    expect(state.phaseDeadline! - Date.now()).toBe(10_000);
    expect(timeOut(state).state).toMatchObject({ phase: 'breath', stars: 1, vote: { refusedId: null } });
  });

  it('is up to those who still hold cards', () => {
    const state = table([[10], [], [30]]);
    expect(ask(state, 'p2').error).toBeDefined();
    const vote = ask(state, 'p1').state;
    expect(answer(vote, 'p2', false).error).toBeDefined();
    const star = answer(vote, 'p3', true).state;
    expect(star.phase).toBe('star');
    expect(timeOut(star).state.phase).toBe('level_done');
  });

  it('cannot be used when there is none, nor to get out of a slip', () => {
    expect(ask(start({ stars: 0 }), 'p1').error).toBeDefined();
    const wrong = play(start(), 'p2', 20);
    expect(ask(wrong, 'p1').state).toBe(wrong);
  });
});

describe('a long silence', () => {
  it('lets the lowest card go down after a minute and a half, for one candle', () => {
    const { state } = timeOut(table([[40, 50], [20, 70]]));
    expect(state).toMatchObject({ phase: 'slip', candles: 1, hands: { p1: [40, 50], p2: [70] } });
    expect(state.slip).toEqual({ cause: { card: 20, playerId: 'p2' }, stalled: true, lower: [] });
    expect(pileOf(state)).toEqual([20]);
  });

  it('costs nothing when the host moves things along', () => {
    const { state } = game.forceSkipCurrent(table([[40, 50], [20, 70]]), people(2));
    expect(state).toMatchObject({ phase: 'play', candles: 2, hands: { p2: [70] } });
  });

  it('counts as a played card for the next proposal of the star', () => {
    const fallen = timeOut(table([[40, 60], [20, 70]], { mayAskForStar: false })).state;
    expect(timeOut(fallen).state).toMatchObject({ phase: 'play', mayAskForStar: true });
  });
});

describe('a pause', () => {
  const pause = (state: SilenceState, ms = 60_000) => {
    later(ms);
    return game.shiftDeadlines!(state, ms);
  };

  it('ends with a breath together, because nobody can pick up a silence in the middle', () => {
    const state = table([[40, 60], [20, 70]], { mayAskForStar: false });
    later(8_000);
    const resumed = pause(state);
    expect(resumed).toMatchObject({ phase: 'breath', phaseDeadline: Date.now() + SILENCE_BREATH_MS, hands: state.hands });
    // A tap from before the pause.
    expect(act(resumed, 'p2', { type: 'play', stretch: 1, card: 20 }).state).toBe(resumed);
    const { state: on } = timeOut(resumed);
    expect(on).toMatchObject({ phase: 'play', stretch: 2, candles: 2, mayAskForStar: false, wait: { since: Date.now() } });
    expect(on.phaseDeadline).toBe(Date.now() + SILENCE_STALL_MS);
    expect(pause(resumed).phaseDeadline).toBe(Date.now() + SILENCE_BREATH_MS);
  });

  it('holds everything else where it was', () => {
    const wrong = play(table([[30, 60], [12, 70]]), 'p1', 30);
    later(100);
    const resumed = pause(wrong);
    expect(resumed).toMatchObject({ phase: 'play', tooHighSince: wrong.tooHighSince! + 60_000 });
    expect(tick(resumed)).toBe(resumed);
    later(200);
    const slip = tick(resumed);
    expect(slip.phase).toBe('slip');
    expect(pause(slip)).toMatchObject({ phase: 'slip', slip: slip.slip, phaseDeadline: slip.phaseDeadline! + 60_000 });
    expect(pause({ ...slip, phase: 'game_over', phaseDeadline: undefined }).phaseDeadline).toBeUndefined();
  });
});

describe('the end', () => {
  const lose = (level: number) => {
    const played = play(table([[30, 60], [12, 70], [], []], { level, candles: 1 }), 'p1', 30);
    later(300);
    const slip = tick(played);
    expect(slip).toMatchObject({ phase: 'slip', candles: 0 });
    return timeOut(slip);
  };

  it.each([
    [2, 1, 1],
    [4, 3, 1],
    [5, 4, 2],
    [8, 7, 2],
  ])('comes with the last candle: failing at level %i of 8 means %i done and %i points', (level, levelsDone, points) => {
    const { state, scoreDeltas } = lose(level);
    expect(state).toMatchObject({ phase: 'game_over', phaseDeadline: undefined });
    expect(state.result).toEqual({
      won: false,
      levelsDone,
      points,
      handsLeft: { p1: [60], p2: [70], p3: [], p4: [] },
      hastiest: null,
    });
    expect(scoreDeltas).toEqual({ p1: points, p2: points, p3: points, p4: points });
  });

  it('is a win for everybody after the last level, which is celebrated like the others', () => {
    const done = play(table([[30], []], { level: 12 }), 'p1', 30);
    expect(done).toMatchObject({ phase: 'level_done', result: null });
    expect(game.projectPublic(done).reward).toBeNull();
    const won = timeOut(done);
    expect(won.state).toMatchObject({ phase: 'game_over', result: { won: true, levelsDone: 12, points: 3 } });
    expect(won.scoreDeltas).toEqual({ p1: 3, p2: 3 });
  });

  it('is a win too when a slip or the star takes the very last cards', () => {
    const played = play(table([[30], [12]], { level: 12 }), 'p1', 30);
    later(300);
    expect(timeOut(timeOut(tick(played)).state).state.result).toMatchObject({ won: true });
    const star = answer(ask(table([[30], [12]], { level: 12 }), 'p1').state, 'p2', true).state;
    expect(timeOut(timeOut(star).state).state.result).toMatchObject({ won: true });
  });

  it('is a defeat when the last card costs the last candle', () => {
    const played = play(table([[30], [12]], { level: 12, candles: 1 }), 'p1', 30);
    later(300);
    expect(timeOut(tick(played)).state.result).toMatchObject({ won: false, levelsDone: 11, points: 2 });
  });

  it('teases whoever was too early most often, but not for a single card, a silence or half the table', () => {
    const hastiestAfter = (slipsBy: Record<string, number>) =>
      timeOut({ ...table([[30, 60], [12, 70], [], []], { candles: 0, slipsBy }), phase: 'slip' }).state.result!.hastiest;
    expect(hastiestAfter({ p1: 3, p2: 1 })).toEqual({ playerIds: ['p1'], times: 3 });
    expect(hastiestAfter({ p1: 2, p3: 2 })).toEqual({ playerIds: ['p1', 'p3'], times: 2 });
    expect(hastiestAfter({ p1: 2, p2: 2, p3: 2 })).toBeNull();
    expect(hastiestAfter({ p1: 1 })).toBeNull();
    const played = play(table([[30, 60], [12, 70]]), 'p1', 30);
    later(300);
    expect(tick(played).slipsBy).toEqual({ p1: 1 });
    expect(timeOut(table([[40, 50], [20, 70]])).state.slipsBy).toEqual({});
  });

  it('tells about the closest two cards of different people and about the longest silence', () => {
    let state = table([[10, 11, 50], [14, 52], [90]], { level: 8 });
    const steps: Array<[ms: number, id: string, card: number]> = [
      [4_000, 'p1', 10],
      [500, 'p1', 11],
      [2_000, 'p2', 14],
      [9_000, 'p1', 50],
      [1_500, 'p2', 52],
      [7_000, 'p3', 90],
    ];
    for (const [ms, id, card] of steps) {
      later(ms);
      state = play(state, id, card);
    }
    expect(state.phase).toBe('level_done');
    expect(game.projectPublic(state)).toMatchObject({ closeCall: null, longestWait: null });
    const over = game.projectPublic({ ...state, phase: 'game_over' });
    expect(over.closeCall).toEqual({ level: 8, low: { card: 50, playerId: 'p1' }, high: { card: 52, playerId: 'p2' }, ms: 1_500 });
    expect(over.longestWait).toEqual({ level: 8, broken: { card: 50, playerId: 'p1' }, ms: 9_000 });
  });
});

describe('AI players', () => {
  const bots = (count: number, ...persons: string[]) =>
    makeSeats(count).map((seat) => ({ ...seat, isBot: !persons.includes(seat.id) }));
  const wouldDo = (state: SilenceState, id = 'p1') => game.computeBotAction(state, id, bots(state.seatOrder.length));
  /** How long this seat lets the pile lie before it plays. */
  const patience = (state: SilenceState, id = 'p1') => {
    for (let ms = 0; ms < SILENCE_STALL_MS; ms += 50) {
      vi.setSystemTime(state.wait.since + ms);
      if (wouldDo(state, id)?.type === 'play') return ms;
    }
    return Infinity;
  };

  it('wait longer the higher their card is', () => {
    const waits = [5, 20, 60].map((card) => patience(table([[card], [90]])));
    expect(waits).toEqual([...waits].sort((a, b) => a - b));
    expect(waits[2]).toBeGreaterThan(4 * waits[0]);
  });

  it('never react to the hidden cards of anybody else', () => {
    for (let mood = 0; mood < 40; mood++) {
      const pile = [{ card: 20, playerId: 'p3' }];
      const waits = [[21, 22], [39, 99], [80, 81]].map((others) =>
        patience(table([[40, 60], others, [90]], { mood, pile })),
      );
      expect(new Set(waits).size).toBe(1);
    }
  });

  it('play at once when nobody can hold anything lower', () => {
    expect(patience(table([[70, 90], [], []]))).toBeLessThan(1_000);
    expect(patience(table([[21], [50]], { pile: [{ card: 20, playerId: 'p2' }] }))).toBeLessThan(1_000);
  });

  it('follow the pace of the people', () => {
    const paceAfter = (msPerNumber: number) => {
      let state = table([[10, 20, 30, 40], [90]]);
      for (const card of [10, 20, 30, 40]) {
        later(450 + 10 * msPerNumber);
        state = game.applyAction(state, 'p1', { type: 'play', stretch: 1, card }, bots(2, 'p1')).state;
      }
      return state.pace;
    };
    expect(paceAfter(1_000)).toBeGreaterThan(850);
    expect(paceAfter(300)).toBeLessThan(400);
  });

  it('learn nothing from somebody who plays quickly because nobody else can be lower', () => {
    const quick = (state: SilenceState) => {
      later(700);
      const [card] = state.hands.p1;
      return game.applyAction(state, 'p1', { type: 'play', stretch: 1, card }, bots(3, 'p1')).state.pace;
    };
    const pile = [{ card: 40, playerId: 'p2' }];
    const alone = table([[60, 80], [], []], { pile });
    expect(quick(alone)).toBe(alone.pace);
    // The star has just shown that the others hold nothing below 70.
    const aside = [{ card: 41, playerId: 'p1' }, { card: 70, playerId: 'p2' }, { card: 75, playerId: 'p3' }];
    const sure = table([[60], [90], [91]], { pile, aside });
    expect(quick(sure)).toBe(sure.pace);
    expect(quick(table([[60], [90], [91]], { pile }))).toBeLessThan(400);
  });

  it('agree to a star, and ask for one themselves only with the last candle', () => {
    const crowd = [[60, 61, 62, 63], [70, 71, 72, 73], [80, 81, 82, 83]];
    const pile = [{ card: 50, playerId: 'p1' }];
    const [safe, desperate] = [3, 1].map((candles) => table(crowd, { pile, candles }));
    later(1_500);
    expect(wouldDo(safe)).toBeNull();
    expect(wouldDo(desperate)).toMatchObject({ type: 'ask_star' });
    expect(wouldDo(ask(safe, 'p2').state)).toMatchObject({ type: 'answer_star', agree: true });
  });

  it('take over for a phone that has dropped out', () => {
    const seats = people(2).map((seat) => ({ ...seat, connected: seat.id !== 'p2' }));
    let state = table([[90], [5]]);
    for (let i = 0; i < 40 && state.pile.length === 0; i++) {
      later(250);
      state = tick(state, seats);
    }
    expect(state.pile).toEqual([{ card: 5, playerId: 'p2' }]);
  });
});

describe('secrets', () => {
  /** The same table, with other cards in place of all that nobody has seen. */
  const withOtherHands = (state: SilenceState): SilenceState => {
    const known = new Set([...state.pile, ...state.aside].map(({ card }) => card));
    const free = Array.from({ length: 100 }, (_, i) => 100 - i).filter((n) => !known.has(n));
    const hands = Object.fromEntries(
      Object.entries(state.hands).map(([id, hand]) => [id, free.splice(0, hand.length).sort((a, b) => a - b)]),
    );
    return { ...state, hands };
  };

  it('never reach the public state, in any phase', () => {
    const seen = new Set<string>();
    for (const difficulty of ['easy', 'hard']) {
      simulate(game, {
        players: 5,
        seed: 3,
        options: { difficulty },
        onStep: (state) => {
          if (state.phase === 'game_over') return;
          seen.add(state.phase);
          expect(game.projectPublic(withOtherHands(state))).toEqual(game.projectPublic(state));
        },
      });
    }
    expect([...seen].sort()).toEqual(['breath', 'focus', 'level_done', 'play', 'slip', 'star', 'vote']);
  });

  it('show a player nothing but the own hand', () => {
    expect(game.projectPrivate(table([[10, 40], [20], [30]]), 'p2')).toEqual({ playerId: 'p2', hand: [20] });
  });

  it('cannot be heard: a card that is too early sounds like one that is right', () => {
    const effectsOver = (others: number[]) => {
      const { state: _, ...effects } = act(table([[30, 60], others]), 'p1', { type: 'play', stretch: 1, card: 30 });
      return effects;
    };
    expect(effectsOver([12, 70])).toEqual(effectsOver([42, 70]));
  });
});

describe('a phone that nobody touches', () => {
  const beat = (state: SilenceState) => {
    later(250);
    return tick(state);
  };
  const holdAll = (state: SilenceState, ids: string[]) =>
    ids.reduce((s, id) => act(s, id, { type: 'hold', level: s.level, on: true }).state, state);
  /** Everybody but p3 holds, twice in a row, and p3 does nothing in between. */
  const afterTwoLevels = () => {
    const second = timeOut(holdAll(deal(3), ['p1', 'p2'])).state;
    expect(game.projectPublic(second).awayIds).toEqual([]);
    return timeOut(holdAll({ ...deal(3), missed: second.missed }, ['p1', 'p2'])).state;
  };

  it('is played for after two starts without a sign of life, and holds the next start up no longer', () => {
    const state = afterTwoLevels();
    expect(game.projectPublic(state).awayIds).toEqual(['p3']);
    let playing = table([[90], [95], [5]], { missed: state.missed });
    for (let i = 0; i < 40 && playing.pile.length === 0; i++) playing = beat(playing);
    expect(playing.pile).toEqual([{ card: 5, playerId: 'p3' }]);
    const start = beat({ ...deal(3), missed: state.missed });
    expect(start.holdingIds).toEqual(['p3']);
    expect(holdAll(start, ['p1', 'p2']).phase).toBe('breath');
  });

  it('is its owner’s again with the first touch', () => {
    const { missed } = afterTwoLevels();
    const playing = table([[90], [95], [5]], { missed });
    expect(game.projectPublic(play(playing, 'p3', 5)).awayIds).toEqual([]);
    // What the phone sends for the first tap on the card, so that it does not play it by accident.
    const awake = act(playing, 'p3', { type: 'hold', level: playing.level, on: false }).state;
    expect(awake).toEqual({ ...playing, missed: {} });
    const start = beat({ ...deal(3), missed });
    const back = act(start, 'p3', { type: 'hold', level: 1, on: true }).state;
    expect(back).toMatchObject({ phase: 'focus', holdingIds: ['p3'], missed: {} });
    // Whoever plays was only late for the start.
    const once = { p3: 1 };
    expect(play(table([[90], [95], [5]], { missed: once }), 'p3', 5).missed).toEqual({});
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, NaN, Infinity, -1, 1.5, 1e99, '30', {}, [], [30], true, '__proto__'];

  it('is refused or ignored in every phase and never changes the state', () => {
    const playing = table([[30, 60], [40, 70]]);
    const states = [deal(2), playing, ask(playing, 'p1').state];
    for (const state of states) {
      for (const value of junk) {
        const actions = [
          { type: 'hold', level: value, on: true },
          { type: 'hold', level: state.level, on: value === true ? 'yes' : value },
          { type: 'play', stretch: value, card: 30 },
          { type: 'play', stretch: state.stretch, card: value },
          { type: 'ask_star', stretch: value },
          { type: 'answer_star', stretch: value, agree: true },
          { type: 'answer_star', stretch: state.stretch, agree: value === true ? 1 : value },
          { type: '__proto__' },
        ];
        for (const action of actions) {
          for (const id of ['p2', 'stranger', '__proto__']) {
            expect(act(state, id, action as SilenceAction).state).toBe(state);
          }
        }
      }
    }
  });
});

describe('whole matches', () => {
  const allCards = (state: SilenceState) =>
    [...state.pile, ...state.aside, ...Object.values(state.hands).flat().map((card) => ({ card }))].map(({ card }) => card);

  it.each([2, 3, 4, 5, 6, 7, 8])('reach a fair end with %i AI players', (players) => {
    for (const seed of [1, 2, 3]) {
      const { state, scores } = simulate(game, {
        players,
        seed,
        options: { difficulty: 'easy' },
        onStep: (s) => {
          const cards = allCards(s);
          expect(cards).toHaveLength(s.level * players);
          expect(new Set(cards).size).toBe(cards.length);
          const pub = game.projectPublic(s);
          const secret = new Set(Object.values(s.hands).flat());
          const shown = [...pub.pile, ...pub.starCards, ...(pub.slip ? [pub.slip.cause, ...pub.slip.lower] : [])];
          expect(shown.some(({ card }) => secret.has(card))).toBe(false);
          expect(pub).not.toHaveProperty('hands');
          if (s.phase !== 'game_over') expect(pub.result).toBeNull();
          expect(s.candles).toBeGreaterThanOrEqual(s.phase === 'slip' || s.phase === 'game_over' ? 0 : 1);
          expect(s.stars).toBeGreaterThanOrEqual(0);
        },
      });
      const { won, points } = state.result!;
      expect(won ? state.candles > 0 : state.candles === 0).toBe(true);
      expect(Object.values(scores)).toEqual(new Array(players).fill(points));
    }
  });

  it('end by the clock alone when nobody touches a phone', () => {
    const { state, ms } = simulate(game, { players: 4, seed: 5, absent: ['p1', 'p2', 'p3', 'p4'] });
    expect(state.result?.won).toBe(false);
    expect(ms).toBeLessThan(15 * 60_000);
  });

  it('go on when one player never moves', () => {
    const { state } = simulate(game, { players: 5, seed: 6, absent: ['p3'] });
    expect(state.phase).toBe('game_over');
  });
});
