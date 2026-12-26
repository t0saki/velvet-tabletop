import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guessNeedle, placeHint } from '../src/server/data/dialBots.js';
import { DIAL_SCALES } from '../src/server/data/dialScales.js';
import { dialGame, type DialAction, type DialState } from '../src/server/games/dial.js';
import { seedRandom } from '../src/server/lib/random.js';
import { getGameCatalogEntry } from '../src/shared/catalog.js';
import {
  DIAL_EDGE,
  dialCleanHint,
  dialHintProblem,
  dialMedian,
  dialPoints,
  dialRevealTimeline,
  dialVerdict,
  type DialOptions,
} from '../src/shared/types/dial.js';
import type { PlayerSeat } from '../src/shared/types.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const NOW = 1_700_000_000_000;

let restoreRandom: () => void;
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  restoreRandom = seedRandom(7);
});
afterEach(() => {
  restoreRandom();
  vi.useRealTimers();
});

/** A table of people, played by hand. */
class Table {
  readonly seats: PlayerSeat[];
  state: DialState;

  constructor(players: number, options: Partial<DialOptions> = {}, usedContent: string[] = []) {
    this.seats = makeSeats(players).map((seat) => ({ ...seat, isBot: false }));
    const context = { language: 'zh' as const, usedContent };
    this.state = dialGame.createInitialState(this.seats, { ...dialGame.defaultOptions, ...options }, context).state;
  }

  get hinter() {
    return this.state.hinters[this.state.round - 1];
  }

  /** In the order in which their needles are listed. */
  get guessers() {
    const at = this.state.seatOrder.indexOf(this.hinter);
    return [...this.state.seatOrder.slice(at + 1), ...this.state.seatOrder.slice(0, at)];
  }

  get public() {
    return dialGame.projectPublic(this.state);
  }

  /** `round` is filled in; everything else is sent as it is. */
  send(playerId: string, action: Record<string, unknown>) {
    const result = dialGame.applyAction(this.state, playerId, { round: this.state.round, ...action } as DialAction, this.seats);
    this.state = result.state;
    return result;
  }

  /** Moves the clock and lets the room tick once. */
  wait(ms: number) {
    vi.setSystemTime(Date.now() + ms);
    const step = dialGame.onTick!(this.state, Date.now(), this.seats);
    if (step) this.state = step.state;
    return step;
  }

  /** Runs the clock down until the phase is over. */
  timeout() {
    return this.wait(this.state.phaseDeadline! - Date.now())!;
  }

  /** The hint is out, and the mark is where the test wants it. */
  hinted(mark = 50) {
    this.send(this.hinter, { type: 'pick', scale: 0 });
    this.send(this.hinter, { type: 'aloud' });
    this.state = { ...this.state, mark };
    return this;
  }

  /** Locks one needle per guesser; `null` leaves it untouched. Then the cover opens. */
  guessed(...values: Array<number | null>) {
    this.guessers.forEach((id, i) => {
      if (values[i] !== null) this.send(id, { type: 'lock', value: values[i] });
    });
    if (this.state.phase === 'guess') this.timeout();
    return this;
  }

  /** From the reveal to the points. */
  shown() {
    this.timeout();
    return this;
  }

  scores(...ids: string[]) {
    return ids.map((id) => this.state.scores[id]);
  }
}

