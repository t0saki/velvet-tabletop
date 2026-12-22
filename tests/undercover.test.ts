import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SMALL_TALK, TRAITS } from '../src/server/data/undercoverTraits.js';
import { UNDERCOVER_WORD_PAIRS } from '../src/server/data/undercoverWords.js';
import { undercoverGame as game, type UndercoverState } from '../src/server/games/undercover.js';
import type { GameStepResult } from '../src/server/games/engine.js';
import { seedRandom } from '../src/server/lib/random.js';
import { UNDERCOVER_CATEGORIES, UNDERCOVER_OPTIONS } from '../src/shared/options/undercover.js';
import type { PlayerSeat } from '../src/shared/types.js';
import {
  MAX_CLUE_WIDTH,
  clueWidth,
  type UndercoverOptions,
  type UndercoverRole,
} from '../src/shared/types/undercover.js';
import { makeSeats, simulate } from './helpers/simulate.js';

type State = UndercoverState;
type Step = GameStepResult<State>;

let restore: () => void;
beforeEach(() => {
  restore = seedRandom(7);
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
  restore();
});

const people = (n: number): PlayerSeat[] => makeSeats(n).map((s) => ({ ...s, isBot: false }));
const pair = (zh: string) => UNDERCOVER_WORD_PAIRS.find((p) => p.words[0].zh === zh)!;

/** A table with known roles; p1 is the first seat. Civilians hold 饺子, undercovers 馄饨. */
function deal(roles: UndercoverRole[], options: Partial<UndercoverOptions> = {}): State {
  const seats = people(roles.length);
  const { state } = game.createInitialState(seats, { ...game.defaultOptions, ...options });
  const [civilianWord, undercoverWord] = pair('饺子').words;
  return {
    ...state,
    categoryId: 'food',
    civilianWord,
    undercoverWord,
    roles: Object.fromEntries(seats.map((s, i) => [s.id, roles[i]])),
  };
}

const C = 'civilian';
const U = 'undercover';
const B = 'blank';

function act(state: State, id: string, action: Record<string, unknown>, seats = people(state.seatOrder.length)): Step {
  return game.applyAction(state, id, action as never, seats);
}

/** Let the clock run out on the current step. */
function timeout(state: State) {
  vi.setSystemTime(state.phaseDeadline!);
  return game.onTick!(state, Date.now(), people(state.seatOrder.length))!;
}

function until(state: State, phase: State['phase']): State {
  for (let i = 0; state.phase !== phase; i++) {
    if (i > 60) throw new Error(`never reached ${phase}, stuck in ${state.phase}`);
    state = timeout(state).state;
  }
  return state;
}

function vote(state: State, votes: Record<string, string | null>): State {
  let now = until(state, 'vote_round');
  for (const [id, targetId] of Object.entries(votes)) {
    const step = act(now, id, { type: 'cast_vote', ballot: now.ballots.length, targetId });
    expect(step.error).toBeUndefined();
    now = step.state;
  }
  return timeout(now).state;
}

const everyoneVotes = (state: State, target: string, instead: string) =>
  vote(state, Object.fromEntries(state.aliveIds.map((id) => [id, id === target ? instead : target])));

describe('words', () => {
  it('has enough pairs, each word once, in every category a host can pick', () => {
    expect(UNDERCOVER_WORD_PAIRS.length).toBeGreaterThanOrEqual(160);
    const words = UNDERCOVER_WORD_PAIRS.flatMap((p) => p.words);
    for (const lang of ['zh', 'en'] as const) {
      const all = words.map((w) => w[lang].toLowerCase());
      expect(all.filter((w, i) => all.indexOf(w) !== i)).toEqual([]);
    }
    expect(new Set(UNDERCOVER_WORD_PAIRS.map((p) => p.categoryId))).toEqual(
      new Set(Object.keys(UNDERCOVER_CATEGORIES)),
    );
    expect(new Set(UNDERCOVER_WORD_PAIRS.map((p) => p.id)).size).toBe(UNDERCOVER_WORD_PAIRS.length);
  });

  it('spells names right and never pairs a brand with another brand in the other language', () => {
    const en = new Map(UNDERCOVER_WORD_PAIRS.flatMap((p) => p.words).map((w) => [w.zh, w.en]));
    expect(en.get('QQ')).toBe('QQ');
    expect(en.get('小红书')).toBe('RedNote');
    expect(en.has('真心话大冒险') && en.has('哆啦A梦')).toBe(true);
    expect(en.has('真话大冒险') || en.has('多啦A梦')).toBe(false);
  });

  it('gives the AI lines for every word that fit the clue table and never contain the word', () => {
    for (const { categoryId, words } of UNDERCOVER_WORD_PAIRS) {
      const [a, b] = words;
      expect(a.traits.some((t) => b.traits.includes(t)), a.zh).toBe(true);
      expect(a.traits.every((t) => b.traits.includes(t)), a.zh).toBe(false);
      for (const word of words) {
        for (const trait of word.traits) {
          const [zh, en] = TRAITS[categoryId][trait] ?? [];
          expect(zh, `${word.zh}: ${trait}`).toBeTruthy();
          expect(zh.includes(word.zh) || en.toLowerCase().includes(word.en.toLowerCase()), zh).toBe(false);
          expect(Math.max(clueWidth(zh), clueWidth(en)), zh).toBeLessThanOrEqual(MAX_CLUE_WIDTH);
        }
      }
    }
  });

  it('does not repeat a pair during an evening, and starts over with the oldest ones', () => {
    const used: string[] = [];
    const size = UNDERCOVER_WORD_PAIRS.filter((p) => p.categoryId === 'pop').length;
    const draw = () => {
      const step = game.createInitialState(
        people(4),
        { ...game.defaultOptions, category: 'pop' },
        { language: 'zh', usedContent: used },
      );
      expect(step.usedContent).toHaveLength(1);
      used.push(...step.usedContent!);
      return step.usedContent![0];
    };
    for (let i = 0; i < size; i++) draw();
    expect(new Set(used).size).toBe(size);
    expect(used.slice(0, Math.ceil(size / 2))).toContain(draw());
  });
});

