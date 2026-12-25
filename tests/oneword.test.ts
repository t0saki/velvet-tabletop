import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bestMoments } from '../src/client/games/oneword/text.js';
import { ONEWORDS, wordsFor } from '../src/server/data/oneword.js';
import { onewordGame, type OnewordState } from '../src/server/games/oneword.js';
import { shiftGameDeadlines } from '../src/server/games/engine.js';
import { seedRandom } from '../src/server/lib/random.js';
import { ONEWORD_CATEGORIES } from '../src/shared/options/oneword.js';
import { clueProblem, guessMatches, sameWord, type OnewordAnswer, type OnewordRound } from '../src/shared/types/oneword.js';
import type { PlayerSeat } from '../src/shared/types.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const game = onewordGame;

/** `people` humans, then AI seats. */
function table(people: number, bots = 0): PlayerSeat[] {
  return makeSeats(people + bots).map((s, i) => ({ ...s, isBot: i >= people }));
}

const act = (state: OnewordState, id: string, action: object, seats: PlayerSeat[]) =>
  game.applyAction(state, id, action as never, seats);

function must(state: OnewordState, id: string, action: object, seats: PlayerSeat[]): OnewordState {
  const step = act(state, id, action, seats);
  expect(step.error).toBeUndefined();
  return step.state;
}

/** Let the clock run to the next deadline. */
function pass(state: OnewordState, seats: PlayerSeat[]) {
  vi.setSystemTime(state.phaseDeadline!);
  return game.onTick!(state, Date.now(), seats)!;
}

/** A match whose words are all apples, so that tests can write real clues. */
const APPLE: OnewordAnswer = { zh: '苹果', en: 'Apple', also: ['Apples'] };
function begin(seats: PlayerSeat[], rounds = 7, word = APPLE): OnewordState {
  const { state } = game.createInitialState(seats, { ...game.defaultOptions, rounds });
  return { ...state, deck: state.deck.map(() => word) };
}

/** Everybody writes, in table order. */
function writeAll(state: OnewordState, clues: string[], seats: PlayerSeat[]): OnewordState {
  return state.writerIds.reduce((s, id, i) => must(s, id, { type: 'write', slot: 0, text: clues[i] }, seats), state);
}

function checkAll(state: OnewordState, seats: PlayerSeat[]): OnewordState {
  return state.voterIds.reduce((s, id) => must(s, id, { type: 'checked' }, seats), state);
}

/** Up to the moment the guesser may speak. */
function atGuess(state: OnewordState, clues: string[], seats: PlayerSeat[]): OnewordState {
  let s = writeAll(state, clues, seats);
  if (s.phase === 'review') s = checkAll(s, seats);
  expect(s.phase).toBe('show');
  return pass(s, seats).state;
}

let restore: () => void;
beforeEach(() => {
  restore = seedRandom(11);
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
});
afterEach(() => {
  restore();
  vi.useRealTimers();
});

describe('words', () => {
  it('has at least 250 answers with 8 legal, different clues in both languages', () => {
    expect(ONEWORDS.length).toBeGreaterThanOrEqual(250);
    expect(new Set(ONEWORDS.map((w) => w.zh)).size).toBe(ONEWORDS.length);
    expect(new Set(ONEWORDS.map((w) => w.en.toLowerCase())).size).toBe(ONEWORDS.length);
    for (const entry of ONEWORDS) {
      expect(entry.clues.length, entry.en).toBeGreaterThanOrEqual(8);
      for (const lang of ['zh', 'en'] as const) {
        const clues = entry.clues.map((clue) => clue[lang]);
        for (const clue of clues) expect(clueProblem(clue, entry), `${clue} for ${entry.en}`).toBeNull();
        expect(clues.some((a, i) => clues.some((b, j) => i < j && sameWord(a, b))), `${entry.en} ${lang}`).toBe(false);
      }
      expect(guessMatches(entry.zh, entry) && guessMatches(entry.en, entry)).toBe(true);
    }
  });

  it('gives no two answers of a category the same name', () => {
    // Across categories a second name may recur: Mouse is right for 老鼠 and for 鼠标.
    const owner = new Map<string, string>();
    for (const { categoryId, zh, en, also } of ONEWORDS) {
      for (const name of [zh, en, ...also].map((n) => `${categoryId} ${n.toLowerCase()}`)) {
        expect(owner.get(name) ?? en, name).toBe(en);
        owner.set(name, en);
      }
    }
  });
});