describe('scoring', () => {
  it('pays 4, 3, 2, 1 and nothing, by distance to either side', () => {
    const worth = [0, 4, 5, 9, 10, 15, 16, 22, 23, 50];
    const points = [4, 4, 3, 3, 2, 2, 1, 1, 0, 0];
    expect(worth.map((d) => dialPoints(50 + d, 50))).toEqual(points);
    expect(worth.map((d) => dialPoints(50 - d, 50))).toEqual(points);
  });

  it('gives the closest needle one more, and the hinter the average rounded up', () => {
    const table = new Table(5).hinted(50).guessed(52, 57, 38, 90);
    const [a, b, c, d] = table.guessers;
    expect(table.state.phase).toBe('reveal');
    const { hinter } = table;
    expect(table.scores(a, b, c, d, hinter)).toEqual([0, 0, 0, 0, 0]);
    table.shown();
    // 4 + 3 + 2 + 0 = 9 over four needles is 2.25
    expect(table.scores(a, b, c, d, hinter)).toEqual([5, 3, 2, 0, 3]);
  });

  it('gives the extra point to everybody who is equally close', () => {
    const table = new Table(4).hinted(50).guessed(43, 57, 80).shown();
    expect(table.scores(...table.guessers)).toEqual([4, 4, 0]);
  });

  it('gives no extra point when even the closest needle missed', () => {
    const table = new Table(3).hinted(10).guessed(70, 90).shown();
    expect(Object.values(table.state.scores)).toEqual([0, 0, 0]);
    expect(table.state.history[0].needles.map((n) => n.closest)).toEqual([false, false]);
  });

  it('does not count a needle nobody turned, neither for its player nor in the average', () => {
    const table = new Table(4).hinted(50).guessed(50, null, null).shown();
    expect(table.scores(...table.guessers, table.hinter)).toEqual([5, 0, 0, 4]);
    expect(table.state.history[0].needles).toHaveLength(1);
  });

  it('leaves AI needles out of the average as long as a person guesses', () => {
    const withAi = (...ai: number[]) => {
      const table = new Table(4).hinted(50);
      for (const i of ai) table.seats.find((seat) => seat.id === table.guessers[i])!.isBot = true;
      return table.guessed(50, 90, 90).shown();
    };
    const hinterOf = (table: Table) => table.state.scores[table.hinter];
    expect(hinterOf(withAi())).toBe(2); // 4 + 0 + 0 over three needles
    expect(hinterOf(withAi(1, 2))).toBe(4);
    expect(hinterOf(withAi(0))).toBe(0);
    expect(hinterOf(withAi(0, 1, 2))).toBe(2);
    const table = withAi(0);
    expect(table.scores(table.guessers[0])).toEqual([5]);
  });

  it('counts a needle that was turned but not locked', () => {
    const table = new Table(3).hinted(50);
    table.send(table.guessers[0], { type: 'needle', value: 20 });
    table.send(table.guessers[0], { type: 'needle', value: 49 });
    table.timeout();
    expect(table.state.history[0].needles).toMatchObject([{ value: 49, points: 4, closest: true }]);
  });

  it('survives a round in which nobody turned a needle', () => {
    const table = new Table(3).hinted(50).guessed(null, null);
    expect(table.state.phase).toBe('reveal');
    table.shown();
    expect(Object.values(table.state.scores)).toEqual([0, 0, 0]);
  });

  it('ranks by score, lets ties share a place, and pays the podium', () => {
    const table = new Table(5, { turnsEach: 1 });
    const [a, b, c, d, e] = table.state.seatOrder;
    table.state = { ...table.state, phase: 'result', round: 5, scores: { [a]: 9, [b]: 12, [c]: 12, [d]: 0, [e]: 3 } };
    const end = table.timeout();
    expect(table.state.phase).toBe('game_over');
    expect(table.public.rankings!.map((r) => [r.playerId, r.place])).toEqual([[b, 1], [c, 1], [a, 3], [e, 4], [d, 5]]);
    expect(end.scoreDeltas).toEqual({ [b]: 3, [c]: 3, [a]: 1 });
  });

  it('pays 2 and 1 at a small table, and nothing for a score of zero', () => {
    const table = new Table(3, { turnsEach: 1 });
    const [a, b, c] = table.state.seatOrder;
    table.state = { ...table.state, phase: 'result', round: 3, scores: { [a]: 4, [b]: 0, [c]: 0 } };
    expect(table.timeout().scoreDeltas).toEqual({ [a]: 2 });
    expect(table.public.rankings!.map((r) => r.points)).toEqual([2, 0, 0]);
    expect([b, c].every((id) => table.state.scores[id] === 0)).toBe(true);
  });
});