describe('the table', () => {
  const composition = (n: number, options: Partial<UndercoverOptions> = {}) => {
    const { state } = game.createInitialState(people(n), { ...game.defaultOptions, ...options });
    const { undercover, blank } = game.projectPublic(state).hidden;
    return [undercover, blank];
  };

  it('has sensible numbers for every size and keeps the hidden players below half', () => {
    expect([3, 4, 5, 6, 7, 8, 9, 10].map((n) => composition(n))).toEqual([
      [1, 0], [1, 0], [1, 0], [1, 1], [1, 1], [2, 1], [2, 1], [2, 1],
    ]);
    expect(composition(3, { undercovers: 3, blank: 'on' })).toEqual([1, 0]);
    expect(composition(5, { undercovers: 1, blank: 'on' })).toEqual([1, 1]);
    expect(composition(10, { undercovers: 3, blank: 'on' })).toEqual([3, 1]);
    expect(composition(10, { undercovers: 1, blank: 'off' })).toEqual([1, 0]);
  });

  it('lasts longer the more people are hiding', () => {
    const rounds = (n: number, options: Partial<UndercoverOptions> = {}) =>
      game.projectPublic(game.createInitialState(people(n), { ...game.defaultOptions, ...options }).state).lastRound;
    expect([3, 4, 5, 6, 7, 8, 9, 10].map((n) => rounds(n))).toEqual([2, 2, 2, 4, 4, 5, 5, 5]);
    expect(rounds(8, { undercovers: 1, blank: 'off' })).toBe(2);
    expect(rounds(10, { undercovers: 3, blank: 'on' })).toBe(5);
  });

  it('survives options from an older version of the game', () => {
    const { state } = game.createInitialState(people(4), {
      ...game.defaultOptions, category: 'gone', includeBlank: true,
    } as never);
    expect(state.civilianWord.zh).toBeTruthy();
  });
});

describe('looking at the word', () => {
  it('starts when everybody is ready, or after a while without the ones who are not', () => {
    let state = deal([C, C, U]);
    for (const id of ['p1', 'p2', 'p1']) state = act(state, id, { type: 'ready' }).state;
    expect(state.phase).toBe('word_peek');
    expect(game.projectPublic(state).readyIds).toEqual(['p1', 'p2']);
    expect(act(state, 'p3', { type: 'ready' }).state.phase).toBe('clue_round');

    expect(state.phaseDeadline! - Date.now()).toBeLessThanOrEqual(60_000);
    expect(timeout(state).state.phase).toBe('clue_round');
  });

  it('tells a Blank that it is one, and nobody that they are the undercover', () => {
    const state = deal([C, C, C, C, U, B]);
    const priv = (id: string) => game.projectPrivate(state, id);
    expect(priv('p6').word).toBeNull();
    expect(priv('p1').word).toEqual({ zh: '饺子', en: 'Dumplings' });
    expect(Object.keys(priv('p5')).sort()).toEqual(Object.keys(priv('p1')).sort());
    expect(JSON.stringify(priv('p5'))).not.toMatch(/undercover|civilian|role/);
  });

  it('never lets the Blank open the first round', () => {
    for (let i = 0; i < 200; i++) {
      const state = timeout(deal([B, C, C, C, C, U])).state;
      expect(state.currentSpeakerId).not.toBe('p1');
    }
  });
});

