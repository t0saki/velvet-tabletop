import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CODEWORDS } from '../src/server/data/codewords.js';
import { CODEWORD_CONCEPTS } from '../src/server/data/codewordsConcepts.js';
import { fit, senseOf } from '../src/server/data/codewordsLinks.js';
import { CODEWORD_TAGS } from '../src/server/data/codewordsTags.js';
import { codewordsGame, type CodewordsState } from '../src/server/games/codewords.js';
import { seedRandom } from '../src/server/lib/random.js';
import { codewordsClueProblem, type CodewordsOwner, type CodewordsTeam } from '../src/shared/types/codewords.js';
import type { PlayerSeat } from '../src/shared/types.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const START = 1_700_000_000_000;
const game = codewordsGame;

/** `people` humans, then AI seats. */
function table(people: number, bots = 0): PlayerSeat[] {
  return makeSeats(people + bots).map((s, i) => ({ ...s, isBot: i >= people }));
}

const act = (state: CodewordsState, id: string, action: object, seats: PlayerSeat[]) =>
  game.applyAction(state, id, action as never, seats);

function must(state: CodewordsState, id: string, action: object, seats: PlayerSeat[]): CodewordsState {
  const step = act(state, id, action, seats);
  expect(step.error).toBeUndefined();
  return step.state;
}

/** Let the clock run to the next deadline. */
function pass(state: CodewordsState, seats: PlayerSeat[]) {
  vi.setSystemTime(state.phaseDeadline!);
  return game.onTick!(state, Date.now(), seats)!;
}

function setup(seats: PlayerSeat[]): CodewordsState {
  return game.createInitialState(seats, game.defaultOptions).state;
}

function dealt(seats: PlayerSeat[]): CodewordsState {
  return pass(setup(seats), seats).state;
}

const other = (team: CodewordsTeam): CodewordsTeam => (team === 'ruby' ? 'sapphire' : 'ruby');
const captain = (s: CodewordsState) => s.teams[s.turn].captainId;
const guessers = (s: CodewordsState) => s.teams[s.turn].memberIds.filter((id) => id !== captain(s));
const openCard = (s: CodewordsState, owner: CodewordsOwner) =>
  s.cards.findIndex((c) => c.owner === owner && !c.turned);

function clued(seats: PlayerSeat[], count = 2): CodewordsState {
  const s = dealt(seats);
  return must(s, captain(s), { type: 'give_clue', word: 'zzz', count }, seats);
}

/** Every guesser points at the card, one confirms, and it is shown. */
function turnOver(state: CodewordsState, card: number, seats: PlayerSeat[]): CodewordsState {
  let s = state;
  for (const id of guessers(s)) s = must(s, id, { type: 'point', target: card }, seats);
  s = must(s, guessers(s)[0], { type: 'confirm', target: card }, seats);
  expect(s.phase).toBe('turning');
  s = pass(s, seats).state;
  expect(s.phase).toBe('reveal');
  return s;
}

let restore: () => void;
beforeEach(() => {
  restore = seedRandom(7);
  vi.useFakeTimers({ now: START, toFake: ['Date'] });
});
afterEach(() => {
  restore();
  vi.useRealTimers();
});

describe('words', () => {
  it('has plenty of short, distinct words in both languages, tied to known ideas', () => {
    expect(CODEWORDS.length).toBeGreaterThanOrEqual(400);
    expect(new Set(CODEWORDS.map((w) => w.zh)).size).toBe(CODEWORDS.length);
    expect(new Set(CODEWORDS.map((w) => w.en.toLowerCase())).size).toBe(CODEWORDS.length);
    const known = new Set(CODEWORD_TAGS.map((t) => t.id));
    expect(known.size).toBe(CODEWORD_TAGS.length);
    for (const { zh, en, strong, weak } of CODEWORDS) {
      expect(zh, en).toMatch(/^\p{Script=Han}{1,4}$/u);
      expect(en, zh).toMatch(/^[A-Z][a-z]{1,9}$/);
      expect(strong.length, en).toBeGreaterThan(0);
      expect([...strong, ...weak].filter((t) => !known.has(t)), en).toEqual([]);
    }
  });

  it('only lets AI captains say clues the rules allow', () => {
    for (const tag of CODEWORD_TAGS) {
      for (const name of [...tag.zh.spoken, ...tag.en.spoken]) expect(codewordsClueProblem(name, []), name).toBeNull();
    }
    const known = new Set(CODEWORD_TAGS.map((t) => t.id));
    for (const { zh, en, strong, weak } of CODEWORD_CONCEPTS) {
      for (const name of zh) expect(name).toMatch(/^\p{Script=Han}{1,6}$/u);
      for (const name of en) expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
      for (const name of [...zh, ...en]) expect(codewordsClueProblem(name, []), name).toBeNull();
      expect([...strong, ...weak].filter((t) => !known.has(t)), en[0]).toEqual([]);
    }
  });

  it('understands clues people type, also outside the list', () => {
    const word = (en: string) => CODEWORDS.find((w) => w.en === en)!;
    const better = (clue: string, a: string, b: string) =>
      expect(fit(word(a), senseOf(clue)), clue).toBeGreaterThan(fit(word(b), senseOf(clue)));
    better('海边', 'Dolphin', 'Printer');
    better('swimming', 'Surfing', 'Candle');
    better('Wolves', 'Fox', 'Email');
    better('寒', 'Iceberg', 'Volcano');
    expect(senseOf('qwrtp').size).toBe(0);
  });

  it('is not misled by letters that happen to be inside another word', () => {
    const word = (en: string) => CODEWORDS.find((w) => w.en === en)!;
    const better = (clue: string, a: string, b: string) =>
      expect(fit(word(a), senseOf(clue)), clue).toBeGreaterThan(fit(word(b), senseOf(clue)));
    better('spring', 'Tulip', 'Ring');
    better('Everest', 'Cliff', 'Pillow');
    better('Beethoven', 'Piano', 'Oven');
    better('sunlight', 'Lamp', 'Cheese');
    better('手术', 'Doctor', 'Singer');
    better('泡澡', 'Bathtub', 'Bulb');
    better('泰坦尼克', 'Iceberg', 'Volcano');
    better('海鮮', 'Crab', 'Lake');
  });
});