describe('one needle together', () => {
  it('takes the needle in the middle, or halfway between two', () => {
    expect(dialMedian([90, 10, 40])).toBe(40);
    expect(dialMedian([10, 40, 50, 90])).toBe(45);
    expect(dialMedian([])).toBeUndefined();
  });

  it('scores only the middle needle, for the table', () => {
    const table = new Table(4, { mode: 'together' }).hinted(50).guessed(10, 58, 90).shown();
    expect(table.state.teamScore).toBe(3);
    expect(table.state.history[0]).toMatchObject({ tableNeedle: { value: 58, points: 3 }, hinterPoints: 0 });
    expect(Object.values(table.state.scores)).toEqual([0, 0, 0, 0]);
  });

  it('has AI players wait for the people, then join them where the hint means nothing to them', () => {
    const table = new Table(4, { mode: 'together' }).hinted(80);
    const [a, b, ai] = table.guessers;
    const seat = (id: string) => table.seats.find((s) => s.id === id)!;
    seat(ai).isBot = true;
    const think = () => dialGame.computeBotAction(table.state, ai, table.seats);
    table.send(ai, { type: 'needle', value: 20 });
    table.send(a, { type: 'lock', value: 78 });
    expect(think()).toBeNull();
    table.send(b, { type: 'needle', value: 82 });
    expect(think()).toBeNull();
    seat(b).connected = false;
    expect(think()).toEqual({ type: 'lock', round: 1, value: 80 });
    seat(b).connected = true;
    table.send(b, { type: 'lock', value: 82 });
    table.send(ai, think()!);
    expect(table.state.history[0].tableNeedle).toEqual({ value: 80, points: 4 });
  });

  it('shows every needle to everybody while it moves', () => {
    const table = new Table(4, { mode: 'together' }).hinted();
    const [a] = table.guessers;
    table.send(a, { type: 'needle', value: 33 });
    expect(table.public.liveNeedles).toEqual([{ playerId: a, value: 33 }]);
  });

  it('judges the table by its share of the possible points, without skipped rounds', () => {
    expect(dialVerdict(28, 10)).toMatchObject({ level: 'in_tune', best: 40, partyPoints: 3 });
    expect(dialVerdict(27, 10)).toMatchObject({ level: 'close', partyPoints: 2 });
    expect(dialVerdict(20, 10)).toMatchObject({ level: 'close', partyPoints: 2 });
    expect(dialVerdict(19, 10)).toMatchObject({ level: 'apart', partyPoints: 1 });
    expect(dialVerdict(0, 0)).toMatchObject({ level: 'apart', partyPoints: 1 });

    const table = new Table(3, { mode: 'together', turnsEach: 1 });
    table.timeout(); // no hint
    table.timeout();
    table.hinted(50).guessed(50, 50).shown().timeout();
    table.hinted(50).guessed(0, 0).shown();
    const end = table.timeout();
    expect(table.public.verdict).toEqual({ level: 'close', best: 8, partyPoints: 2 });
    expect(end.scoreDeltas).toEqual({ p1: 2, p2: 2, p3: 2 });
  });
});