describe('categories', () => {
  const mixed = (seats: PlayerSeat[], categories: string[], rounds = 13) =>
    game.createInitialState(seats, { ...game.defaultOptions, categories, rounds }).state;

  it('has enough words in every category for several long matches, in both languages', () => {
    for (const entry of ONEWORDS) expect(Object.keys(ONEWORD_CATEGORIES), entry.en).toContain(entry.categoryId);
    for (const id of Object.keys(ONEWORD_CATEGORIES)) {
      for (const language of ['zh', 'en'] as const) {
        expect(wordsFor(language, [id]).length, `${id} ${language}`).toBeGreaterThanOrEqual(45);
      }
    }
  });

  it('plays the everyday words unless the host chooses otherwise', () => {
    const { deck } = game.createInitialState(table(4), game.defaultOptions).state;
    expect(new Set(deck.map((word) => word.categoryId))).toEqual(new Set(['classic']));
  });

  it('takes the words of a match from the chosen categories only', () => {
    for (const seed of [1, 2, 3]) {
      const undo = seedRandom(seed);
      const { deck } = mixed(table(4), ['acg', 'cs']);
      undo();
      expect(deck).toHaveLength(13);
      for (const word of deck) expect(['acg', 'cs'], word.zh).toContain(word.categoryId);
    }
  });

  it('tells the writers where a word is from when the match mixes categories, and never the guesser', () => {
    const seats = table(4);
    const one = mixed(seats, ['physics']);
    const two = mixed(seats, ['physics', 'chem']);
    expect(game.projectPrivate(one, one.writerIds[0]).word).toEqual({ ...one.deck[0], categoryId: undefined });
    expect(game.projectPrivate(two, two.writerIds[0]).word).toEqual(two.deck[0]);
    expect(two.deck[0].categoryId).toMatch(/physics|chem/);
    expect(game.projectPrivate(two, two.guesserId)).toEqual({ playerId: two.guesserId });
    expect(JSON.stringify(game.projectPublic(two))).not.toContain('categoryId');
  });

  it('lets an AI guesser think of the words in play only', () => {
    const seats = table(1, 4);
    const guessIn = (categories: string[]) => {
      const start = mixed(seats, categories, 7);
      const s = atGuess({ ...start, deck: start.deck.map(() => APPLE) }, ['竹子', '四川', '黑白', '国宝'], seats);
      const undo = seedRandom(5);
      const action = game.computeBotAction(s, s.guesserId, seats);
      undo();
      return action;
    };
    expect(guessIn(['classic', 'cs'])).toEqual({ type: 'guess', text: '熊猫' });
    expect(guessIn(['cs'])).not.toEqual({ type: 'guess', text: '熊猫' });
  });

  it('carries on a match that began before there were categories', () => {
    const seats = table(1, 4);
    const start = begin(seats);
    const { categories: _, ...options } = start.options;
    const old = { ...start, options } as OnewordState;
    expect(game.projectPrivate(old, old.writerIds[0]).word).toEqual(APPLE);
    const s = atGuess(old, ['竹子', '四川', '黑白', '国宝'], seats);
    const undo = seedRandom(5);
    expect(game.computeBotAction(s, s.guesserId, seats)).toEqual({ type: 'guess', text: '熊猫' });
    undo();
  });
});

describe('comparing words', () => {
  it.each([
    ['red', 'RED '],
    ['ＲＥＤ', 'red'],
    ['snow-white', 'Snowwhite'],
    ['apples', 'apple'],
    ['cherries', 'cherry'],
    ['boxes', 'box'],
    ['houses', 'house'],
    ['buses', 'bus'],
    ['café', 'cafe'],
    ['红 色', '红色。'],
  ])('%s is the same as %s', (a, b) => {
    expect(sameWord(a, b)).toBe(true);
    expect(sameWord(b, a)).toBe(true);
  });

  it.each([
    ['glass', 'glas'],
    ['红', '红酒'],
    ['bus', 'bush'],
    ['as', 'a'],
  ])('%s is not the same as %s', (a, b) => expect(sameWord(a, b)).toBe(false));

  it('refuses clues that say the answer or a part of it, in either language', () => {
    const ice: OnewordAnswer = { zh: '冰淇淋', en: 'Ice cream', also: ['雪糕', 'Gelato'] };
    for (const clue of ['冰淇淋', '冰块', '雪糕', 'icecream', 'Ice', 'creamy', 'gelato', 'ICE-CREAM', '冰']) {
      expect(clueProblem(clue, ice), clue).not.toBeNull();
    }
    for (const clue of ['夏天', 'summer', '甜', '下雪', 'nice', '31']) expect(clueProblem(clue, ice), clue).toBeNull();
    const swim: OnewordAnswer = { zh: '游泳', en: 'Swimming', also: [] };
    for (const clue of ['swimmer', 'swim', 'swims']) expect(clueProblem(clue, swim), clue).not.toBeNull();
  });

  it('reads traditional characters like simplified ones', () => {
    const seats = table(4);
    const dragon = begin(seats, 7, { zh: '龙', en: 'Dragon', also: [] });
    expect(act(dragon, dragon.writerIds[0], { type: 'write', slot: 0, text: '恐龍' }, seats).error).toBeDefined();
    const s = writeAll(dragon, ['紅色', '红色', '中國'], seats);
    expect(s.clues.map((c) => [c.text, c.cancelled])).toEqual([['紅色', true], ['红色', true], ['中國', false]]);
    const guess = pass(checkAll(s, seats), seats).state;
    expect(must(guess, guess.guesserId, { type: 'guess', text: '龍' }, seats).phase).toBe('answer');
  });

  it('wants one word of a readable length', () => {
    for (const clue of ['', '   ', '两个，词', 'two words', '一二三四五六七', 'a'.repeat(21), '!!', '🍎']) {
      expect(clueProblem(clue, APPLE), clue).not.toBeNull();
    }
    for (const clue of ['一二三四五六', 'iPhone', 'rock’n', '007', '白 雪']) expect(clueProblem(clue, APPLE), clue).toBeNull();
  });

  it('never repeats the answer in what it says about a clue', () => {
    const { zh, en } = clueProblem('果汁', APPLE)!;
    expect(`${zh}${en}`).not.toMatch(/苹|果|apple/i);
  });

  it('accepts a guess with an article, a plural, another name or in the other language', () => {
    for (const guess of ['苹果', ' apple', 'The Apple!', 'an apple', 'APPLES']) expect(guessMatches(guess, APPLE)).toBe(true);
    for (const guess of ['苹果树', 'pineapple', '']) expect(guessMatches(guess, APPLE)).toBe(false);
  });
});