describe('clue check', () => {
  const open = [
    { zh: '狮子', en: 'Lion' },
    { zh: '雨伞', en: 'Umbrella' },
  ];
  it.each(['海洋', 'ocean', '  大草原 ', 'T恤', 'hip-hop', 'Ｏｃｅａｎ', 'café'])('allows %s', (clue) => {
    expect(codewordsClueProblem(clue, open)).toBeNull();
  });
  it.each(['', '   ', '两个 词', 'two words', '123', '海洋!', '🌊', '下雨', '狮', 'lion', 'Lions', 'umbrel', '一二三四五六七', 'a'.repeat(21)])(
    'refuses %j',
    (clue) => {
      const problem = codewordsClueProblem(clue, open);
      expect(problem?.zh).toBeTruthy();
      expect(problem?.en).toBeTruthy();
    },
  );
});

describe('team setup', () => {
  it('spreads people over both teams and makes them captains before AI players', () => {
    for (let people = 1; people <= 10; people++) {
      const seats = table(people, Math.max(0, 4 - people));
      const { teams } = setup(seats);
      const isBot = (id: string) => seats.find((s) => s.id === id)!.isBot;
      const sizes = [teams.ruby, teams.sapphire].map((t) => t.memberIds.length);
      expect(Math.abs(sizes[0] - sizes[1])).toBeLessThanOrEqual(1);
      expect([...teams.ruby.memberIds, ...teams.sapphire.memberIds].sort()).toEqual(seats.map((s) => s.id).sort());
      for (const team of [teams.ruby, teams.sapphire]) {
        expect(team.memberIds).toContain(team.captainId);
        if (team.memberIds.some((id) => !isBot(id))) expect(isBot(team.captainId)).toBe(false);
      }
      const people2 = [teams.ruby, teams.sapphire].map((t) => t.memberIds.filter((id) => !isBot(id)).length);
      expect(Math.abs(people2[0] - people2[1])).toBeLessThanOrEqual(1);
    }
  });

  it('starts as soon as every connected person is ready', () => {
    const seats = table(3, 1);
    seats[2].connected = false;
    let s = must(setup(seats), 'p1', { type: 'ready', ready: true }, seats);
    expect(s.phase).toBe('setup');
    s = must(s, 'p1', { type: 'ready', ready: true }, seats);
    expect(s.readyIds).toEqual(['p1']);
    expect(must(s, 'p2', { type: 'ready', ready: true }, seats).phase).toBe('clue');
  });

  it('starts when the last person who was not ready drops out', () => {
    const seats = table(4);
    let s = setup(seats);
    for (const id of ['p1', 'p2', 'p3']) s = must(s, id, { type: 'ready', ready: true }, seats);
    expect(game.onTick!(s, Date.now(), seats)).toBeNull();
    seats[3].connected = false;
    expect(game.onTick!(s, Date.now(), seats)!.state.phase).toBe('clue');
  });

  it('trades places with an AI at once, and with a person once both want to', () => {
    const teamOf = (s: CodewordsState, id: string) => (s.teams.ruby.memberIds.includes(id) ? 'ruby' : 'sapphire');
    const mixed = table(2, 2);
    const a = setup(mixed);
    const b = must(a, 'p1', { type: 'switch_team', wish: true }, mixed);
    expect(teamOf(b, 'p1')).toBe(other(teamOf(a, 'p1')));
    expect(b.teams.ruby.memberIds).toHaveLength(2);

    const seats = table(4);
    const s = setup(seats);
    const [mine, theirs] = [s.teams.ruby.memberIds[0], s.teams.sapphire.memberIds[1]];
    const waiting = must(s, mine, { type: 'switch_team', wish: true }, seats);
    expect(waiting.teams).toEqual(s.teams);
    expect(waiting.switchIds).toEqual([mine]);
    expect(must(waiting, mine, { type: 'switch_team', wish: false }, seats).switchIds).toEqual([]);
    const swapped = must(waiting, theirs, { type: 'switch_team', wish: true }, seats);
    expect(teamOf(swapped, mine)).toBe('sapphire');
    expect(teamOf(swapped, theirs)).toBe('ruby');
    expect(swapped.switchIds).toEqual([]);
    for (const team of [swapped.teams.ruby, swapped.teams.sapphire]) expect(team.memberIds).toContain(team.captainId);
  });

  it('lets anyone take the captain’s seat, and the captain pass it on', () => {
    const seats = table(4);
    const s = setup(seats);
    const [cap, mate] = s.teams.ruby.memberIds;
    const taken = must(s, mate, { type: 'take_captain' }, seats);
    expect(taken.teams.ruby.captainId).toBe(mate);
    expect(must(taken, cap, { type: 'pass_captain' }, seats)).toEqual(taken);
    expect(must(taken, mate, { type: 'pass_captain' }, seats).teams.ruby.captainId).toBe(cap);
  });

  it('asks people again when someone else gives them the captain’s seat', () => {
    const seats = table(4);
    let s = setup(seats);
    const [cap, mate] = s.teams.ruby.memberIds;
    s = must(s, mate, { type: 'ready', ready: true }, seats);
    expect(must(s, cap, { type: 'pass_captain' }, seats).readyIds).toEqual([]);
    s = must(s, cap, { type: 'ready', ready: true }, seats);
    expect(must(s, mate, { type: 'take_captain' }, seats).readyIds).toEqual([mate]);
  });

  it('does not start a match with a captain who has gone', () => {
    for (const gone of [{ connected: false }, { connected: true, botTakeover: true }]) {
      const seats = table(6);
      const s = setup(seats);
      const { captainId, memberIds } = s.teams.ruby;
      Object.assign(seats.find((p) => p.id === captainId)!, gone);
      expect(memberIds.slice(1)).toContain(pass(s, seats).state.teams.ruby.captainId);
    }
    // A phone that went dark after its owner said "ready" only needs waking up.
    const seats = table(6);
    let s = setup(seats);
    const { captainId } = s.teams.ruby;
    s = must(s, captainId, { type: 'ready', ready: true }, seats);
    seats.find((p) => p.id === captainId)!.connected = false;
    expect(pass(s, seats).state.teams.ruby.captainId).toBe(captainId);
  });

  it('ignores a tap that arrives after the match has started', () => {
    const seats = table(4);
    const s = dealt(seats);
    for (const action of [{ type: 'ready', ready: true }, { type: 'switch_team', wish: true }, { type: 'take_captain' }]) {
      expect(act(s, 'p1', action, seats)).toEqual({ state: s });
    }
  });

  it('shows neither words nor colours before the teams are fixed', () => {
    const s = setup(table(4));
    expect(game.projectPublic(s).cards).toEqual([]);
    expect(game.projectPrivate(s, s.teams.ruby.captainId)).toEqual({ playerId: s.teams.ruby.captainId });
  });
});