describe('clues', () => {
  const inTurn = (roles: UndercoverRole[] = [C, C, C, U]) => until(deal(roles), 'clue_round');
  const speak = (state: State, extra: Record<string, unknown> = {}) =>
    act(state, state.currentSpeakerId!, { type: 'submit_clue', turn: state.clues.length, clue: '有馅', ...extra });

  it('records what was typed, said out loud or timed out', () => {
    let state = speak(inTurn(), { clue: '  要\n趁热\u202e ' }).state;
    state = act(state, state.currentSpeakerId!, { type: 'spoken_clue', turn: 1 }).state;
    state = timeout(state).state;
    expect(state.clues.map(({ kind, text }) => [kind, text])).toEqual([
      ['text', '要 趁热'], ['spoken', ''], ['timeout', ''],
    ]);
  });

  it('refuses a clue that contains the speaker’s own word and says so without naming it', () => {
    const base = inTurn([C, C, C, C]);
    const word = (zh: string, en: string) => ({ ...base, civilianWord: { ...base.civilianWord, zh, en } });
    const refused = (state: State, clue: string) => Boolean(speak(state, { clue }).error);

    const lego = word('乐高积木', 'LEGO');
    for (const clue of ['乐高积木', '就是乐高 积木！', 'my lego!', 'ＬＥＧＯ']) expect(refused(lego, clue), clue).toBe(true);
    const { error, state } = speak(lego, { clue: '乐高积木' });
    expect(state).toBe(lego);
    expect(JSON.stringify(error)).not.toMatch(/乐高|LEGO/);

    const lion = word('狮子', 'Lion');
    expect(refused(lion, 'like a million others')).toBe(false);
    expect(refused(lion, 'two lions')).toBe(true);
    expect(refused(word('Wi-Fi', 'Wi-Fi'), 'home wifi')).toBe(true);
    expect(refused(word('QQ', 'QQ'), '我爱QQ音乐')).toBe(true);
  });

  it('refuses the everyday name of the word as well', () => {
    const base = inTurn([C, C, C, C]);
    const holding = (zh: string) => {
      const civilianWord = UNDERCOVER_WORD_PAIRS.flatMap((p) => p.words).find((w) => w.zh === zh)!;
      return { ...base, civilianWord };
    };
    for (const [word, clue] of [['汉堡包', '快餐店的汉堡'], ['拿铁咖啡', '一杯 latte'], ['任天堂Switch', 'my switch'], ['大熊猫', '熊猫']]) {
      expect(speak(holding(word), { clue }).error, clue).toBeDefined();
    }
  });

  it('does not react to the other side’s word, which would give it away', () => {
    const state = inTurn([C, C, C, C]);
    expect(speak(state, { clue: '像馄饨' }).error).toBeUndefined();
    const blank = { ...state, roles: { ...state.roles, [state.currentSpeakerId!]: B as UndercoverRole } };
    expect(speak(blank, { clue: '饺子' }).error).toBeUndefined();
  });

  it('refuses empty and endless clues but keeps the turn', () => {
    const state = inTurn();
    for (const clue of ['', '   ', '长'.repeat(21), 'x'.repeat(41), undefined, null, 5, {}]) {
      const step = speak(state, { clue });
      expect(step.error?.zh && step.error.en).toBeTruthy();
      expect(step.state).toBe(state);
    }
    expect(speak(state, { clue: '长'.repeat(20) }).error).toBeUndefined();
  });

  it('ignores a second tap that arrives after the turn has moved on', () => {
    const state = inTurn();
    const speaker = state.currentSpeakerId!;
    const next = speak(state).state;
    const late = act(next, speaker, { type: 'spoken_clue', turn: 0 });
    expect(late).toEqual({ state: next });
    expect(act(next, speaker, { type: 'spoken_clue', turn: 1 }).error).toBeDefined();
  });
});