describe('writing', () => {
  it('moves on as soon as everybody has written', () => {
    const seats = table(5);
    const s = writeAll(begin(seats), ['红色', '牛顿', '树', '派'], seats);
    expect(s.phase).toBe('review');
    expect(s.clues.map((c) => c.cancelled)).toEqual([false, false, false, false]);
  });

  it('lets a writer change their mind until then', () => {
    const seats = table(4);
    let s = begin(seats);
    const [a] = s.writerIds;
    s = must(s, a, { type: 'write', slot: 0, text: '红色' }, seats);
    s = must(s, a, { type: 'write', slot: 0, text: '牛顿' }, seats);
    expect(game.projectPrivate(s, a).mine).toEqual(['牛顿']);
    expect(game.projectPublic(s).writers.map((w) => w.written)).toEqual([1, 0, 0]);
  });

  it('asks for two different clues each when three people play', () => {
    const seats = table(3);
    let s = begin(seats);
    const [a, b] = s.writerIds;
    s = must(s, a, { type: 'write', slot: 0, text: 'red' }, seats);
    expect(act(s, a, { type: 'write', slot: 1, text: 'Reds' }, seats).error).toBeDefined();
    s = must(s, a, { type: 'write', slot: 1, text: 'pie' }, seats);
    s = must(s, b, { type: 'write', slot: 0, text: 'Red' }, seats);
    expect(s.phase).toBe('write');
    s = must(s, b, { type: 'write', slot: 1, text: 'tree' }, seats);
    expect(s.clues.map((c) => [c.text, c.cancelled])).toEqual([
      ['red', true],
      ['Red', true],
      ['pie', false],
      ['tree', false],
    ]);
  });

  it('goes on with what there is when the time is up', () => {
    const seats = table(4);
    let s = begin(seats);
    s = must(s, s.writerIds[1], { type: 'write', slot: 0, text: '牛顿' }, seats);
    s = pass(s, seats).state;
    expect(s.phase).toBe('show');
    expect(s.clues.map((c) => c.text)).toEqual(['牛顿']);
  });

  it('skips the round without a penalty when nobody wrote anything', () => {
    const seats = table(4);
    const s = pass({ ...begin(seats), score: 2 }, seats).state;
    expect(s.phase).toBe('result');
    expect(s.history[0]).toMatchObject({ outcome: 'no_clues', points: 0, clues: [] });
    expect(s.score).toBe(2);
  });

  it('does not wait the full time for people who dropped out', () => {
    const seats = table(4);
    let s = begin(seats);
    const [a, b, away] = s.writerIds;
    s = must(s, a, { type: 'write', slot: 0, text: '红色' }, seats);
    s = must(s, b, { type: 'write', slot: 0, text: '牛顿' }, seats);
    expect(game.onTick!(s, Date.now(), seats)).toBeNull();
    const gone = seats.map((seat) => (seat.id === away ? { ...seat, connected: false } : seat));
    s = game.onTick!(s, Date.now(), gone)!.state;
    expect(s.phaseDeadline! - Date.now()).toBeLessThanOrEqual(8_000);
    expect(game.onTick!(s, Date.now(), gone)).toBeNull();
    expect(pass(s, gone).state.phase).toBe('review');
  });
});