describe('a round', () => {
  it('gives every player equally many turns, round the table', () => {
    for (const [players, turns] of [[3, 3], [4, 2], [6, 2], [7, 1], [10, 1]]) {
      const { hinters, seatOrder } = new Table(players).state;
      expect(hinters).toHaveLength(players * turns);
      const first = seatOrder.indexOf(hinters[0]);
      hinters.forEach((id, i) => expect(id).toBe(seatOrder[(first + i) % players]));
    }
    for (const turnsEach of [1, 2, 3]) {
      const { hinters, deck } = new Table(10, { turnsEach }).state;
      expect(hinters).toHaveLength(10 * turnsEach);
      expect(new Set(deck.map((scale) => scale.id)).size).toBe(20 * turnsEach);
    }
  });

  it('lets the hinter change the scale until the hint is out', () => {
    const table = new Table(4);
    const { hinter } = table;
    expect(table.send(hinter, { type: 'aloud' }).error).toBeDefined();
    table.send(hinter, { type: 'pick', scale: 0 });
    table.send(hinter, { type: 'pick', scale: 1 });
    const step = table.send(hinter, { type: 'hint', text: '  魔 法 ' });
    expect(table.state.phase).toBe('guess');
    expect(table.public).toMatchObject({ picked: 1, hint: { text: '魔法' } });
    expect(step.usedContent).toEqual([table.state.deck[1].id]);
    // The same tap again, or the one that is sent when the clock runs out.
    const hinted = table.state;
    for (const again of [{ type: 'pick', scale: 0 }, { type: 'hint', text: '魔法' }, { type: 'aloud' }]) {
      expect(table.send(hinter, again)).toEqual({ state: hinted });
    }
  });

  it('is skipped without points when no hint comes in time', () => {
    const table = new Table(3);
    table.timeout();
    expect(table.send(table.hinter, { type: 'aloud' }).error).toBeDefined();
    expect(table.state).toMatchObject({ phase: 'result', history: [{ skipped: true, needles: [] }] });
    table.timeout();
    expect(table.state).toMatchObject({ phase: 'hint', round: 2, picked: null });
    expect(table.public.hint).toBeUndefined();
  });

  it('opens as soon as everybody is locked, and not before', () => {
    const table = new Table(3).hinted();
    const [a, b] = table.guessers;
    table.send(a, { type: 'lock', value: 40 });
    table.send(a, { type: 'unlock' });
    table.send(b, { type: 'lock', value: 40 });
    expect(table.state.phase).toBe('guess');
    table.send(a, { type: 'lock', value: 60 });
    expect(table.state.phase).toBe('reveal');
    expect(table.state.phaseDeadline).toBe(Date.now() + dialRevealTimeline(2).totalMs);
  });

  it('moves on when everybody who is there has seen the result', () => {
    const table = new Table(3).hinted().guessed(40, 60).shown();
    table.seats[2] = { ...table.seats[2], connected: false };
    table.send('p1', { type: 'ready' });
    table.send('p1', { type: 'ready' });
    expect(table.state).toMatchObject({ phase: 'result', readyIds: ['p1'] });
    table.send('p2', { type: 'ready' });
    expect(table.state).toMatchObject({ phase: 'hint', round: 2 });
  });

  it('moves on when the last one still reading drops out or leaves', () => {
    for (const gone of [{ connected: false }, { botTakeover: true }]) {
      const table = new Table(3).hinted().guessed(40, 60).shown();
      Object.assign(table.seats[2], gone);
      expect(table.wait(1_000)).toBeNull();
      table.seats[2] = { ...table.seats[2], connected: true, botTakeover: false };
      table.send('p1', { type: 'ready' });
      table.send('p2', { type: 'ready' });
      expect(table.wait(1_000)).toBeNull();
      Object.assign(table.seats[2], gone);
      table.wait(1_000);
      expect(table.state).toMatchObject({ phase: 'hint', round: 2 });
    }
  });

  it('ignores taps that come twice or too late', () => {
    const table = new Table(3).hinted();
    const [a] = table.guessers;
    table.send(a, { type: 'lock', value: 40 });
    const locked = table.state;
    expect(table.send(a, { type: 'lock', value: 90 }).error).toBeUndefined();
    expect(table.send(a, { type: 'needle', value: 90 }).error).toBeUndefined();
    expect(table.state).toBe(locked);

    table.guessed(null, 60);
    const open = table.state;
    table.send(a, { type: 'needle', value: 50 });
    table.send(a, { type: 'unlock' });
    expect(table.state).toBe(open);

    table.shown().timeout();
    const next = table.state;
    expect(next.round).toBe(2);
    table.send('p1', { type: 'ready', round: 1 });
    table.send('p1', { type: 'pick', scale: 0, round: 1 });
    expect(table.state).toBe(next);
  });

  it('prefers scales the room has not seen, then the ones it saw longest ago', () => {
    const [oldest, older, ...recent] = DIAL_SCALES.map((scale) => scale.id);
    const fresh = recent.splice(0, 5);
    const { deck } = new Table(3, { turnsEach: 1 }, [oldest, older, ...recent]).state;
    expect(new Set(deck.slice(0, 5).map((s) => s.id))).toEqual(new Set(fresh));
    expect(deck[5].id).toBe(oldest);
  });
});