describe('discussion', () => {
  const talking = (n = 5) => until(deal([U, ...Array<UndercoverRole>(n - 1).fill(C)]), 'discussion');

  it('follows the clues, for as long as the host chose', () => {
    const state = until(deal([C, C, U], { discussSeconds: 120 }), 'discussion');
    expect(state.phaseDeadline! - Date.now()).toBe(120_000);
    expect(timeout(state).state.phase).toBe('vote_round');
  });

  it('ends early when the host says so, but not for a guest', () => {
    expect(act(talking(), 'p1', { type: 'start_vote' }).state.phase).toBe('vote_round');
    const guest = act(talking(), 'p2', { type: 'start_vote' });
    expect(guest.state.phase).toBe('discussion');
    expect(guest.error).toBeDefined();
  });

  it('ends early when most living people want to; AI players are not asked', () => {
    const ready = { type: 'ready_to_vote', ready: true };
    let state = act(talking(), 'p2', ready).state;
    state = act(state, 'p2', ready).state;
    state = act(state, 'p3', ready).state;
    expect(state.phase).toBe('discussion');
    const back = act(state, 'p3', { type: 'ready_to_vote', ready: false }).state;
    expect(act(back, 'p4', ready).state.phase).toBe('discussion');
    expect(act(state, 'p4', ready).state.phase).toBe('vote_round');

    const mixed = people(5).map((s, i) => ({ ...s, isBot: i > 1 }));
    expect(game.computeBotAction(talking(), 'p3', mixed)).toBeNull();
    const one = act(talking(), 'p1', ready, mixed).state;
    expect(act(one, 'p2', ready, mixed).state.phase).toBe('vote_round');
  });
});

describe('voting', () => {
  it('treats missing ballots as abstentions and never invents votes', () => {
    const nobody = vote(deal([C, C, C, U, C]), {});
    expect(nobody.ballots[0]).toMatchObject({ votes: {}, eliminatedId: null, tiedIds: [] });
    expect(nobody.ballots[0].abstainedIds).toHaveLength(5);
    const next = timeout(nobody).state;
    expect(next).toMatchObject({ phase: 'clue_round', round: 2 });
    expect(next.aliveIds).toHaveLength(5);

    const three = vote(deal([C, C, C, C, C, U, C, C]), { p2: 'p6', p3: 'p6', p4: 'p6', p5: null });
    expect(three.ballots[0].votes).toEqual({ p2: 'p6', p3: 'p6', p4: 'p6' });
    expect(three.ballots[0].abstainedIds).toEqual(['p1', 'p5', 'p6', 'p7', 'p8']);
    expect(three.ballots[0].eliminatedId).toBe('p6');
  });

  it('lets everybody change their vote until the last one is in, and shows only their own', () => {
    let state = until(deal([C, C, U]), 'vote_round');
    const cast = (id: string, targetId: string | null) => {
      state = act(state, id, { type: 'cast_vote', ballot: 0, targetId }).state;
    };
    cast('p1', 'p2');
    cast('p1', 'p3');
    expect(game.projectPrivate(state, 'p1').myVote).toBe('p3');
    expect(game.projectPrivate(state, 'p2').myVote).toBeNull();
    expect(JSON.stringify(game.projectPublic(state).ballots)).toBe('[]');
    expect(game.projectPublic(state).votedIds).toEqual(['p1']);
    cast('p2', null);
    cast('p3', 'p1');
    expect(state.phase).toBe('vote_round');
    expect(state.phaseDeadline! - Date.now()).toBeLessThanOrEqual(3_000);
    cast('p3', 'p2');
    const { ballots, phase } = timeout(state).state;
    expect(phase).toBe('vote_reveal');
    expect(ballots[0].votes).toEqual({ p1: 'p3', p3: 'p2' });
  });

  it('refuses impossible votes', () => {
    const state = until(deal([C, C, U]), 'vote_round');
    for (const targetId of ['p1', 'nobody', '__proto__', 'constructor', 3, {}, undefined]) {
      const step = act(state, 'p1', { type: 'cast_vote', ballot: 0, targetId });
      expect(step.error, String(targetId)).toBeDefined();
      expect(step.state).toBe(state);
    }
    expect(act(state, 'p1', { type: 'cast_vote', ballot: 1, targetId: 'p2' })).toEqual({ state });
  });

  it('shows the ballots of a tie, then lets the others decide between the tied players', () => {
    const tied = vote(deal([C, C, U, C, C]), { p1: 'p2', p3: 'p2', p2: 'p3', p4: 'p3' });
    expect(tied.ballots[0]).toMatchObject({ eliminatedId: null, tiedIds: ['p2', 'p3'] });
    let state = timeout(tied).state;
    expect(state).toMatchObject({ phase: 'clue_round', speakerIds: ['p2', 'p3'], round: 1 });
    state = until(state, 'vote_round');
    expect(state.clues.filter((c) => c.isPk).map((c) => c.playerId)).toEqual(['p2', 'p3']);
    const pub = game.projectPublic(state);
    expect([pub.voterIds, pub.candidateIds]).toEqual([['p1', 'p4', 'p5'], ['p2', 'p3']]);
    expect(act(state, 'p2', { type: 'cast_vote', ballot: 1, targetId: 'p3' }).error).toBeDefined();
    expect(act(state, 'p1', { type: 'cast_vote', ballot: 1, targetId: 'p4' }).error).toBeDefined();

    // Tied again: nobody leaves, and it is on record.
    const again = vote(state, { p1: 'p2', p4: 'p3' });
    expect(again.ballots[1]).toMatchObject({ isPk: true, eliminatedId: null, tiedIds: ['p2', 'p3'] });
    const next = timeout(again).state;
    expect(next).toMatchObject({ phase: 'clue_round', round: 2, pkIds: null });
    expect(next.aliveIds).toHaveLength(5);
  });

  it('lets everybody vote again when all of them are tied', () => {
    const tied = vote(deal([C, C, U]), { p1: 'p2', p2: 'p3', p3: 'p1' });
    const state = until(timeout(tied).state, 'vote_round');
    expect(game.projectPublic(state).voterIds).toEqual(['p1', 'p2', 'p3']);
    expect(everyoneVotes(state, 'p3', 'p1').ballots[1].eliminatedId).toBe('p3');
  });

  it('shows the role only after the ballots, also when the match is decided', () => {
    const reveal = everyoneVotes(deal([C, C, U]), 'p3', 'p1');
    expect(reveal.phase).toBe('vote_reveal');
    expect(JSON.stringify(game.projectPublic(reveal))).not.toMatch(/"role"/);
    expect(game.projectPublic(reveal).aliveIds).toContain('p3');
    const out = timeout(reveal).state;
    expect(out.phase).toBe('elimination_reveal');
    expect(game.projectPublic(out).eliminated).toEqual([{ playerId: 'p3', role: U, round: 1 }]);
    expect(timeout(out).state.phase).toBe('game_over');
  });
});