describe('people who drop out', () => {
  const CLUES = ['红色', '牛顿', '派', '树'];
  const seats = table(5);
  const without = (...ids: string[]) => seats.map((s) => (ids.includes(s.id) ? { ...s, connected: false } : s));
  const tick = (s: OnewordState, now: number, who: PlayerSeat[]) => game.onTick!(s, now, who);
  const leftOf = (s: OnewordState) => s.phaseDeadline! - Date.now();

  it('gives a writer who only reloaded the page the rest of their time back', () => {
    let s = begin(seats);
    const [slow, ...others] = s.writerIds;
    for (const [i, id] of others.entries()) s = must(s, id, { type: 'write', slot: 0, text: CLUES[i] }, seats);
    const full = leftOf(s);
    s = tick(s, Date.now(), without(slow))!.state;
    expect(leftOf(s)).toBe(8_000);
    s = tick(s, Date.now() + 1_000, seats)!.state;
    expect(leftOf(s)).toBe(full);
    expect(tick(s, Date.now() + 2_000, seats)).toBeNull();
  });

  it('keeps that time across a pause', () => {
    let s = begin(seats);
    const [slow, ...others] = s.writerIds;
    for (const [i, id] of others.entries()) s = must(s, id, { type: 'write', slot: 0, text: CLUES[i] }, seats);
    const full = leftOf(s);
    s = tick(s, Date.now(), without(slow))!.state;
    s = shiftGameDeadlines(game, s, 60_000);
    expect(leftOf(s)).toBe(68_000);
    s = tick(s, Date.now(), seats)!.state;
    expect(leftOf(s)).toBe(full + 60_000);
  });

  it('does not hold up the review, the vote or the next round for them', () => {
    let s = writeAll(begin(seats), CLUES, seats);
    const [away, ...here] = s.writerIds;
    for (const id of here) s = must(s, id, { type: 'checked' }, seats);
    expect(s.phase).toBe('review');
    s = tick(s, Date.now(), without(away))!.state;
    expect(leftOf(s)).toBeLessThanOrEqual(8_000);

    s = pass(pass(s, seats).state, seats).state;
    s = must(s, s.guesserId, { type: 'guess', text: '樱桃' }, seats);
    s = must(s, here[0], { type: 'vote', close: true }, seats);
    s = must(s, here[1], { type: 'vote', close: false }, seats);
    s = tick(s, Date.now(), without(away, here[2]))!.state;
    expect(leftOf(s)).toBeLessThanOrEqual(8_000);

    s = pass(s, seats).state;
    expect(s.phase).toBe('result');
    for (const id of [s.guesserId, ...here]) s = must(s, id, { type: 'ready' }, seats);
    s = tick(s, Date.now(), without(away))!.state;
    expect(leftOf(s)).toBeLessThanOrEqual(8_000);
  });

  it('waits a little for a guesser who is gone, then moves on without a penalty', () => {
    let s = { ...atGuess(begin(seats), CLUES, seats), score: 2 };
    s = tick(s, Date.now(), without(s.guesserId))!.state;
    expect(leftOf(s)).toBe(15_000);
    s = pass(s, without(s.guesserId)).state;
    expect(s).toMatchObject({ phase: 'result', score: 2 });
    expect(s.phaseDeadline! - Date.now()).toBe(16_000);
  });

  it('lets the people who are still here guess before the AI of someone who left', () => {
    let s = pass(begin(seats), seats).state;
    const left = s.nextGuesserId!;
    const now = seats.map((seat) => (seat.id === left ? { ...seat, connected: false, botTakeover: true } : seat));
    const guessers: string[] = [];
    for (let i = 0; i < 4; i++) {
      s = pass(s, now).state;
      guessers.push(s.guesserId);
      s = pass(s, now).state;
    }
    expect(guessers.indexOf(left)).toBe(3);
  });
});