describe('the board', () => {
  it('has 9, 8, 7 and 1 cards, the most for the team that starts', () => {
    for (let i = 0; i < 20; i++) {
      const s = dealt(table(4));
      const count = (owner: CodewordsOwner) => s.cards.filter((c) => c.owner === owner).length;
      expect([count(s.turn), count(other(s.turn)), count('bystander'), count('assassin')]).toEqual([9, 8, 7, 1]);
      expect(s.cards.filter((a) => s.cards.some((b) => a !== b && a.word.zh.includes(b.word.zh)))).toEqual([]);
    }
  });

  it('does not repeat words the room has seen until there are no new ones', () => {
    const seats = table(4);
    const used: string[] = [];
    const matches = Math.floor(CODEWORDS.length / 25) - 1;
    for (let i = 0; i < matches; i++) {
      const { state } = game.createInitialState(seats, game.defaultOptions, { language: 'zh', usedContent: used });
      used.push(...pass(state, seats).usedContent!);
    }
    expect(used).toHaveLength(matches * 25);
    expect(new Set(used).size).toBe(used.length);

    const all = CODEWORDS.map((w) => w.en);
    const late = game.createInitialState(seats, game.defaultOptions, { language: 'zh', usedContent: all });
    const again = pass(late.state, seats).usedContent!;
    expect(Math.max(...again.map((id) => all.indexOf(id)))).toBeLessThan(60);
  });

  it('gives the key to the two captains only', () => {
    const seats = table(6);
    const s = dealt(seats);
    for (const { id } of seats) {
      const isCaptain = [s.teams.ruby.captainId, s.teams.sapphire.captainId].includes(id);
      expect(game.projectPrivate(s, id).key).toEqual(isCaptain ? s.cards.map((c) => c.owner) : undefined);
    }
    expect(game.projectPublic(s).cards.every((c) => !('owner' in c))).toBe(true);
  });
});