describe('who wins', () => {
  const settle = (state: State) => {
    let now = state;
    while (!['clue_round', 'blank_guess', 'game_over'].includes(now.phase)) now = timeout(now).state;
    return now;
  };

  it('three players: the first person voted out decides', () => {
    const start = deal([C, C, U]);
    expect(settle(everyoneVotes(start, 'p3', 'p1')).result).toMatchObject({
      winner: 'civilians', reason: 'all_found', points: { p1: 2, p2: 2 },
    });
    expect(settle(everyoneVotes(start, 'p1', 'p2')).result).toMatchObject({
      winner: 'undercover', reason: 'outnumbered', points: { p3: 3 },
    });
  });

  it('an undercover who hides until the last round is over wins', () => {
    let state = deal([C, C, U]);
    for (let round = 1; round <= state.lastRound; round++) {
      expect(state.phase).not.toBe('game_over');
      state = settle(vote(state, {}));
    }
    expect(state.result).toMatchObject({ winner: 'undercover', reason: 'last_round' });
  });

  it('pays the winners once, in small points', () => {
    const over = everyoneVotes(deal([C, C, U]), 'p3', 'p1');
    const end = timeout(timeout(over).state);
    expect(end.scoreDeltas).toEqual({ p1: 2, p2: 2 });
    expect(end.voiceClip).toBe('civilians_win');
    expect(game.onTick!(end.state, Date.now() + 1e9, people(3))).toBeNull();
    expect(game.forceSkipCurrent(end.state, people(3)).scoreDeltas).toBeUndefined();
  });

  describe('the Blank', () => {
    const table = () => deal([C, C, C, C, U, B]);
    const guessing = () => settle(everyoneVotes(table(), 'p6', 'p1'));
    const guess = (text: unknown, state = guessing()) => act(state, 'p6', { type: 'guess_word', guess: text });

    it('gets a timed guess when voted out, and wins alone when it is right', () => {
      const state = guessing();
      expect(state.phase).toBe('blank_guess');
      expect(game.projectPublic(state).guess).toEqual({ playerId: 'p6', result: 'pending' });
      const right = guess(' 饺子！').state;
      expect(right.phase).toBe('guess_reveal');
      const end = timeout(right);
      expect(end.state.result).toMatchObject({ winner: 'blank', reason: 'guessed', winnerIds: ['p6'] });
      expect(end.scoreDeltas).toEqual({ p6: 3 });
      expect(end.voiceClip).toBe('blank_wins');
    });

    it('is understood in either language, with a typo or a shorter name', () => {
      const right = (text: string) => guess(text).state.guess?.result;
      for (const text of ['dumplings', 'Dumpling', 'the dumplings', 'dumplngs', '水饺']) expect(right(text), text).toBe('right');
      for (const text of ['馄饨', 'wontons', '饺', '包子', 'x']) expect(right(text), text).toBe('wrong');

      const [civilianWord, undercoverWord] = pair('可口可乐').words;
      const cola = { ...guessing(), civilianWord, undercoverWord };
      expect(guess('可口', cola).state.guess?.result).toBe('right');
      expect(guess('可乐', cola).state.guess?.result).toBe('wrong');
    });

    it('is not right with a part of the word that means something else', () => {
      const word = (zh: string) => UNDERCOVER_WORD_PAIRS.flatMap((p) => p.words).find((w) => w.zh === zh)!;
      for (const [zh, text] of [['菠萝蜜', '菠萝'], ['多肉植物', '植物'], ['摩卡咖啡', '咖啡'], ['自拍杆', '自拍'], ['猫和老鼠', '老鼠'], ['芝士蛋糕', '蛋糕']]) {
        const state = { ...guessing(), civilianWord: word(zh) };
        expect(guess(text, state).state.guess?.result, `${text} for ${zh}`).toBe('wrong');
      }
      for (const [zh, text] of [['孙悟空', '悟空'], ['泰坦尼克号', '泰坦尼克'], ['哈利·波特', '哈利波特'], ['冰淇淋', '冰激凌']]) {
        expect(guess(text, { ...guessing(), civilianWord: word(zh) }).state.guess?.result, text).toBe('right');
      }
    });

    it('can never win with a name of the other word', () => {
      const state = guessing();
      for (const { words } of UNDERCOVER_WORD_PAIRS) {
        for (const [civilianWord, undercoverWord] of [words, [...words].reverse()]) {
          for (const name of [undercoverWord.zh, undercoverWord.en, ...undercoverWord.also]) {
            const step = guess(name, { ...state, civilianWord, undercoverWord });
            expect(step.state.guess?.result, `${name} for ${civilianWord.zh}`).toBe('wrong');
          }
        }
      }
    });

    it('goes on without it after a wrong guess or none, and keeps the wrong word private', () => {
      const wrong = guess('馄饨').state;
      expect(JSON.stringify(game.projectPublic(wrong))).not.toContain('馄饨');
      expect(game.projectPrivate(wrong, 'p6').myGuess).toBe('馄饨');
      expect(game.projectPrivate(wrong, 'p5').myGuess).toBeNull();
      expect(timeout(wrong).state).toMatchObject({ phase: 'clue_round', round: 2 });
      expect(timeout(guessing()).state.guess?.result).toBe('timeout');
    });

    it('refuses nonsense and other people’s guesses', () => {
      const state = guessing();
      for (const text of ['', undefined, 5, {}, 'x'.repeat(50)]) expect(guess(text, state).error).toBeDefined();
      expect(act(state, 'p1', { type: 'guess_word', guess: '饺子' })).toEqual({ state });
    });

    it('also guesses when the last undercover is found while it is still hiding', () => {
      const state = settle(everyoneVotes(table(), 'p5', 'p1'));
      expect(state).toMatchObject({ phase: 'blank_guess', guess: { playerId: 'p6' } });
      const missed = settle(timeout(guess('包子', state).state).state);
      expect(missed.result).toMatchObject({ winner: 'civilians' });
      expect(missed.result?.points.p6).toBeUndefined();
    });

    it('gets something when it is still there as the undercovers win', () => {
      let state = table();
      for (const id of ['p1', 'p2', 'p3']) state = settle(everyoneVotes(state, id, 'p5'));
      expect(state.result).toMatchObject({ winner: 'undercover', points: { p5: 3, p6: 2 } });
    });
  });
});