describe('review', () => {
  const seats = table(5);
  const reviewing = () => writeAll(begin(seats), ['红色', '朱红', '牛顿', '派'], seats);
  const markPair = (state: OnewordState, id: string) =>
    must(must(state, id, { type: 'mark', clue: 0, on: true }, seats), id, { type: 'mark', clue: 1, on: true }, seats);

  it('cancels two clues when a majority says they mean the same', () => {
    let s = reviewing();
    for (const id of s.writerIds.slice(0, 3)) s = markPair(s, id);
    expect(checkAll(s, seats).clues.map((c) => c.cancelled)).toEqual([true, true, false, false]);
  });

  it('leaves them alone at half of the votes, or when the marks do not meet', () => {
    let s = reviewing();
    for (const id of s.writerIds.slice(0, 2)) s = markPair(s, id);
    s = must(s, s.writerIds[2], { type: 'mark', clue: 0, on: true }, seats);
    s = must(s, s.writerIds[2], { type: 'mark', clue: 2, on: true }, seats);
    expect(checkAll(s, seats).clues.every((c) => !c.cancelled)).toBe(true);
  });

  it('can cancel a clue that means the same as one that is already cancelled', () => {
    let s = writeAll(begin(seats), ['红色', '紅色', '朱红', '派'], seats);
    expect(s.phase).toBe('review');
    for (const id of s.writerIds) {
      s = must(s, id, { type: 'mark', clue: 0, on: true }, seats);
      s = must(s, id, { type: 'mark', clue: 2, on: true }, seats);
    }
    expect(checkAll(s, seats).clues.map((c) => c.cancelled)).toEqual([true, true, true, false]);
  });

  it('counts the marks of people who never pressed the button', () => {
    let s = reviewing();
    for (const id of s.writerIds.slice(0, 3)) s = markPair(s, id);
    expect(pass(s, seats).state.clues.filter((c) => c.cancelled)).toHaveLength(2);
  });

  it('is open again for whoever changes a mark', () => {
    let s = reviewing();
    const [a] = s.writerIds;
    s = must(s, a, { type: 'checked' }, seats);
    s = must(s, a, { type: 'mark', clue: 0, on: true }, seats);
    expect(game.projectPublic(s).votedIds).toEqual([]);
  });

  it('is skipped when there is nothing to compare or no person to do it', () => {
    expect(writeAll(begin(seats), ['红色', '红色', '派', '派'], seats).phase).toBe('show');
    const withBots = table(1, 4);
    const s = begin(withBots);
    expect(s.guesserId).toBe('p1');
    expect(writeAll(s, ['红色', '牛顿', '派', '树'], withBots).phase).toBe('show');
  });

  it('asks only people when AI players write too', () => {
    const mixed = table(3, 2);
    const s = writeAll(begin(mixed), ['红色', '牛顿', '派', '树'], mixed);
    expect(s.voterIds).toHaveLength(2);
    expect(s.voterIds.every((id) => ['p1', 'p2', 'p3'].includes(id))).toBe(true);
  });
});

describe('guessing', () => {
  const seats = table(5);
  const CLUES = ['红色', '牛顿', '派', '树'];

  it('gives a point for the right word, after a short breath', () => {
    let s = atGuess(begin(seats), CLUES, seats);
    s = must(s, s.guesserId, { type: 'guess', text: 'apple' }, seats);
    expect(s.phase).toBe('answer');
    expect(game.projectPublic(s).history).toEqual([]);
    s = pass(s, seats).state;
    expect(s).toMatchObject({ phase: 'result', score: 1 });
    expect(s.history[0]).toMatchObject({ outcome: 'correct', guess: 'apple', points: 1 });
  });

  it('costs nothing to pass, or to run out of time', () => {
    const start = { ...atGuess(begin(seats), CLUES, seats), score: 3 };
    expect(must(start, start.guesserId, { type: 'pass' }, seats)).toMatchObject({ phase: 'result', score: 3 });
    const late = pass(start, seats).state;
    expect(late.score).toBe(3);
    expect(late.history[0]).toMatchObject({ outcome: 'passed', timedOut: true });
  });

  it.each([
    [3, 2, -1],
    [0, 0, 0],
  ])('takes a point for a wrong word, but never below zero (%i -> %i)', (before, after, points) => {
    let s: OnewordState = { ...atGuess(begin(seats), CLUES, seats), score: before };
    s = must(s, s.guesserId, { type: 'guess', text: '樱桃' }, seats);
    expect(s.phase).toBe('judge');
    for (const id of s.voterIds.slice(0, 3)) s = must(s, id, { type: 'vote', close: false }, seats);
    expect(s).toMatchObject({ phase: 'result', score: after });
    expect(s.history[0]).toMatchObject({ outcome: 'wrong', points });
  });

  it('lets a majority of the writers accept a near miss', () => {
    let s = atGuess(begin(seats), CLUES, seats);
    s = must(s, s.guesserId, { type: 'guess', text: '平果' }, seats);
    for (const id of s.voterIds.slice(0, 2)) s = must(s, id, { type: 'vote', close: true }, seats);
    expect(s.phase).toBe('judge');
    s = must(s, s.voterIds[2], { type: 'vote', close: true }, seats);
    expect(s.history[0]).toMatchObject({ outcome: 'correct', closeEnough: true });
  });

  it('counts only the votes that were given when time runs out', () => {
    let s = atGuess(begin(seats), CLUES, seats);
    s = must(s, s.guesserId, { type: 'guess', text: '平果' }, seats);
    expect(pass(s, seats).state.history[0].outcome).toBe('wrong');
    s = must(s, s.voterIds[0], { type: 'vote', close: true }, seats);
    expect(pass(s, seats).state.history[0].outcome).toBe('correct');
  });

  it('is skipped, with nothing lost, when every clue was cancelled', () => {
    let s = writeAll({ ...begin(seats), score: 1 }, ['红色', '红色', 'red', 'Red'], seats);
    expect(game.projectPublic(s).table).toEqual(s.writerIds.map((playerId) => ({ playerId })));
    s = pass(s, seats).state;
    expect(s).toMatchObject({ phase: 'result', score: 1 });
    expect(s.history[0].outcome).toBe('no_clues');
  });
});