describe('hints', () => {
  const scale = {
    left: { zh: '适合在地铁上做', en: 'Fine on the subway' },
    right: { zh: '别在地铁上做', en: 'Awful on the subway' },
  };
  const isAllowed = (text: string) => dialHintProblem(text, scale) === null;

  it('may not be empty, a number, too long, or taken from the scale', () => {
    for (const text of ['', '   ', '！！', '80', '八十', '七成', '三分之二', '80%', 'eighty five', '８０分', '大概七十', '七八十吧', '快九成了', '五十上下', 'about eighty', 'more than half', '地铁', '坐地铁上班', '适合', 'subways', 'The SUBWAY', 'awfully']) {
      expect(isAllowed(text), text).toBe(false);
    }
    expect(isAllowed('啊'.repeat(17))).toBe(false);
    expect(isAllowed('b'.repeat(41))).toBe(false);
  });

  it('may be anything else', () => {
    for (const text of ['吃榴莲', '在家上班', '做的梦', '两三个朋友', '第一次坐飞机', 'the one', 'no one at home', '一见钟情', '三国演义', '在被窝里', 'a nap', 'one night stand', 'sing the national anthem', '啊'.repeat(16)]) {
      expect(isAllowed(text), text).toBe(true);
    }
  });

  it('is cleaned up before everybody reads it', () => {
    expect(dialCleanHint('  吃 榴 莲 ')).toBe('吃榴莲');
    expect(dialCleanHint(' a   long\nday ')).toBe('a long day');
  });
});

describe('secrets', () => {
  it('keeps the mark and the needles from everybody but the hinter', () => {
    const table = new Table(4);
    const { hinter } = table;
    const [a, b] = table.guessers;
    const mark = (id: string) => dialGame.projectPrivate(table.state, id).mark;
    expect([hinter, a, b].map(mark)).toEqual([table.state.mark, undefined, undefined]);
    expect(table.public).not.toHaveProperty('mark');

    const { mark: hidden } = table.state;
    table.hinted(hidden);
    table.send(a, { type: 'needle', value: 77 });
    expect([hinter, a, b].map(mark)).toEqual([hidden, undefined, undefined]);
    expect(dialGame.projectPrivate(table.state, a).needle).toBe(77);
    expect(dialGame.projectPrivate(table.state, b)).toEqual({ playerId: b, needle: undefined });
    expect(dialGame.projectPrivate(table.state, hinter).watched).toEqual([{ playerId: a, value: 77 }]);
    expect(table.public).toMatchObject({ liveNeedles: [], history: [] });
    expect(JSON.stringify(table.public)).toBe(JSON.stringify(dialGame.projectPublic({ ...table.state, mark: 5, needles: {} })));
  });

  it('does not let AI players see the mark', () => {
    const table = new Table(3);
    table.send(table.hinter, { type: 'pick', scale: 0 });
    table.state = { ...table.state, phase: 'guess', hint: { text: '下雨天' } };
    const guessWith = (mark: number) => {
      const restore = seedRandom(3);
      const action = dialGame.computeBotAction({ ...table.state, mark }, table.guessers[0], table.seats);
      restore();
      return action;
    };
    expect(guessWith(5)).toEqual(guessWith(95));
  });
});

describe('hostile input', () => {
  const NONSENSE = [undefined, null, NaN, Infinity, -1, 101, 1.5, '1', {}, [], true, '__proto__'];

  it('refuses it without touching the state', () => {
    const table = new Table(4);
    const refuse = (playerId: string, action: Record<string, unknown>) => {
      const before = table.state;
      expect(table.send(playerId, action).error, JSON.stringify(action)).toBeDefined();
      expect(table.state).toBe(before);
    };
    const { hinter } = table;
    const [a] = table.guessers;

    for (const scale of [...NONSENSE.filter((v) => v !== true), 2]) refuse(hinter, { type: 'pick', scale });
    refuse(a, { type: 'pick', scale: 0 });
    table.send(hinter, { type: 'pick', scale: 0 });
    for (const text of [...NONSENSE.filter((v) => v !== '__proto__'), 'x'.repeat(100_000)]) refuse(hinter, { type: 'hint', text });
    refuse(a, { type: 'hint', text: '魔法' });
    refuse(a, { type: 'aloud' });
    for (const round of [...NONSENSE, 2]) refuse(hinter, { type: 'aloud', round });

    table.send(hinter, { type: 'aloud' });
    for (const type of ['needle', 'lock']) {
      for (const value of NONSENSE) refuse(a, { type, value });
      refuse(hinter, { type, value: 50 });
      refuse('stranger', { type, value: 50 });
      refuse('__proto__', { type, value: 50 });
    }
    refuse(hinter, { type: 'unlock' });
    refuse('stranger', { type: 'ready' });
    refuse(a, { type: 'constructor' });
    refuse(a, {});
  });
});