describe('secrets', () => {
  /** The same moves, with the same tie and the same person voted out, in two different deals. */
  function play(roles: UndercoverRole[]) {
    vi.setSystemTime(1_700_000_000_000);
    const seen: unknown[] = [];
    let state: State = deal(roles);
    const look = (step: Step) => {
      state = step.state;
      const { voiceClip, sfx, error, scoreDeltas } = step;
      seen.push([game.projectPublic(state), game.projectPrivate(state, 'p1'), voiceClip, sfx, error, scoreDeltas]);
    };
    look({ state });
    for (const id of state.seatOrder) {
      const step = act(state, id, { type: 'ready' });
      // Who opens is drawn by lot among everybody but the Blank; fix it to compare the rest.
      const opened = { starterId: 'p1', speakerIds: state.seatOrder, currentSpeakerId: 'p1' };
      look(step.state.phase === 'clue_round' ? { ...step, state: { ...step.state, ...opened } } : step);
    }
    while (state.phase === 'clue_round') {
      look(act(state, state.currentSpeakerId!, { type: 'submit_clue', turn: state.clues.length, clue: '家里也有' }));
    }
    look(act(state, 'p1', { type: 'start_vote' }));
    const ballots = [['p2', 'p1'], ['p3', 'p1'], ['p1', 'p2'], ['p4', 'p2']];
    for (const [id, targetId] of ballots) look(act(state, id, { type: 'cast_vote', ballot: 0, targetId }));
    look(timeout(state));
    look(timeout(state));
    while (state.pkIds && state.phase !== 'vote_round') look(timeout(state));
    for (const id of ['p3', 'p4']) look(act(state, id, { type: 'cast_vote', ballot: 1, targetId: 'p2' }));
    look(timeout(state));
    look(timeout(state));
    look(timeout(state));
    return { seen, state };
  }

  it('gives the room and the other phones nothing that depends on who is who', () => {
    const plain = play([C, C, U, C, C, B, C]);
    expect(plain.state).toMatchObject({ phase: 'clue_round', round: 2 });
    for (const roles of [[C, C, C, U, C, B, C], [C, C, B, C, C, U, C], [C, C, C, C, B, C, U]] as UndercoverRole[][]) {
      expect(play(roles).seen).toEqual(plain.seen);
    }
  });

  it('gives an undercover and a civilian the same phone, apart from the word', () => {
    const withoutWord = (roles: UndercoverRole[]) => {
      const { seen } = play(roles);
      return JSON.stringify(seen).replaceAll('馄饨', '饺子').replaceAll('Wontons', 'Dumplings');
    };
    expect(withoutWord([U, C, C, C, C, B, C])).toBe(withoutWord([C, C, U, C, C, B, C]));
  });
});