describe('clues', () => {
  it('takes one from the captain on turn only', () => {
    const seats = table(6);
    const s = dealt(seats);
    const clue = { type: 'give_clue', word: 'zzz', count: 2 };
    for (const id of [s.teams[other(s.turn)].captainId, ...guessers(s)]) expect(act(s, id, clue, seats).error).toBeTruthy();
    const next = must(s, captain(s), clue, seats);
    expect(next.phase).toBe('guess');
    expect(next.guessesLeft).toBe(3);
    expect(act(next, captain(s), clue, seats).error).toBeTruthy();
  });

  it('refuses words on the table and impossible numbers', () => {
    const seats = table(4);
    const s = dealt(seats);
    const give = (word: unknown, count: unknown) => act(s, captain(s), { type: 'give_clue', word, count }, seats);
    expect(give(s.cards[3].word.zh, 1).error).toBeTruthy();
    expect(give(s.cards[3].word.en, 1).error).toBeTruthy();
    expect(give('zzz', 9).error).toBeUndefined();
    for (const count of [0, 10, -1, 1.5, NaN, '2', null]) expect(give('zzz', count).error).toBeTruthy();
    for (const word of [null, 5, {}, [], { zh: 'x' }, { zh: 'x', en: 7 }]) expect(give(word, 1).error).toBeTruthy();
  });

  it('sees through traditional characters', () => {
    const seats = table(4);
    const s = dealt(seats);
    const cards = s.cards.map((c, i) => (i === 0 ? { ...c, word: { zh: '飞机', en: 'Airplane' } } : c));
    expect(act({ ...s, cards }, captain(s), { type: 'give_clue', word: '飛行', count: 1 }, seats).error).toBeTruthy();
  });

  it('allows a word again once its card is turned', () => {
    const seats = table(4);
    let s = clued(seats);
    const card = openCard(s, 'bystander');
    s = pass(turnOver(s, card, seats), seats).state;
    expect(act(s, captain(s), { type: 'give_clue', word: s.cards[card].word.en, count: 1 }, seats).error?.en ?? '').not.toContain(
      s.cards[card].word.en,
    );
  });

  it.each([60, 90, 150])('runs the clocks the host chose: %i seconds', (seconds) => {
    const seats = table(4);
    const options = { clueSeconds: seconds, guessSeconds: seconds };
    let s = pass(game.createInitialState(seats, options).state, seats).state;
    const left = () => (s.phaseDeadline! - Date.now()) / 1_000;
    expect(left()).toBe(seconds * 1.5);
    s = must(s, captain(s), { type: 'give_clue', word: 'zzz', count: 1 }, seats);
    expect(left()).toBe(seconds);
    vi.setSystemTime(s.phaseDeadline! - 5_000);
    s = pass(turnOver(s, openCard(s, s.turn), seats), seats).state;
    expect(left()).toBe(45);
    s = pass(pass(s, seats).state, seats).state;
    expect(left()).toBe(seconds);
  });

  it('passes the turn when the captain runs out of time', () => {
    const seats = table(4);
    const s = dealt(seats);
    const { state } = pass(s, seats);
    expect(state.phase).toBe('clue');
    expect(state.turn).toBe(other(s.turn));
    expect(state.lastEnd).toEqual({ team: s.turn, reason: 'clue_timeout' });
  });
});