describe('the match', () => {
  it('goes on when every person is ready, and lets everybody guess before anyone guesses twice', () => {
    const seats = table(3, 1);
    let s = begin(seats);
    const guessers: string[] = [];
    for (let i = 0; i < 4; i++) {
      guessers.push(s.guesserId);
      s = pass(s, seats).state;
      expect(s.phase).toBe('result');
      expect(s.nextGuesserId).toBeDefined();
      const next = s.nextGuesserId;
      for (const id of ['p1', 'p1', 'p2', 'p3']) s = must(s, id, { type: 'ready' }, seats);
      expect(s).toMatchObject({ phase: 'write', guesserId: next });
    }
    expect(new Set(guessers)).toEqual(new Set(['p1', 'p2', 'p3', 'p4']));
    expect(guessers[3]).toBe('p4');
  });

  it('does not make somebody guess who dropped out', () => {
    const seats = table(4);
    let s = pass(begin(seats), seats).state;
    const away = s.nextGuesserId!;
    const gone = seats.map((seat) => (seat.id === away ? { ...seat, connected: false } : seat));
    s = pass(s, gone).state;
    expect(s.guesserId).not.toBe(away);
    s = pass(pass(s, seats).state, seats).state;
    expect(s.guesserId).toBe(away);
  });

  it('gives everybody the same party points', () => {
    const seats = table(4);
    let s = begin(seats);
    s = { ...s, history: Array(6).fill({ guesserId: 'p1', answer: APPLE, clues: [], outcome: 'correct', points: 1 }), score: 6 };
    s = pass(s, seats).state;
    const end = pass(s, seats);
    expect(end.state.phase).toBe('game_over');
    expect(end.scoreDeltas).toEqual({ p1: 2, p2: 2, p3: 2, p4: 2 });
    expect(game.projectPublic(end.state)).toMatchObject({ score: 6, round: 7, partyPoints: 2 });
  });

  it.each([
    [7, 30, 45],
    [10, 45, 60],
    [13, 60, 90],
  ])('follows the options: %i rounds, %i s to write, %i s to guess', (rounds, clueSeconds, guessSeconds) => {
    const seats = table(4);
    let s = game.createInitialState(seats, { ...game.defaultOptions, rounds, clueSeconds, guessSeconds }).state;
    const left = () => (s.phaseDeadline! - Date.now()) / 1_000;
    expect(left()).toBe(clueSeconds * 1.5);
    s = pass({ ...s, deck: s.deck.map(() => APPLE) }, seats).state;
    s = pass(s, seats).state;
    expect(left()).toBe(clueSeconds);
    s = atGuess(s, ['红色', '牛顿', '派'], seats);
    expect(left()).toBe(guessSeconds);
    while (s.phase !== 'game_over') s = pass(s, seats).state;
    expect(s.history).toHaveLength(rounds);
  });

  it('leaves out words that only make sense in Chinese when the room plays in English', () => {
    const seats = table(4);
    const zongzi = (language: 'zh' | 'en') =>
      game
        .createInitialState(seats, { ...game.defaultOptions, rounds: ONEWORDS.length }, { language, usedContent: [] })
        .state.deck.some((word) => word.zh === '粽子');
    expect(zongzi('zh')).toBe(true);
    expect(zongzi('en')).toBe(false);
  });

  it('prefers words this room has not seen', () => {
    const seats = table(4);
    const usedContent = ONEWORDS.slice(20).map((w) => w.en);
    const first = game.createInitialState(seats, game.defaultOptions, { language: 'en', usedContent });
    const fresh = new Set(ONEWORDS.slice(0, 20).map((w) => w.en));
    expect(first.state.deck.every((w) => fresh.has(w.en))).toBe(true);
    expect(first.usedContent).toEqual([first.state.deck[0].en]);
  });
});

describe('best moments', () => {
  const round = (clues: Array<[string, string, boolean]>): OnewordRound => ({
    guesserId: 'p9',
    answer: APPLE,
    clues: clues.map(([playerId, text, cancelled]) => ({ playerId, text, cancelled })),
    outcome: 'wrong',
    points: 0,
  });
  const moments = (r: OnewordRound) => bestMoments([r], (id) => id.toUpperCase(), (answer) => answer.en);

  it('says who wrote the same word', () => {
    expect(moments(round([['p1', 'Red', true], ['p2', 'red', true], ['p3', 'pie', false]]))).toEqual([
      { zh: '「Apple」：P1、P2 都写了「Red」', en: 'Apple: P1 and P2 both wrote “Red”' },
    ]);
  });

  it('also remembers clues the writers cancelled for meaning the same', () => {
    expect(moments(round([['p1', '红的', true], ['p2', '朱红', true], ['p3', '派', false]]))).toEqual([
      { zh: '「Apple」：「红的」「朱红」撞车，全作废了', en: 'Apple: “红的” and “朱红” cancelled each other' },
    ]);
  });

  it('has nothing to tell about a round without a clash', () => {
    expect(moments(round([['p1', '红', false], ['p3', '派', false]]))).toEqual([]);
  });
});