describe('options', () => {
  it('sets the clock from the chosen time, with more of it in the first round', () => {
    for (const guessSeconds of [30, 45, 60, 90]) {
      const table = new Table(3, { guessSeconds }).hinted();
      expect(table.state.phaseDeadline! - Date.now()).toBe(guessSeconds * 1_500);
      table.guessed(50, 50).shown().timeout();
      table.hinted();
      expect(table.state.phaseDeadline! - Date.now()).toBe(guessSeconds * 1_000);
    }
  });
});

describe('people who drop out', () => {
  it('waits a moment for a hinter who is gone, and gives the time back on return', () => {
    const table = new Table(3);
    const full = table.state.phaseDeadline!;
    const seat = table.seats.find((s) => s.id === table.hinter)!;
    seat.connected = false;
    table.wait(1_000);
    expect(table.state.phaseDeadline).toBe(Date.now() + 15_000);
    seat.connected = true;
    table.wait(1_000);
    expect(table.state).toMatchObject({ phase: 'hint', phaseDeadline: full });
    seat.connected = false;
    table.wait(1_000);
    table.timeout();
    expect(table.state).toMatchObject({ phase: 'result', history: [{ skipped: true }] });
  });

  it('does not hurry while somebody at the table is still thinking', () => {
    const table = new Table(4).hinted();
    const full = table.state.phaseDeadline;
    const [a, b, c] = table.guessers;
    table.seats.find((s) => s.id === a)!.connected = false;
    table.send(b, { type: 'lock', value: 50 });
    table.wait(1_000);
    expect(table.state.phaseDeadline).toBe(full);
    table.send(c, { type: 'lock', value: 50 });
    table.wait(1_000);
    expect(table.state.phaseDeadline).toBe(Date.now() + 8_000);
    // A pause moves both deadlines.
    const paused = dialGame.shiftDeadlines!(table.state, 5_000);
    expect(paused).toMatchObject({ phaseDeadline: table.state.phaseDeadline! + 5_000, fullDeadline: full! + 5_000 });
  });

  it('lets the host move any phase along, up to the end', () => {
    const table = new Table(3, { turnsEach: 1 });
    let steps = 0;
    while (table.state.phase !== 'game_over') {
      table.state = dialGame.forceSkipCurrent(table.state, table.seats).state;
      expect((steps += 1)).toBeLessThan(20);
    }
    expect(dialGame.forceSkipCurrent(table.state, table.seats).state).toBe(table.state);
  });
});