describe('turning cards', () => {
  it('needs a majority, or nobody pointing elsewhere for five seconds', () => {
    const seats = table(8);
    let s = clued(seats);
    const [a, b, c] = guessers(s);
    const [x, y] = [openCard(s, s.turn), openCard(s, 'assassin')];
    s = must(s, a, { type: 'point', target: x }, seats);
    expect(act(s, a, { type: 'confirm', target: x }, seats).error).toBeTruthy();
    expect(must(must(s, b, { type: 'point', target: x }, seats), a, { type: 'confirm', target: x }, seats).phase).toBe('turning');

    vi.setSystemTime(START + 60_000);
    s = must(s, c, { type: 'point', target: y }, seats);
    expect(act(s, a, { type: 'confirm', target: x }, seats).error).toBeTruthy();
    s = must(s, c, { type: 'point', target: null }, seats);
    vi.setSystemTime(Date.now() + 4_900);
    expect(act(s, a, { type: 'confirm', target: x }, seats).error).toBeTruthy();
    vi.setSystemTime(Date.now() + 100);
    expect(must(s, a, { type: 'confirm', target: x }, seats).phase).toBe('turning');
  });

  it('lets a single guesser turn a card with a second tap, never with the first', () => {
    const seats = table(4);
    let s = clued(seats);
    const card = openCard(s, s.turn);
    s = must(s, guessers(s)[0], { type: 'point', target: card }, seats);
    expect(s.phase).toBe('guess');
    expect(act(s, guessers(s)[0], { type: 'confirm', target: (card + 1) % 25 }, seats).error).toBeTruthy();
    expect(must(s, guessers(s)[0], { type: 'confirm', target: card }, seats).phase).toBe('turning');
  });

  it('ignores a second confirmation of the same card', () => {
    const seats = table(6);
    let s = clued(seats);
    const card = openCard(s, s.turn);
    for (const id of guessers(s)) s = must(s, id, { type: 'point', target: card }, seats);
    s = must(s, guessers(s)[0], { type: 'confirm', target: card }, seats);
    expect(must(s, guessers(s)[1], { type: 'confirm', target: card }, seats)).toEqual(s);
  });

  it('ignores a tap on a card that comes just after the turn has ended', () => {
    const seats = table(4);
    const s = clued(seats);
    const [me] = guessers(s);
    const over = pass(s, seats).state;
    expect(act(over, me, { type: 'point', target: 3 }, seats)).toEqual({ state: over });
    expect(act(over, me, { type: 'confirm', target: 3 }, seats)).toEqual({ state: over });
  });

  it('keeps the colour secret while the card is being turned', () => {
    const seats = table(4);
    let s = clued(seats);
    const card = openCard(s, 'assassin');
    s = must(s, guessers(s)[0], { type: 'point', target: card }, seats);
    const step = act(s, guessers(s)[0], { type: 'confirm', target: card }, seats);
    expect(step.state.phase).toBe('turning');
    expect(step.voiceClip).toBeUndefined();
    expect(game.projectPublic(step.state).cards[card]).toEqual({ word: s.cards[card].word, turned: false });
    expect(game.projectPublic(pass(step.state, seats).state).cards[card].owner).toBe('assassin');
  });

  it('goes on after an own card, up to one more than the number', () => {
    const seats = table(4);
    let s = clued(seats, 2);
    const team = s.turn;
    for (let i = 0; i < 3; i++) {
      expect(s.phase).toBe('guess');
      expect(s.turn).toBe(team);
      s = pass(turnOver(s, openCard(s, team), seats), seats).state;
    }
    expect(s.phase).toBe('clue');
    expect(s.turn).toBe(other(team));
    expect(s.clues[0].cards).toHaveLength(3);
  });

  it.each(['bystander', 'rival'] as const)('ends the turn on a %s card', (kind) => {
    const seats = table(4);
    let s = clued(seats);
    const team = s.turn;
    s = pass(turnOver(s, openCard(s, kind === 'rival' ? other(team) : 'bystander'), seats), seats).state;
    expect([s.phase, s.turn]).toEqual(['clue', other(team)]);
    expect(game.projectPublic(s).remaining[other(team)]).toBe(kind === 'rival' ? 7 : 8);
  });

  it('allows stopping only after one card, and agrees on it like on a card', () => {
    const seats = table(4);
    let s = clued(seats);
    const team = s.turn;
    const [me] = guessers(s);
    expect(act(s, me, { type: 'point', target: 'stop' }, seats).error).toBeTruthy();
    s = pass(turnOver(s, openCard(s, team), seats), seats).state;
    expect(act(s, me, { type: 'confirm', target: 'stop' }, seats).error).toBeTruthy();
    s = must(s, me, { type: 'point', target: 'stop' }, seats);
    s = must(s, me, { type: 'confirm', target: 'stop' }, seats);
    expect([s.phase, s.turn]).toEqual(['clue', other(team)]);
  });

  it('ends the turn when time is up, without turning what people pointed at', () => {
    const seats = table(4);
    let s = clued(seats);
    const team = s.turn;
    s = must(s, guessers(s)[0], { type: 'point', target: openCard(s, 'assassin') }, seats);
    s = pass(s, seats).state;
    expect(s.turn).toBe(other(team));
    expect(s.cards.some((c) => c.turned)).toBe(false);
    expect(s.lastEnd?.reason).toBe('guess_timeout');
  });

  it('counts the fingers of connected people only', () => {
    const seats = table(6, 2);
    let s = clued(seats);
    const people = guessers(s).filter((id) => !seats.find((p) => p.id === id)!.isBot);
    const bot = guessers(s).find((id) => seats.find((p) => p.id === id)!.isBot)!;
    expect(s.voterIds).toEqual(people);
    const card = openCard(s, s.turn);
    s = must(s, bot, { type: 'point', target: card }, seats);
    expect(act(s, bot, { type: 'confirm', target: card }, seats).error).toBeTruthy();
    s = must(s, people[0], { type: 'point', target: card }, seats);
    expect(act(s, people[0], { type: 'confirm', target: card }, seats).error).toBeTruthy();
    seats.find((p) => p.id === people[1])!.connected = false;
    s = game.onTick!(s, Date.now(), seats)!.state;
    expect(s.voterIds).toEqual([people[0]]);
    expect(must(s, people[0], { type: 'confirm', target: card }, seats).phase).toBe('turning');
  });

  it('keeps the other team and the captains away from the cards', () => {
    const seats = table(6);
    const s = clued(seats);
    for (const id of [captain(s), ...s.teams[other(s.turn)].memberIds]) {
      expect(act(s, id, { type: 'point', target: 0 }, seats).error).toBeTruthy();
    }
  });
});