describe('secrets', () => {
  const secretsOf = (s: OnewordState) => {
    const word = s.deck[s.history.length];
    return [word.zh, word.en, ...word.also];
  };

  it('never shows the guesser or the TV the word, the cancelled clues or who judged how', () => {
    const seats = table(5);
    const visible = (s: OnewordState) => JSON.stringify([game.projectPublic(s), game.projectPrivate(s, s.guesserId)]);
    let s = begin(seats);
    const [a, b] = s.writerIds;
    s = must(s, a, { type: 'write', slot: 0, text: '牛顿' }, seats);
    expect(visible(s)).not.toMatch(/苹果|Apple|牛顿/);
    s = writeAll(s, ['牛顿', '牛顿', '派', '树'], seats);
    expect(s.phase).toBe('review');
    expect(visible(s)).not.toMatch(/苹果|Apple|牛顿|派|树|cancelled/);
    expect(game.projectPrivate(s, b).clues).toHaveLength(4);
    s = pass(checkAll(s, seats), seats).state;
    expect(visible(s)).not.toMatch(/苹果|Apple|牛顿/);
    expect(visible(s)).toMatch(/派.*树/);
    s = must(s, s.guesserId, { type: 'guess', text: '樱桃' }, seats);
    s = must(s, s.voterIds[0], { type: 'vote', close: true }, seats);
    expect(visible(s)).not.toMatch(/苹果|Apple|牛顿|true|false/);
  });

  it('looks and sounds the same to the guesser whatever the word and the cancelled clues are', () => {
    const seats = table(6);
    /** Everything the guesser can see or hear, step by step up to the guess. */
    const evening = (word: OnewordAnswer, twins: string) => {
      const heard: unknown[] = [];
      const open = ['竹子', '四川', '国宝'];
      vi.setSystemTime(1_700_000_000_000);
      const undo = seedRandom(3);
      let s = begin(seats, 7, word);
      undo();
      const take = (step: ReturnType<typeof act> | ReturnType<typeof pass>) => {
        s = step.state;
        heard.push([step.sfx, step.voiceClip, game.projectPublic(s), game.projectPrivate(s, s.guesserId)]);
      };
      const [a, b, c, d, e] = s.writerIds;
      take(act(s, a, { type: 'write', slot: 0, text: word.zh }, seats));
      take(act(s, a, { type: 'write', slot: 0, text: twins }, seats));
      take(act(s, a, { type: 'write', slot: 0, text: `${twins}色` }, seats));
      take(act(s, b, { type: 'write', slot: 0, text: `${twins}色` }, seats));
      for (const [i, id] of [c, d, e].entries()) take(act(s, id, { type: 'write', slot: 0, text: open[i] }, seats));
      expect(s.phase).toBe('review');
      take(act(s, a, { type: 'mark', clue: 0, on: true }, seats));
      take(pass(s, seats));
      take(pass(s, seats));
      expect(s.phase).toBe('guess');
      take(act(s, s.guesserId, { type: 'guess', text: '香蕉' }, seats));
      take(act(s, a, { type: 'vote', close: false }, seats));
      return JSON.stringify(heard);
    };
    const worlds = [evening(APPLE, '红'), evening({ zh: '月亮', en: 'Moon', also: ['月'] }, '白')];
    expect(worlds[0]).not.toContain('红');
    expect(worlds[0]).toBe(worlds[1]);
  });

  it('gives an AI guesser no more than the open clues', () => {
    const seats = table(1, 4);
    const at = (word: OnewordAnswer) => {
      const s = atGuess(begin(seats, 7, word), ['竹子', '四川', '黑白', '国宝'], seats);
      const undo = seedRandom(5);
      const action = game.computeBotAction(s, s.guesserId, seats);
      undo();
      return action;
    };
    expect(at(APPLE)).toEqual({ type: 'guess', text: '熊猫' });
    expect(at({ zh: '月亮', en: 'Moon', also: [] })).toEqual(at(APPLE));
  });

  it('makes no sound that depends on the word', () => {
    const seats = table(5);
    const s = atGuess(begin(seats), ['红色', '牛顿', '派', '树'], seats);
    const right = act(s, s.guesserId, { type: 'guess', text: '苹果' }, seats);
    const wrong = act(s, s.guesserId, { type: 'guess', text: '樱桃' }, seats);
    expect([right.sfx, right.voiceClip]).toEqual([wrong.sfx, wrong.voiceClip]);
  });

  it.each([3, 4, 5, 6, 7, 8, 9, 10])('plays whole AI matches with %i players', (players) => {
    for (const seed of [1, 2, 3]) {
      const { state, scores } = simulate(game, {
        players,
        seed,
        options: { rounds: 7 },
        onStep: (s) => {
          expect(s.score).toBeGreaterThanOrEqual(0);
          expect(s.score).toBe(s.history.reduce((sum, r) => sum + r.points, 0));
          expect(s.writerIds).toHaveLength(players - 1);
          expect(s.writerIds).not.toContain(s.guesserId);
          if (s.phase === 'result' || s.phase === 'game_over') return;
          const { table: cards, guess, history: _, ...pub } = game.projectPublic(s);
          // An AI may well guess the word; everything else on the table must not contain it.
          const open = JSON.stringify([pub, cards, game.projectPrivate(s, s.guesserId)]).toLowerCase();
          for (const secret of secretsOf(s).filter((name) => name.length > 1)) {
            expect(open).not.toContain(`"${secret.toLowerCase()}"`);
          }
          for (const clue of s.clues.filter((c) => c.cancelled)) expect(cards.map((c) => c.text)).not.toContain(clue.text);
        },
      });
      expect(state.history).toHaveLength(7);
      expect(new Set(state.history.map((r) => r.answer.en)).size).toBe(7);
      expect(new Set(Object.values(scores)).size).toBeLessThanOrEqual(1);
    }
  });

  it('is carried by the clock when people put their phones down', () => {
    const { state } = simulate(game, { players: 5, seed: 4, options: { rounds: 7 }, absent: ['p1', 'p2', 'p3', 'p4', 'p5'] });
    expect(state.history.every((r) => r.outcome === 'no_clues')).toBe(true);
    const some = simulate(game, { players: 4, seed: 4, options: { rounds: 7 }, absent: ['p2'] }).state;
    expect(some.history.filter((r) => r.guesserId === 'p2').every((r) => r.outcome !== 'wrong')).toBe(true);
    expect(some.score).toBeGreaterThan(0);
  });
});