describe('the clock', () => {
  it('moves the AI’s turn along with the deadline after a pause', () => {
    const state = until(deal([C, C, U]), 'clue_round');
    const moved = game.shiftDeadlines!(state, 60_000);
    expect(moved.phaseDeadline).toBe(state.phaseDeadline! + 60_000);
    expect(moved.turnStartedAt).toBe(state.turnStartedAt + 60_000);
    const over = { ...state, phaseDeadline: undefined };
    expect(game.shiftDeadlines!(over, 5).phaseDeadline).toBeUndefined();
  });

  it('gives people time to read before an AI speaks', () => {
    const state = until(deal([C, C, U]), 'clue_round');
    const next = () => game.computeBotAction(state, state.currentSpeakerId!, makeSeats(3));
    expect(next()).toBeNull();
    vi.setSystemTime(Date.now() + 4_000);
    expect(next()).toMatchObject({ type: 'submit_clue' });
  });
});

describe('AI players', () => {
  it('write in the room’s language', () => {
    for (const [language, pattern] of [['en', /^[\x20-\x7e’“”éèà…]+$/], ['zh', /\p{Script=Han}/u]] as const) {
      const seats = makeSeats(6);
      let { state } = game.createInitialState(seats, game.defaultOptions, { language, usedContent: [] });
      state = until(state, 'clue_round');
      while (state.phase === 'clue_round') {
        vi.setSystemTime(Date.now() + 5_000);
        const id = state.currentSpeakerId!;
        state = game.applyAction(state, id, game.computeBotAction(state, id, seats)!, seats).state;
      }
      for (const c of state.clues) expect(c.text).toMatch(pattern);
    }
  });

  it('do not give a Blank away by its choice of lines', () => {
    const lines: Record<UndercoverRole, Set<string>> = { civilian: new Set(), undercover: new Set(), blank: new Set() };
    for (let seed = 1; seed <= 60; seed++) {
      simulate(game, {
        players: 8, seed, options: { category: 'food' },
        onStep: (s) => {
          if (s.phase === 'discussion' && s.round === 1) for (const c of s.clues) lines[s.roles[c.playerId]].add(c.text);
        },
      });
    }
    const others = new Set([...lines.civilian, ...lines.undercover]);
    const own = [...lines.blank].filter((l) => !others.has(l));
    expect(lines.blank.size).toBeGreaterThan(20);
    expect(own.length / lines.blank.size).toBeLessThan(0.15);
    expect(SMALL_TALK.some(([zh]) => lines.civilian.has(zh))).toBe(true);
  });

  it('notice clues that do not fit their own word', () => {
    const base = until(deal([C, C, C, C, U]), 'vote_round');
    const said = (playerId: string, trait: string) => ({
      round: 1, isPk: false, playerId, kind: 'text' as const, text: TRAITS.food[trait][0],
    });
    const state = { ...base, clues: [said('p2', 'filled'), said('p3', 'dip'), said('p4', 'hot'), said('p5', 'soupy')] };
    const hits: Record<string, number> = {};
    for (let i = 0; i < 1_000; i++) {
      const a = game.computeBotAction(state, 'p1', makeSeats(5));
      if (a?.type === 'cast_vote') hits[a.targetId!] = (hits[a.targetId!] ?? 0) + 1;
    }
    expect(hits.p1).toBeUndefined();
    for (const id of ['p2', 'p3', 'p4']) expect(hits.p5).toBeGreaterThan(hits[id] * 1.2);
  });

  it.each([3, 4, 5, 6, 7, 8, 9, 10])('keep it fair with %i players: neither side always wins', (players) => {
    const games = 40;
    let civilians = 0;
    for (let seed = 1; seed <= games; seed++) {
      if (simulate(game, { players, seed: seed * 31 }).state.result?.winner === 'civilians') civilians += 1;
    }
    expect(civilians / games).toBeGreaterThan(0.3);
    expect(civilians / games).toBeLessThan(0.7);
  });
});