describe('the end', () => {
  /** All cards of `owner` turned but one. */
  function almost(state: CodewordsState, owner: CodewordsOwner): CodewordsState {
    const last = openCard(state, owner);
    return { ...state, cards: state.cards.map((c, i) => (c.owner === owner && i !== last ? { ...c, turned: true } : c)) };
  }

  it('is won by finding the last own card', () => {
    const seats = table(5);
    let s = almost(clued(seats), 'ruby');
    s = { ...s, turn: 'ruby', clues: [{ ...s.clues[0], team: 'ruby' }], voterIds: [] };
    const step = pass(turnOver(s, openCard(s, 'ruby'), seats), seats);
    expect(step.state).toMatchObject({ phase: 'game_over', winner: 'ruby', winReason: 'all_found' });
    expect(step.scoreDeltas).toEqual(Object.fromEntries(s.teams.ruby.memberIds.map((id) => [id, 2])));
    expect(game.projectPublic(step.state).points).toEqual(step.scoreDeltas);
  });

  it('is won by the team whose last card the opponent turned', () => {
    const seats = table(4);
    let s = clued(seats);
    const winner = other(s.turn);
    s = almost(s, winner);
    const { state } = pass(turnOver(s, openCard(s, winner), seats), seats);
    expect(state).toMatchObject({ phase: 'game_over', winner, winReason: 'found_by_opponent' });
  });

  it('is lost at once with the assassin, and then shows every colour', () => {
    const seats = table(4);
    const s = clued(seats);
    const step = pass(turnOver(s, openCard(s, 'assassin'), seats), seats);
    expect(step.state).toMatchObject({ phase: 'game_over', winner: other(s.turn), winReason: 'assassin' });
    expect(game.projectPublic(step.state).cards.map((c) => c.owner)).toEqual(s.cards.map((c) => c.owner));
    expect(act(step.state, 'p1', { type: 'ready', ready: true }, seats).state).toBe(step.state);
  });

  it('is called off without a winner when nobody plays any more', () => {
    const seats = table(4);
    let s = dealt(seats);
    let scores: unknown;
    let turns = 0;
    while (s.phase !== 'game_over') {
      const step = pass(s, seats);
      s = step.state;
      scores = step.scoreDeltas;
      turns += 1;
    }
    expect(turns).toBe(6);
    expect(s.winner).toBeUndefined();
    expect(s.winReason).toBe('idle');
    expect(scores).toBeUndefined();
  });
});

describe('secrets', () => {
  /** The same match, but the colours of the closed cards have changed places. */
  function otherWorld(s: CodewordsState): CodewordsState {
    const closed = s.cards.flatMap((c, i) => (c.turned ? [] : [i]));
    const owners = closed.map((i) => s.cards[i].owner);
    const cards = [...s.cards];
    closed.forEach((i, k) => (cards[i] = { ...cards[i], owner: owners[(k + 7) % owners.length] }));
    return { ...s, cards };
  }
  const seenBy = (s: CodewordsState, seats: PlayerSeat[]) => {
    const captains = [s.teams.ruby.captainId, s.teams.sapphire.captainId];
    return JSON.stringify([
      game.projectPublic(s),
      seats.filter((p) => !captains.includes(p.id)).map((p) => game.projectPrivate(s, p.id)),
      game.botPaceMs!(s),
    ]);
  };
  const heard = ({ state: _state, ...effects }: object & { state: CodewordsState }) => effects;

  it('shows and sounds the same whatever the closed cards are', () => {
    const seats = table(6);
    let s = clued(seats);
    s = pass(turnOver(s, openCard(s, s.turn), seats), seats).state;
    const card = openCard(s, 'assassin');
    const twin = otherWorld(s);
    expect(twin.cards[card].owner).not.toBe('assassin');
    const steps = (from: CodewordsState) => {
      const seen = [seenBy(from, seats)];
      let state = from;
      for (const action of [
        ...guessers(from).map((id) => ({ id, type: 'point', target: card })),
        { id: guessers(from)[0], type: 'confirm', target: card },
      ]) {
        const step = act(state, action.id, action, seats);
        state = step.state;
        seen.push(seenBy(state, seats), JSON.stringify(heard(step)));
      }
      expect(state.phase).toBe('turning');
      return seen;
    };
    expect(steps(twin)).toEqual(steps(s));
    expect(seenBy(pass(dealt(seats), seats).state, seats)).not.toContain('"owner"');
  });

  it('refuses a number without telling who owns what', () => {
    const seats = table(4);
    const s = dealt(seats);
    const twin = otherWorld(s);
    for (const count of [1, 9, 10]) {
      const clue = { type: 'give_clue', word: 'zzz', count };
      expect(act(twin, captain(s), clue, seats).error).toEqual(act(s, captain(s), clue, seats).error);
    }
  });
});