describe('whole matches with AI players', () => {
  const { minPlayers, maxPlayers } = getGameCatalogEntry('dial');
  const counts = Array.from({ length: maxPlayers - minPlayers + 1 }, (_, i) => minPlayers + i);

  function play(players: number, seed: number, options: Partial<DialOptions>, absent: string[] = []) {
    return simulate(dialGame, {
      players,
      seed,
      options,
      absent,
      onStep(state, step) {
        const shown = dialGame.projectPublic(state);
        expect(state.mark).toBeGreaterThanOrEqual(DIAL_EDGE);
        expect(state.mark).toBeLessThanOrEqual(100 - DIAL_EDGE);
        expect(state.lockedIds.every((id) => state.needles[id] !== undefined && id !== shown.hinterId)).toBe(true);
        expect(shown).not.toHaveProperty('mark');
        const isRevealed = state.phase === 'reveal' || state.phase === 'result' || state.phase === 'game_over';
        expect(shown.history).toHaveLength(isRevealed ? state.round : state.round - 1);
        if (options.mode !== 'together') expect(shown.liveNeedles).toEqual([]);
        // The same table with other secrets looks the same to everybody who must not know them.
        if (!isRevealed) {
          const other = { ...state, mark: 100 - state.mark, needles: options.mode === 'together' ? state.needles : {} };
          expect(JSON.stringify(dialGame.projectPublic(other))).toBe(JSON.stringify(shown));
          const guesser = state.seatOrder.find((id) => id !== shown.hinterId)!;
          const own = (at: DialState) => dialGame.projectPrivate({ ...at, needles: { [guesser]: 1 } }, guesser);
          expect(own(other)).toEqual(own(state));
          expect(dialGame.botPaceMs!(other)).toEqual(dialGame.botPaceMs!(state));
        }

        // Every point on the board comes from a round that has been shown.
        const counted = state.phase === 'reveal' ? state.history.slice(0, -1) : state.history;
        const earned = counted.reduce(
          (sum, round) =>
            sum +
            (round.tableNeedle
              ? round.tableNeedle.points
              : round.hinterPoints + round.needles.reduce((all, n) => all + n.points + Number(n.closest), 0)),
          0,
        );
        expect(state.teamScore + Object.values(state.scores).reduce((a, b) => a + b, 0)).toBe(earned);
        if (step.scoreDeltas) expect(state.phase).toBe('game_over');
      },
    });
  }

  it.each(counts)('plays to the end with %i players', (players) => {
    for (const seed of [1, 2, 3]) {
      const { state, scores } = play(players, seed, {});
      expect(state.history).toHaveLength(state.hinters.length);
      expect(state.history.every((round) => !round.skipped && round.needles.length === players - 1)).toBe(true);
      expect(scores).toEqual(Object.fromEntries(state.rankings!.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])));

      const shared = play(players, seed, { mode: 'together' });
      expect(new Set(Object.values(shared.scores)).size).toBe(1);
      expect(Object.keys(shared.scores)).toHaveLength(players);
    }
  });

  it('goes on without people who put the phone down', () => {
    for (const mode of ['solo', 'together'] as const) {
      const { state } = play(4, 5, { mode }, ['p2', 'p3']);
      expect(state.history.filter((round) => round.skipped)).toHaveLength(4);
      expect(play(3, 6, { mode }, ['p1', 'p2', 'p3']).state.teamScore).toBe(0);
    }
  });
});

describe('content', () => {
  it('has enough scales, all different', () => {
    expect(DIAL_SCALES.length).toBeGreaterThanOrEqual(170);
    expect(new Set(DIAL_SCALES.map((s) => s.id)).size).toBe(DIAL_SCALES.length);
    for (const lang of ['zh', 'en'] as const) {
      expect(new Set(DIAL_SCALES.map((s) => `${s.left[lang]}|${s.right[lang]}`)).size).toBe(DIAL_SCALES.length);
    }
  });

  it('gives AI players hints that keep the rules, from one end to the other', () => {
    for (const scale of DIAL_SCALES) {
      const positions = scale.examples.map(([position]) => position);
      expect(positions, scale.id).toEqual([...positions].sort((a, b) => a - b));
      expect(positions[0], scale.id).toBeLessThanOrEqual(12);
      expect(positions.at(-1), scale.id).toBeGreaterThanOrEqual(88);
      for (const [, zh, en] of scale.examples) {
        expect(dialHintProblem(zh, scale), `${scale.id}: ${zh}`).toBeNull();
        expect(dialHintProblem(en, scale), `${scale.id}: ${en}`).toBeNull();
      }
    }
  });

  it('lets AI players place what they know, and stay near the middle otherwise', () => {
    for (const scale of DIAL_SCALES) {
      for (const [position, zh, en] of scale.examples) {
        expect(placeHint(scale.id, zh)?.position, `${scale.id}: ${zh}`).toBe(position);
        expect(placeHint(scale.id, en)?.position, `${scale.id}: ${en}`).toBe(position);
      }
    }
    expect(placeHint(DIAL_SCALES[0].id, 'qwertz')).toBeNull();
    const blind = Array.from({ length: 200 }, () => guessNeedle(DIAL_SCALES[0].id, undefined));
    expect(Math.abs(blind.reduce((a, b) => a + b, 0) / blind.length - 50)).toBeLessThan(6);
  });
});