describe('whole matches', () => {
  function check(s: State) {
    const pub = game.projectPublic(s);
    const text = JSON.stringify(pub);
    expect(new Set([...s.aliveIds, ...s.eliminated.map((e) => e.playerId)]).size).toBe(s.seatOrder.length);
    expect(s.aliveIds.length + s.eliminated.length).toBe(s.seatOrder.length);
    expect(s.round).toBeLessThanOrEqual(s.lastRound);
    expect(pub.phaseDeadline === undefined).toBe(s.phase === 'game_over');
    if (s.phase === 'game_over') {
      expect(pub.result?.roles).toEqual(s.roles);
      return;
    }
    expect(pub.result).toBeNull();
    for (const word of [s.civilianWord, s.undercoverWord]) {
      const guessedRight = s.guess?.result === 'right';
      if (!guessedRight) expect(text).not.toContain(`"${word.zh}"`);
      expect(text).not.toContain('civilianWord');
    }
    if (s.phase === 'vote_round') expect(pub.ballots).toHaveLength(s.ballots.length);
    for (const id of s.seatOrder) {
      const priv = JSON.stringify(game.projectPrivate(s, id));
      expect(priv).not.toMatch(/undercover/);
    }
  }

  it.each([3, 4, 5, 6, 7, 8, 9, 10])('%i AI players finish with a legal result', (players) => {
    for (let seed = 1; seed <= 6; seed++) {
      const { state, scores, ms } = simulate(game, { players, seed, onStep: check });
      expect(scores).toEqual(state.result?.points);
      for (const p of Object.values(scores)) expect(p).toBeLessThanOrEqual(3);
      expect(ms).toBeLessThan(20 * 60_000);
    }
  });

  const values = (key: string) => {
    const spec = UNDERCOVER_OPTIONS.find((o) => o.key === key);
    return spec?.kind === 'choice' ? spec.choices.map((c) => c.value) : [];
  };

  it.each(values('undercovers'))('works with undercovers = %s and every other option', (undercovers) => {
    let seed = 0;
    for (const blank of values('blank')) {
      for (const players of [3, 5, 8, 10]) {
        const category = values('category')[(seed + Number(undercovers)) % 7];
        simulate(game, { players, seed: ++seed, options: { undercovers, blank, category }, onStep: check });
      }
    }
  });

  it('carries on by the clock when some or all have put their phones down', () => {
    const { state } = simulate(game, { players: 6, seed: 3, absent: ['p2', 'p5'], onStep: check });
    expect(state.clues.filter((c) => c.playerId === 'p2').every((c) => c.kind === 'timeout')).toBe(true);
    const all = simulate(game, { players: 3, seed: 3, absent: ['p1', 'p2', 'p3'], onStep: check });
    expect(all.state.result?.reason).toBe('last_round');
    expect(all.state.eliminated).toEqual([]);
  });

  it('shrugs off hostile input in every phase', () => {
    const junk = [undefined, null, NaN, -1, 1e99, '', '__proto__', 'constructor', {}, [], true];
    const types = [
      'ready', 'submit_clue', 'spoken_clue', 'ready_to_vote', 'start_vote', 'cast_vote', 'guess_word',
      '__proto__', 'constructor', 'next_round',
    ];
    const seats = makeSeats(8);
    const seen = new Set<string>();
    simulate(game, {
      players: 8, seed: 11,
      onStep: (s) => {
        if (seen.has(s.phase)) return;
        seen.add(s.phase);
        const before = JSON.stringify(s);
        for (const type of types) {
          for (const v of junk) {
            for (const id of ['p1', 'p4', 'stranger', '__proto__']) {
              const action = { type, turn: v, clue: v, ready: v, ballot: v, targetId: v, guess: v };
              const step = game.applyAction(s, id, action as never, seats);
              if (step.error) expect(step.state).toBe(s);
              check(step.state);
            }
          }
        }
        expect(JSON.stringify(s)).toBe(before);
      },
    });
    expect(seen.size).toBeGreaterThanOrEqual(7);
  });
});