describe('robustness', () => {
  it('refuses nonsense for every action in every phase and leaves the state alone', () => {
    const seats = table(4);
    const setupState = setup(seats);
    const clue = dealt(seats);
    const guess = must(clue, captain(clue), { type: 'give_clue', word: 'zzz', count: 2 }, seats);
    const junk = [undefined, null, NaN, Infinity, -1, 25, 0.5, '0', '', {}, [], [0], true, '__proto__', 'x'.repeat(9_999)];
    const types = ['switch_team', 'give_clue', 'point', 'confirm', 'ready', 'nope', '__proto__', 'constructor'];
    for (const state of [setupState, clue, guess]) {
      const frozen = JSON.stringify(state);
      for (const { id } of seats) {
        for (const type of types) {
          for (const value of junk) {
            const step = act(state, id, { type, word: value, count: value, target: value, wish: value, ready: value }, seats);
            expect(JSON.stringify(state)).toBe(frozen);
            if (step.error) expect(step.state).toBe(state);
            else JSON.stringify(step.state);
          }
        }
      }
      expect(act(state, 'stranger', { type: 'point', target: 0 }, seats).error).toBeTruthy();
    }
    expect(act(guess, guessers(guess)[0], { type: 'point', target: 25 }, seats).error).toBeTruthy();
    expect(act(guess, guessers(guess)[0], { type: 'point', target: '3' }, seats).error).toBeTruthy();
  });

  it('moves every clock after a pause', () => {
    const seats = table(4);
    let s = clued(seats);
    s = must(s, guessers(s)[0], { type: 'point', target: 0 }, seats);
    const later = game.shiftDeadlines!(s, 9_000);
    expect(later.phaseDeadline).toBe(s.phaseDeadline! + 9_000);
    expect(later.unopposedAt).toBe(s.unopposedAt! + 9_000);
    expect(later.guessStartedAt).toBe(s.guessStartedAt! + 9_000);
  });

  it('can be moved along by the host from every phase', () => {
    const seats = table(4);
    let s = setup(seats);
    const seen = new Set<string>();
    for (let i = 0; i < 30 && s.phase !== 'game_over'; i++) {
      seen.add(s.phase);
      s = game.forceSkipCurrent(s, seats).state;
      if (s.phase === 'clue') s = must(s, captain(s), { type: 'give_clue', word: 'zzz', count: 1 }, seats);
    }
    expect([...seen]).toEqual(expect.arrayContaining(['setup', 'guess']));
  });
});