describe('hostile input', () => {
  const JUNK = [undefined, null, NaN, -1, 1.5, 99, '', '0', {}, [], true, 'length', '__proto__'];

  it('refuses nonsense and leaves the state alone', () => {
    const seats = table(5);
    const write = begin(seats);
    const review = writeAll(write, ['红色', '牛顿', '派', '树'], seats);
    const guess = atGuess(write, ['红色', '牛顿', '派', '树'], seats);
    const judge = must(guess, guess.guesserId, { type: 'guess', text: '樱桃' }, seats);
    const writer = write.writerIds[0];
    const tries: Array<[OnewordState, string, object]> = [
      ...JUNK.map((slot): [OnewordState, string, object] => [write, writer, { type: 'write', slot, text: '红色' }]),
      ...JUNK.map((text): [OnewordState, string, object] => [write, writer, { type: 'write', slot: 0, text: text === '0' || text === 'length' ? '' : text }]),
      ...JUNK.map((clue): [OnewordState, string, object] => [review, writer, { type: 'mark', clue, on: true }]),
      [review, writer, { type: 'mark', clue: 0, on: 'yes' }],
      [guess, guess.guesserId, { type: 'guess', text: 5 }],
      [guess, guess.guesserId, { type: 'guess', text: ' ！' }],
      [guess, guess.guesserId, { type: 'guess', text: 'x'.repeat(5_000) }],
      [guess, writer, { type: 'guess', text: '苹果' }],
      [guess, writer, { type: 'pass' }],
      [judge, judge.guesserId, { type: 'vote', close: true }],
      [judge, writer, { type: 'vote', close: 1 }],
      [review, review.guesserId, { type: 'checked' }],
      [write, write.guesserId, { type: 'write', slot: 0, text: '红色' }],
      [write, writer, { type: 'guess', text: '苹果' }],
      [write, 'stranger', { type: 'ready' }],
      [write, writer, { type: 'toString' }],
      [write, writer, { type: 'nope' }],
    ];
    for (const [state, id, action] of tries) {
      const before = structuredClone(state);
      const step = act(state, id, action, seats);
      expect(step.error, JSON.stringify(action)).toMatchObject({ zh: expect.any(String), en: expect.any(String) });
      expect(step.state).toBe(state);
      expect(state).toEqual(before);
    }
  });

  it('shrugs off repeated and late taps', () => {
    const seats = table(5);
    let s = writeAll(begin(seats), ['红色', '牛顿', '派', '树'], seats);
    s = must(s, s.writerIds[0], { type: 'checked' }, seats);
    expect(must(s, s.writerIds[0], { type: 'checked' }, seats)).toBe(s);
    expect(must(s, s.writerIds[0], { type: 'ready' }, seats)).toBe(s);
    const late = act(s, s.writerIds[0], { type: 'write', slot: 0, text: '脆' }, seats);
    expect(late.error).toBeDefined();
    expect(late.state).toBe(s);
  });
});