describe('AI', () => {
  it('guesses from what lies open on the table, never from the key', () => {
    const seats = makeSeats(4);
    let s = dealt(seats);
    const clue = game.computeBotAction(s, captain(s), seats)!;
    s = must(s, captain(s), clue, seats);
    const flipped: Record<CodewordsOwner, CodewordsOwner> = {
      ruby: 'assassin',
      sapphire: 'bystander',
      bystander: 'ruby',
      assassin: 'sapphire',
    };
    const lied = { ...s, cards: s.cards.map((c) => ({ ...c, owner: flipped[c.owner] })) };
    for (let seed = 1; seed <= 20; seed++) {
      const pick = (state: CodewordsState) => {
        const undo = seedRandom(seed);
        const action = game.computeBotAction(state, guessers(state)[0], seats);
        undo();
        return action;
      };
      expect(pick(lied)).toEqual(pick(s));
    }
  });

  it('turns one card and stops when a clue means nothing to it', () => {
    const seats = table(1, 3);
    let s = setup(seats);
    if (s.teams.ruby.captainId !== 'p1') s = { ...s, teams: { ruby: s.teams.sapphire, sapphire: s.teams.ruby } };
    s = { ...pass(s, seats).state, turn: 'ruby' };
    s = must(s, 'p1', { type: 'give_clue', word: 'qwrtp', count: 3 }, seats);
    const team = s.turn;
    // Almost every card is harmless, so only the AI's own judgement can end the turn.
    s = { ...s, cards: s.cards.map((c, i) => ({ ...c, owner: i === 0 ? 'sapphire' : 'ruby' })) };
    const [bot] = guessers(s);
    while (s.turn === team && s.phase !== 'game_over') {
      const action = game.computeBotAction(s, bot, seats);
      s = action ? must(s, bot, action, seats) : pass(s, seats).state;
    }
    expect(s.clues[0].cards).toHaveLength(1);
    expect(s.lastEnd?.reason).toBe('stopped');
  });

  it('keeps quiet at first, then shows its team an idea it does not insist on', () => {
    const seats = table(4, 2);
    let s = clued(seats);
    const bot = guessers(s).find((id) => seats.find((p) => p.id === id)!.isBot);
    if (!bot) {
      s = pass(s, seats).state;
      s = must(s, captain(s), { type: 'give_clue', word: 'zzz', count: 1 }, seats);
    }
    const ai = guessers(s).find((id) => seats.find((p) => p.id === id)!.isBot)!;
    expect(game.computeBotAction(s, ai, seats)).toBeNull();
    vi.setSystemTime(Date.now() + 26_000);
    const hint = game.computeBotAction(s, ai, seats)!;
    expect(hint.type).toBe('point');
    expect(game.computeBotAction(must(s, ai, hint, seats), ai, seats)).toBeNull();
  });

  it('waits for people whose phones went dark before it plays their turn', () => {
    const seats = table(4, 4);
    const s = clued(seats);
    const people = guessers(s).filter((id) => !seats.find((p) => p.id === id)!.isBot);
    const bot = guessers(s).find((id) => !people.includes(id))!;
    for (const id of people) seats.find((p) => p.id === id)!.connected = false;
    const dark = game.onTick!(s, Date.now(), seats)!.state;
    expect(game.computeBotAction(dark, bot, seats)).toBeNull();
    vi.setSystemTime(dark.phaseDeadline! - 25_000);
    expect(game.computeBotAction(dark, bot, seats)?.type).toBe('point');

    for (const id of people) seats.find((p) => p.id === id)!.botTakeover = true;
    vi.setSystemTime(START);
    expect(game.computeBotAction(dark, bot, seats)?.type).toBe('point');
  });

  it('gives clues that connect several cards while there are many to find', () => {
    let cards = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const undo = seedRandom(seed);
      const s = dealt(makeSeats(4));
      const clue = game.computeBotAction(s, captain(s), makeSeats(4))!;
      if (clue.type === 'give_clue') cards += clue.count;
      undo();
    }
    expect(cards / 12).toBeGreaterThan(2);
  });

  const invariants = (players: number) => (s: CodewordsState) => {
    const pub = game.projectPublic(s);
    if (s.phase !== 'setup') {
      expect(s.cards).toHaveLength(25);
      expect(s.cards.filter((c) => c.owner === 'assassin')).toHaveLength(1);
    }
    const leaks = pub.cards.filter((card) => 'owner' in card !== (card.turned || s.phase === 'game_over'));
    expect(leaks).toEqual([]);
    if (s.phase !== 'game_over') expect(pub.points).toBeUndefined();
    const fields = new Set(pub.cards.flatMap((card) => Object.keys(card)));
    expect([...fields].filter((k) => !['word', 'turned', 'owner'].includes(k))).toEqual([]);
    expect('key' in pub || 'words' in pub).toBe(false);
    expect(s.teams.ruby.memberIds.length + s.teams.sapphire.memberIds.length).toBe(players);
    expect(s.phaseDeadline === undefined).toBe(s.phase === 'game_over');
    for (const p of s.pointers) {
      expect(s.teams[s.turn].captainId).not.toBe(p.playerId);
      if (p.target !== 'stop' && s.phase === 'guess') expect(s.cards[p.target].turned).toBe(false);
    }
  };

  it.each([4, 5, 6, 7, 8, 9, 10])('plays whole matches with %i players', (players) => {
    for (let seed = 1; seed <= 3; seed++) {
      const { state, scores } = simulate(game, { players, seed, onStep: invariants(players) });
      expect(state.winner).toBeDefined();
      expect(state.clues.length).toBeLessThan(26);
      expect(Object.keys(scores).sort()).toEqual([...state.teams[state.winner!].memberIds].sort());
    }
  });

  it('finishes on the clock when players put their phones down', () => {
    for (const absent of [['p1'], ['p1', 'p2', 'p3'], ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']]) {
      for (let seed = 1; seed <= 3; seed++) {
        const { state } = simulate(game, { players: 6, seed, absent, onStep: invariants(6) });
        expect(state.phase).toBe('game_over');
      }
    }
  });
});
