import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onenightDeck } from '../src/server/data/onenightDecks.js';
import {
  onenightGame as game,
  type OnenightAction,
  type OnenightState,
} from '../src/server/games/onenight.js';
import { randomInt, seedRandom, shuffle } from '../src/server/lib/random.js';
import { cardsAfter } from '../src/client/games/onenight/replay.js';
import { reasonText, winnerText } from '../src/client/games/onenight/text.js';
import {
  ONENIGHT_MIDDLE,
  ONENIGHT_NOBODY as NOBODY,
  type OnenightPhase,
  type OnenightRole,
  type OnenightRoleSet,
  type OnenightStory,
} from '../src/shared/types/onenight.js';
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

/** People, not AI: p1 is the host. */
const people = (count: number): PlayerSeat[] => makeSeats(count).map((s) => ({ ...s, isBot: false }));

/** A table in this phase where p1, p2, ... hold these cards and the last three lie in the middle. */
function table(cards: OnenightRole[], phase: OnenightPhase, over: Partial<OnenightState> = {}): OnenightState {
  const seats = people(cards.length - 3);
  const { state } = game.createInitialState(seats, game.defaultOptions);
  const places = [...seats.map((s) => s.id), ...ONENIGHT_MIDDLE];
  const dealt = Object.fromEntries(places.map((place, i) => [place, cards[i]]));
  return { ...state, deck: cards, dealt, final: dealt, phase, phaseDeadline: NOW + 60_000, ...over };
}

const act = (state: OnenightState, id: string, action: OnenightAction) =>
  game.applyAction(state, id, action, people(state.playerIds.length));
/** For input that no phone of ours would send. */
const send = (state: OnenightState, id: string, action: unknown) => act(state, id, action as OnenightAction);
const tick = (state: OnenightState, now: number) => game.onTick!(state, now, people(state.playerIds.length));
const timeOut = (state: OnenightState) => tick(state, state.phaseDeadline!)!;

function runTo(state: OnenightState, phase: OnenightPhase): OnenightState {
  for (let i = 0; state.phase !== phase; i++) {
    if (i > 10) throw new Error(`never reached ${phase}`);
    state = timeOut(state).state;
  }
  return state;
}

type Picks = Record<string, string[]>;

/** The night with these picks, up to dawn. */
function dawnAfter(cards: OnenightRole[], picks: Picks): OnenightState {
  let state = table(cards, 'night');
  for (const [id, places] of Object.entries(picks)) {
    const { state: next, error } = act(state, id, { type: 'night_choice', places });
    expect(error).toBeUndefined();
    state = next;
  }
  return runTo(state, 'dawn');
}

/** The verdict when p1, p2, ... vote like this; '' stands for no vote. */
function verdict(cards: OnenightRole[], votes: string[]) {
  const entries = votes.map((v, i) => [`p${i + 1}`, v]).filter(([, v]) => v);
  const { outs, result } = timeOut(table(cards, 'vote', { votes: Object.fromEntries(entries) })).state;
  return { outs: outs.map((o) => o.playerId), ...result! };
}

/** p1 is the only werewolf at the table. */
const FIVE_TABLE: OnenightRole[] = [
  ...(['werewolf', 'seer', 'robber', 'troublemaker', 'insomniac'] as const),
  ...(['werewolf', 'minion', 'villager'] as const),
];

describe('the deck', () => {
  const sets: OnenightRoleSet[] = ['simple', 'standard', 'wild'];

  it.each(sets)('has three cards more than players and two werewolves (%s)', (set) => {
    for (let players = 3; players <= 10; players++) {
      const deck = onenightDeck(set, players);
      expect(deck).toHaveLength(players + 3);
      expect(deck.filter((r) => r === 'werewolf')).toHaveLength(2);
      const single = deck.filter((r) => r !== 'werewolf' && r !== 'villager');
      expect(new Set(single).size).toBe(single.length);
      // Three players with a minion against them would hardly ever win.
      expect(deck.includes('minion')).toBe(set === 'standard' && players > 3);
      expect(deck.includes('tanner')).toBe(set === 'wild');
    }
  });

  it('is dealt completely and differently each time', () => {
    const seats = people(5);
    const deals = Array.from({ length: 20 }, () => game.createInitialState(seats, game.defaultOptions).state);
    for (const { dealt, deck } of deals) {
      expect(Object.keys(dealt)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', ...ONENIGHT_MIDDLE]);
      expect(Object.values(dealt).sort()).toEqual([...deck].sort());
    }
    expect(new Set(deals.map((d) => JSON.stringify(d.dealt))).size).toBeGreaterThan(10);
  });
});

describe('looking at the cards', () => {
  it('starts the night once everybody is ready, or when time is up', () => {
    let state = table(FIVE_TABLE, 'role_peek');
    for (const id of ['p1', 'p2', 'p2', 'p3', 'p4']) state = act(state, id, { type: 'ready' }).state;
    expect(state).toMatchObject({ phase: 'role_peek', readyIds: ['p1', 'p2', 'p3', 'p4'] });
    expect(act(state, 'p5', { type: 'ready' })).toMatchObject({ state: { phase: 'night', readyIds: [] } });
    expect(timeOut(state).state.phase).toBe('night');
  });
});

describe('what a player may pick at night', () => {
  const pick = (id: string, places: unknown, cards = FIVE_TABLE) =>
    send(table(cards, 'night'), id, { type: 'night_choice', places });
  const isAllowed = (id: string, places: unknown, cards?: OnenightRole[]) => {
    const { state, error } = pick(id, places, cards);
    expect(id in state.choices).toBe(!error);
    return !error;
  };

  it('follows the role', () => {
    // A lone werewolf looks at one card in the middle.
    expect(isAllowed('p1', ['middle-2'])).toBe(true);
    expect(isAllowed('p1', ['p2'])).toBe(false);
    expect(isAllowed('p1', ['middle-1', 'middle-2'])).toBe(false);
    // The seer: one player or two in the middle.
    expect(isAllowed('p2', ['p1'])).toBe(true);
    expect(isAllowed('p2', ['middle-1', 'middle-3'])).toBe(true);
    expect(isAllowed('p2', ['middle-1'])).toBe(false);
    expect(isAllowed('p2', ['p1', 'middle-1'])).toBe(false);
    expect(isAllowed('p2', ['p1', 'p3'])).toBe(false);
    // The robber takes from a player, the troublemaker needs two.
    expect(isAllowed('p3', ['middle-1'])).toBe(false);
    expect(isAllowed('p4', ['p1'])).toBe(false);
    expect(isAllowed('p4', ['p1', 'p2'])).toBe(true);
    // Whoever has nothing to do names a suspect.
    expect(isAllowed('p5', ['p1'])).toBe(true);
    expect(isAllowed('p5', ['middle-1'])).toBe(false);
  });

  it('lets a werewolf with a mate only name a suspect', () => {
    const cards: OnenightRole[] = ['werewolf', 'werewolf', 'drunk', 'villager', 'seer', 'robber'];
    expect(isAllowed('p1', ['middle-1'], cards)).toBe(false);
    expect(isAllowed('p1', ['p3'], cards)).toBe(true);
  });

  it('allows skipping, except for the drunk', () => {
    const cards: OnenightRole[] = ['drunk', 'seer', 'werewolf', 'villager', 'werewolf', 'robber'];
    expect(isAllowed('p1', [], cards)).toBe(false);
    expect(isAllowed('p1', ['middle-1'], cards)).toBe(true);
    expect(isAllowed('p2', [], cards)).toBe(true);
    expect(isAllowed('p3', [], cards)).toBe(true);
  });

  it('refuses the own card, the same card twice and anything that is no card', () => {
    const junk = [
      ['p2'], ['p1', 'p1'], ['p9'], ['middle-4'], ['__proto__'], ['constructor'], 'p1', null, undefined, 7, NaN,
      {}, [null], [['p1']], [NaN], { 0: 'p1', length: 1 }, ['p1', 'p3', 'p4'],
    ];
    for (const places of junk) expect(isAllowed('p2', places)).toBe(false);
  });

  it('can be changed until the night closes, and is not taken from strangers or too late', () => {
    let state = pick('p2', ['p1']).state;
    state = act(state, 'p2', { type: 'night_choice', places: ['p3'] }).state;
    expect(state.choices.p2).toEqual(['p3']);
    expect(act(state, 'p9', { type: 'night_choice', places: ['p3'] }).state).toBe(state);
    const dawn = runTo(state, 'dawn');
    expect(act(dawn, 'p2', { type: 'night_choice', places: ['p1'] }).state).toBe(dawn);
  });
});

describe('the end of the night', () => {
  const everybody: Picks = { p1: [], p2: [], p3: [], p4: [], p5: [] };
  const afterAll = (now: number) => {
    vi.setSystemTime(now);
    return Object.entries(everybody).reduce(
      (s, [id, places]) => act(s, id, { type: 'night_choice', places }).state,
      table(FIVE_TABLE, 'night', { earliestDawn: NOW + 9_000, phaseDeadline: NOW + 45_000 }),
    );
  };

  it('comes shortly after the last choice, but never in the first seconds', () => {
    const quick = afterAll(NOW + 1_000);
    expect(tick(quick, NOW + 9_500)).toBeNull();
    expect(tick(quick, NOW + 11_300)?.state.phase).toBe('dawn');
    const slow = afterAll(NOW + 20_000);
    expect(tick(slow, NOW + 20_500)).toBeNull();
    expect(tick(slow, NOW + 22_300)?.state.phase).toBe('dawn');
  });

  it('does not show on the public clock who was last', () => {
    expect(game.projectPublic(afterAll(NOW + 1_000)).phaseDeadline).toBe(NOW + 45_000);
  });

  it('comes when time is up, and whoever did not choose did nothing', () => {
    const state = dawnAfter(['seer', 'robber', 'drunk', 'werewolf', 'troublemaker', 'insomniac'], {});
    expect(state.final).toEqual(state.dealt);
    expect(state.night).toEqual([
      expect.objectContaining({ role: 'seer', seen: [], timedOut: true }),
      expect.objectContaining({ role: 'robber', timedOut: true }),
      expect.objectContaining({ role: 'drunk', timedOut: true }),
    ]);
  });
});

describe('what happens at night', () => {
  const step = (state: OnenightState, role: OnenightRole) => state.night.find((s) => s.role === role);

  it('shows the seer the cards as they were dealt', () => {
    const state = dawnAfter(FIVE_TABLE, { p2: ['p1'], p3: ['p1'] });
    expect(step(state, 'seer')!.seen).toEqual([{ place: 'p1', role: 'werewolf' }]);
    const middle = dawnAfter(FIVE_TABLE, { p2: ['middle-1', 'middle-3'] });
    expect(step(middle, 'seer')!.seen.map((s) => s.role)).toEqual(['werewolf', 'villager']);
  });

  it('goes robber, troublemaker, drunk, insomniac', () => {
    const cards: OnenightRole[] = ['robber', 'troublemaker', 'drunk', 'insomniac', 'werewolf', 'seer', 'tanner', 'werewolf'];
    const state = dawnAfter(cards, { p1: ['p5'], p2: ['p1', 'p4'], p3: ['middle-1'], p4: ['p1'], p5: [] });
    // p1 takes the werewolf from p5, then loses it to p4, who finds it at dawn.
    expect(step(state, 'robber')).toMatchObject({ swapped: ['p1', 'p5'], seen: [{ place: 'p1', role: 'werewolf' }] });
    expect(step(state, 'insomniac')!.seen).toEqual([{ place: 'p4', role: 'werewolf' }]);
    expect(state.final).toMatchObject({
      p1: 'insomniac', p2: 'troublemaker', p3: 'seer', p4: 'werewolf', p5: 'robber', 'middle-1': 'drunk',
    });
    expect(state.night.map((s) => s.role)).toEqual(['werewolf', 'robber', 'troublemaker', 'drunk', 'insomniac']);
  });

  it('gives a robbed card only its place, not its night', () => {
    // The robber who took the troublemaker does not swap anybody.
    const state = dawnAfter(['robber', 'troublemaker', 'seer', 'werewolf', 'werewolf', 'villager'], { p1: ['p2'] });
    expect(state.final).toMatchObject({ p1: 'troublemaker', p2: 'robber', p3: 'seer' });
  });

  it('tells the werewolves and the minion who they are', () => {
    const cards: OnenightRole[] = ['werewolf', 'minion', 'werewolf', 'seer', 'robber', 'villager'];
    const state = table(cards, 'night');
    expect(game.projectPrivate(state, 'p1')).toMatchObject({ role: 'werewolf', wolfIds: ['p3'], story: null });
    expect(game.projectPrivate(state, 'p2').wolfIds).toEqual(['p1', 'p3']);
    expect(step(dawnAfter(cards, {}), 'werewolf')!.actorIds).toEqual(['p1', 'p3']);
  });

  it('shows a lone werewolf a card in the middle', () => {
    expect(game.projectPrivate(table(FIVE_TABLE, 'night'), 'p1').wolfIds).toEqual([]);
    const state = dawnAfter(FIVE_TABLE, { p1: ['middle-2'] });
    expect(step(state, 'werewolf')!.seen).toEqual([{ place: 'middle-2', role: 'minion' }]);
  });

  it('names in the end who guessed a werewolf', () => {
    const state = runTo(dawnAfter(FIVE_TABLE, { p3: ['p1'], p5: ['p1'] }), 'game_over');
    expect(game.projectPublic(state).truth!.hunchIds).toEqual(['p5']);
  });
});

describe('claims', () => {
  const talk = () => table(FIVE_TABLE, 'discussion');
  const claim = (state: OnenightState, id: string, story: unknown) => send(state, id, { type: 'claim', story });
  const good: Record<string, OnenightStory> = {
    'only the role': { role: 'seer', seen: [] },
    'a seen player': { role: 'seer', seen: [{ place: 'p1', role: 'werewolf' }] },
    'two in the middle': { role: 'seer', seen: [{ place: 'middle-1', role: 'minion' }, { place: 'middle-3', role: 'villager' }] },
    robbing: { role: 'robber', seen: [{ place: 'p2', role: 'seer' }], swapped: ['p2', 'p1'] },
    trouble: { role: 'troublemaker', seen: [], swapped: ['p1', 'p5'] },
    sleepless: { role: 'insomniac', seen: [{ place: 'p2', role: 'villager' }] },
    'a confession': { role: 'werewolf', seen: [{ place: 'p1', role: 'werewolf' }] },
    'the minion': { role: 'minion', seen: [{ place: 'p1', role: 'werewolf' }, { place: 'p5', role: 'werewolf' }] },
  };

  it.each(Object.entries(good))('takes %s, true or not', (_, story) => {
    const { state, error } = claim(talk(), 'p2', story);
    expect(error).toBeUndefined();
    expect(state.claims.p2).toEqual({ story, earlier: [] });
    expect(game.projectPublic(state).claims.p2.story).toEqual(story);
  });

  it('refuses what makes no sense or is no story', () => {
    const at = (place: unknown, role: unknown = 'villager') => ({ place, role });
    const junk: unknown[] = [
      undefined, 'seer', 5, [], {}, { role: 'seer' }, { role: 'drunk', seen: [] }, { role: 'king', seen: [] },
      { role: '__proto__', seen: [] }, { role: 'seer', seen: 'p1' }, { role: 'seer', seen: [null] },
      { role: 'seer', seen: [at('p9')] }, { role: 'seer', seen: [at('p1', 'drunk')] }, { role: 'seer', seen: [at('p2')] },
      { role: 'seer', seen: [at('p1'), at('p3')] }, { role: 'seer', seen: [at('p1'), at('middle-1')] },
      { role: 'seer', seen: [at('middle-1'), at('middle-1')] }, { role: 'seer', seen: [], swapped: ['p1', 'p3'] },
      { role: 'robber', seen: [], swapped: ['p2', 'p1'] }, { role: 'robber', seen: [at('p2')], swapped: ['p3', 'p1'] },
      { role: 'robber', seen: [at('p2')], swapped: ['p2', 'middle-1'] }, { role: 'troublemaker', seen: [], swapped: ['p1'] },
      { role: 'troublemaker', seen: [], swapped: ['p1', 'p2'] }, { role: 'troublemaker', seen: [], swapped: ['p1', 'p1'] },
      { role: 'insomniac', seen: [at('p1')] }, { role: 'villager', seen: [at('p1')] },
      { role: 'minion', seen: [at('middle-1', 'werewolf')] },
    ];
    for (const story of junk) {
      const before = talk();
      const { state, error } = claim(before, 'p2', story);
      expect(state, JSON.stringify(story)).toBe(before);
      expect(error, JSON.stringify(story)).toBeDefined();
    }
  });

  it('keeps only what belongs to a story', () => {
    const { state } = claim(talk(), 'p2', { role: 'seer', seen: [{ place: 'p1', role: 'robber', note: 'x' }], html: '<b>' });
    expect(state.claims.p2.story).toEqual({ role: 'seer', seen: [{ place: 'p1', role: 'robber' }] });
  });

  it('can be changed and taken back, which everybody sees', () => {
    let state = claim(talk(), 'p2', { role: 'villager', seen: [] }).state;
    expect(claim(state, 'p2', { role: 'villager', seen: [] }).state).toBe(state);
    state = claim(state, 'p2', { role: 'seer', seen: [] }).state;
    state = claim(state, 'p2', { role: 'seer', seen: [{ place: 'p1', role: 'robber' }] }).state;
    expect(state.claims.p2.earlier).toEqual(['villager']);
    state = claim(state, 'p2', null).state;
    expect(state.claims.p2).toEqual({ story: null, earlier: ['villager', 'seer'] });
    expect(claim(state, 'p2', null).state).toBe(state);
  });

  it('are closed outside the discussion', () => {
    for (const phase of ['night', 'dawn', 'vote', 'game_over'] as const) {
      const state = table(FIVE_TABLE, phase);
      expect(claim(state, 'p2', { role: 'seer', seen: [] }).state).toBe(state);
    }
  });
});

describe('starting the vote', () => {
  it('takes the host, more than half of the people, or the clock', () => {
    const state = table(FIVE_TABLE, 'discussion');
    expect(act(state, 'p2', { type: 'start_vote' }).error).toBeDefined();
    expect(act(state, 'p1', { type: 'start_vote' }).state.phase).toBe('vote');
    expect(timeOut(state).state.phase).toBe('vote');

    let asked = act(state, 'p2', { type: 'ready_to_vote', ready: true }).state;
    asked = act(asked, 'p2', { type: 'ready_to_vote', ready: true }).state;
    asked = act(asked, 'p3', { type: 'ready_to_vote', ready: true }).state;
    expect(asked).toMatchObject({ phase: 'discussion', readyIds: ['p2', 'p3'] });
    expect(act(asked, 'p3', { type: 'ready_to_vote', ready: false }).state.readyIds).toEqual(['p2']);
    expect(act(asked, 'p4', { type: 'ready_to_vote', ready: true }).state.phase).toBe('vote');
  });

  it('does not count AI players when people are at the table', () => {
    const seats = people(5).map((s, i) => ({ ...s, isBot: i >= 2 }));
    const state = table(FIVE_TABLE, 'discussion', { readyIds: ['p3', 'p4', 'p5'] });
    const one = game.applyAction(state, 'p2', { type: 'ready_to_vote', ready: true }, seats).state;
    expect(one.phase).toBe('discussion');
    expect(game.applyAction(one, 'p1', { type: 'ready_to_vote', ready: true }, seats).state.phase).toBe('vote');
  });

  it('comes by itself when the last person who still wanted to talk leaves', () => {
    const state = table(FIVE_TABLE, 'discussion', { readyIds: ['p2', 'p3'] });
    expect(game.onTick!(state, NOW, people(5))).toBeNull();
    const left = people(5).map((s) => (s.id === 'p5' ? { ...s, botTakeover: true } : s));
    expect(game.onTick!(state, NOW, left)).toBeNull();
    const twoLeft = left.map((s) => (s.id === 'p4' ? { ...s, botTakeover: true } : s));
    expect(game.onTick!(state, NOW, twoLeft)).toMatchObject({ state: { phase: 'vote' }, voiceClip: 'onenight_vote' });
    // Nobody but AI players: they end the talk with their own taps.
    expect(game.onTick!({ ...state, readyIds: [] }, NOW, makeSeats(5))).toBeNull();
  });

  it('takes no junk and nothing outside the discussion', () => {
    const state = table(FIVE_TABLE, 'discussion');
    for (const ready of ['yes', 1, null, undefined, {}]) {
      expect(send(state, 'p2', { type: 'ready_to_vote', ready }).state).toBe(state);
    }
    const dawn = table(FIVE_TABLE, 'dawn');
    expect(act(dawn, 'p1', { type: 'start_vote' }).state).toBe(dawn);
    expect(act(dawn, 'p1', { type: 'ready_to_vote', ready: true }).state).toBe(dawn);
  });
});

describe('voting', () => {
  const vote = (state: OnenightState, id: string, targetId: unknown) => send(state, id, { type: 'cast_vote', targetId });

  it('is open until a moment after the last vote, and can be changed until then', () => {
    let state = table(FIVE_TABLE, 'vote');
    for (const id of ['p2', 'p3', 'p4', 'p5']) state = vote(state, id, 'p1').state;
    expect(tick(state, NOW + 5_000)).toBeNull();
    state = vote(state, 'p1', NOBODY).state;
    state = vote(state, 'p5', 'p2').state;
    expect(tick(state, NOW + 1_500)).toBeNull();
    const opened = tick(state, NOW + 1_800)!.state;
    expect(opened).toMatchObject({ phase: 'vote_reveal', votes: { p1: NOBODY, p5: 'p2' } });
    expect(vote(opened, 'p5', 'p1').state).toBe(opened);
  });

  it('refuses the own name and anything that is no player', () => {
    const state = table(FIVE_TABLE, 'vote');
    for (const target of ['p2', 'p9', 'middle-1', '__proto__', '', null, undefined, 3, NaN, ['p1'], {}]) {
      const { state: after, error } = vote(state, 'p2', target);
      expect(after).toBe(state);
      expect(error).toBeDefined();
    }
  });

  it('shows who has voted, but not for whom', () => {
    const state = vote(table(FIVE_TABLE, 'vote'), 'p2', 'p1').state;
    expect(game.projectPublic(state)).toMatchObject({ votedIds: ['p2'], votes: null });
    expect(game.projectPrivate(state, 'p2').vote).toBe('p1');
    expect(game.projectPrivate(state, 'p1').vote).toBeUndefined();
  });
});

describe('who is out', () => {
  const plain: OnenightRole[] = ['villager', 'villager', 'villager', 'villager', 'werewolf', 'werewolf', 'seer', 'robber'];

  it('is whoever has the most votes, all of them if they are level', () => {
    expect(verdict(plain, ['p5', 'p5', 'p1', 'p5', 'p1']).outs).toEqual(['p5']);
    expect(verdict(plain, ['p5', 'p5', 'p1', NOBODY, 'p1']).outs).toEqual(['p1', 'p5']);
  });

  it('is nobody when no player has two votes', () => {
    expect(verdict(plain, ['p2', 'p3', 'p4', 'p5', 'p1']).outs).toEqual([]);
    expect(verdict(plain, ['p5', '', '', '', '']).outs).toEqual([]);
    expect(verdict(plain, ['', '', '', '', '']).outs).toEqual([]);
  });

  it('is nobody when more votes say so than name any player', () => {
    expect(verdict(plain, [NOBODY, NOBODY, NOBODY, 'p5', 'p4']).outs).toEqual([]);
    expect(verdict(plain, ['p5', 'p5', NOBODY, NOBODY, '']).outs).toEqual(['p5']);
  });

  it('includes whoever the hunter voted for', () => {
    const cards: OnenightRole[] = ['hunter', 'villager', 'villager', 'werewolf', 'villager', 'werewolf', 'seer', 'robber'];
    const shot = timeOut(table(cards, 'vote', { votes: { p1: 'p4', p2: 'p1', p3: 'p1', p4: 'p1', p5: 'p1' } })).state;
    expect(shot.outs).toEqual([
      { playerId: 'p1', role: 'hunter' },
      { playerId: 'p4', role: 'werewolf', shotBy: 'p1' },
    ]);
    expect(shot.result!.winners).toEqual(['village']);
    // Nothing to shoot, or already out.
    expect(verdict(cards, [NOBODY, 'p1', 'p1', 'p1', 'p1']).outs).toEqual(['p1']);
    expect(verdict(cards, ['', 'p1', 'p1', 'p1', 'p1']).outs).toEqual(['p1']);
    expect(verdict(cards, ['p2', 'p1', 'p1', 'p2', NOBODY]).outs).toEqual(['p1', 'p2']);
  });
});

describe('who wins', () => {
  const wins = (cards: OnenightRole[], votes: string[]) => {
    const { reason, winners, points } = verdict(cards, votes);
    return { reason, winners, points };
  };

  it('is the village when a werewolf is out', () => {
    const cards: OnenightRole[] = ['werewolf', 'minion', 'werewolf', 'seer', 'villager', 'robber', 'insomniac', 'hunter'];
    expect(wins(cards, ['p4', 'p4', 'p1', 'p1', 'p1'])).toEqual({
      reason: 'wolf_out', winners: ['village'], points: { p4: 2, p5: 2 },
    });
  });

  it('is the werewolves with their minion when none of them is', () => {
    const cards: OnenightRole[] = ['werewolf', 'minion', 'werewolf', 'seer', 'villager', 'robber', 'insomniac', 'hunter'];
    const wolves = { reason: 'wolves_hidden', winners: ['wolves'], points: { p1: 2, p2: 2, p3: 2 } };
    expect(wins(cards, ['p4', 'p4', 'p4', 'p1', 'p1'])).toEqual(wolves);
    // Neither saying nobody nor voting out the minion helps the village.
    expect(wins(cards, [NOBODY, NOBODY, NOBODY, NOBODY, NOBODY])).toEqual(wolves);
    expect(wins(cards, ['p4', 'p4', 'p2', 'p2', 'p2'])).toEqual(wolves);
  });

  it('is the tanner when he is out, and then not the werewolves', () => {
    const cards: OnenightRole[] = ['werewolf', 'tanner', 'villager', 'seer', 'werewolf', 'robber'];
    expect(wins(cards, ['p2', 'p3', 'p2'])).toEqual({ reason: 'tanner_out', winners: ['tanner'], points: { p2: 3 } });
    expect(wins(cards, ['p3', 'p3', 'p2']).winners).toEqual(['wolves']);
  });

  it('is the tanner and the village when a werewolf is out as well', () => {
    const cards: OnenightRole[] = ['werewolf', 'tanner', 'villager', 'seer', 'werewolf', 'robber', 'insomniac'];
    expect(wins(cards, ['p2', 'p1', 'p2', 'p1'])).toEqual({
      reason: 'wolf_out', winners: ['village', 'tanner'], points: { p2: 3, p3: 2, p4: 2 },
    });
  });

  describe('with both werewolves in the middle', () => {
    const minion: OnenightRole[] = ['minion', 'seer', 'villager', 'robber', 'werewolf', 'werewolf', 'insomniac'];
    const without: OnenightRole[] = ['tanner', 'seer', 'villager', 'robber', 'werewolf', 'werewolf', 'insomniac'];

    it('is the village when nobody is out', () => {
      const village = { reason: 'nobody_out', winners: ['village'], points: { p2: 2, p3: 2, p4: 2 } };
      expect(wins(minion, [NOBODY, NOBODY, NOBODY, 'p1'])).toEqual(village);
      expect(wins(without, ['p2', 'p3', 'p4', 'p1'])).toEqual(village);
    });

    it('has the minion stand in for them', () => {
      expect(wins(minion, ['p2', 'p1', 'p1', ''])).toEqual({
        reason: 'minion_out', winners: ['village'], points: { p2: 2, p3: 2, p4: 2 },
      });
      expect(wins(minion, ['p2', 'p1', 'p2', ''])).toEqual({ reason: 'minion_hidden', winners: ['wolves'], points: { p1: 2 } });
    });

    it('is nobody when somebody innocent is out and there is no minion', () => {
      expect(wins(without, ['p2', 'p3', 'p2', ''])).toEqual({ reason: 'innocent_out', winners: [], points: {} });
      expect(wins(without, ['p2', 'p1', 'p1', ''])).toEqual({ reason: 'tanner_out', winners: ['tanner'], points: { p1: 3 } });
    });
  });

  it('goes by the card at the end of the night', () => {
    // The robber took the werewolf, so he is the one now, and the first owner is on the other side.
    let state = dawnAfter(['werewolf', 'robber', 'villager', 'seer', 'werewolf', 'insomniac'], { p2: ['p1'] });
    state = { ...runTo(state, 'vote'), votes: { p1: 'p2', p3: 'p2' } };
    const { result, outs } = timeOut(state).state;
    expect(outs).toEqual([{ playerId: 'p2', role: 'werewolf' }]);
    expect(result).toMatchObject({ winners: ['village'], winnerIds: ['p1', 'p3'], wolfIds: ['p2'] });
  });

  it('gives the points once, when the match is over', () => {
    let state = table(FIVE_TABLE, 'vote', { votes: { p2: 'p1', p3: 'p1' } });
    const deltas: unknown[] = [];
    const phases: string[] = [];
    while (state.phase !== 'game_over') {
      const step = timeOut(state);
      state = step.state;
      phases.push(state.phase);
      if (step.scoreDeltas) deltas.push(step.scoreDeltas);
    }
    expect(phases).toEqual(['vote_reveal', 'cards', 'winner', 'replay', 'game_over']);
    expect(deltas).toEqual([state.result!.points]);
    expect(tick(state, NOW + 1e9)).toBeNull();
  });

  it('is told in words that fit', () => {
    const told = (cards: OnenightRole[], votes: string[]) => {
      const entries = votes.map((v, i) => [`p${i + 1}`, v]);
      const pub = game.projectPublic(runTo(table(cards, 'vote', { votes: Object.fromEntries(entries) }), 'winner'));
      return [winnerText(pub.result!).en, reasonText(pub, (id) => (id ?? '').toUpperCase()).en];
    };
    const wolves: OnenightRole[] = ['werewolf', 'werewolf', 'villager', 'seer', 'robber', 'villager', 'villager'];
    expect(told(wolves, ['p2', 'p1', 'p1', 'p2'])).toEqual(['The village wins', 'P1 and P2 were werewolves']);
    expect(told(wolves, ['p2', NOBODY, 'p2', 'p1'])).toEqual(['The village wins', 'P2 was a werewolf']);
    expect(told(wolves, ['p3', 'p3', 'p1', 'p1'])[1]).toBe('P1 was a werewolf');
    expect(told(wolves, ['p3', 'p3', NOBODY, 'p1'])).toEqual(['The werewolves win', 'P1 and P2 were the werewolves and got away']);
    // No werewolf is among the players, so it is not they who win.
    expect(told(['minion', 'seer', 'villager', 'werewolf', 'werewolf', 'robber'], ['p2', 'p3', 'p2'])[0]).toBe('The minion wins');
  });

  it('skips turning cards when nobody is out', () => {
    expect(timeOut(runTo(table(FIVE_TABLE, 'vote'), 'vote_reveal')).state.phase).toBe('winner');
  });
});

describe('the verdict against the rules as they are written', () => {
  type Card = OnenightRole | undefined;

  /** Straight from the text of the rules, without a look at the engine. */
  function expected(ids: string[], card: (id: string) => Card, votes: Record<string, string>) {
    const count = (target: string) => ids.filter((id) => votes[id] === target).length;
    const isTop = (id: string) => ids.every((other) => count(other) <= count(id));
    const out = new Set(ids.filter((id) => isTop(id) && count(id) >= 2 && count(id) >= count(NOBODY)));
    for (const id of [...out]) if (card(id) === 'hunter' && ids.includes(votes[id])) out.add(votes[id]);
    const anyOut = (role: OnenightRole) => [...out].some((id) => card(id) === role);
    const anyIn = (role: OnenightRole) => ids.some((id) => card(id) === role);

    const wolvesAtTable = anyIn('werewolf');
    const villageWins = wolvesAtTable ? anyOut('werewolf') : out.size === 0 || anyOut('minion');
    const wolvesWin = !villageWins && !anyOut('tanner') && (wolvesAtTable || anyIn('minion'));
    const points = Object.fromEntries(
      ids.flatMap((id): [string, number][] => {
        const role = card(id);
        if (role === 'tanner') return out.has(id) ? [[id, 3]] : [];
        const wins = role === 'werewolf' || role === 'minion' ? wolvesWin : villageWins;
        return wins ? [[id, 2]] : [];
      }),
    );
    return { outs: [...out].sort(), points };
  }

  it.each([3, 4, 5])('is the same for every way %i players can vote', (players) => {
    const ids = Array.from({ length: players }, (_, i) => `p${i + 1}`);
    const pool: OnenightRole[] = ['werewolf', 'werewolf', 'minion', 'tanner', 'hunter', 'villager', 'seer', 'villager'];
    for (let deal = 0; deal < 25; deal++) {
      const cards = shuffle(pool).slice(0, players);
      const start = table([...cards, 'villager', 'villager', 'villager'], 'vote');
      const ways = players === 5 ? 60 : (players + 1) ** players;
      for (let way = 0; way < ways; way++) {
        const code = players === 5 ? randomInt(6 ** 5) : way;
        const picks = ids.map((id, i) => [...ids, NOBODY][Math.floor(code / (players + 1) ** i) % (players + 1)]);
        // The own name stands for a vote that never came.
        const votes = Object.fromEntries(ids.map((id, i) => [id, picks[i]]).filter(([id, pick]) => id !== pick));
        const { outs, result } = timeOut({ ...start, votes }).state;
        const got = { outs: outs.map((o) => o.playerId).sort(), points: result!.points };
        expect(got, JSON.stringify({ cards, votes })).toEqual(expected(ids, (id) => start.final[id], votes));
      }
    }
  });
});

describe('secrets', () => {
  // The same table twice, with every card somewhere else.
  const here: OnenightRole[] = ['werewolf', 'seer', 'robber', 'troublemaker', 'insomniac', 'werewolf', 'minion', 'villager'];
  const there: OnenightRole[] = [...here].reverse();
  const seen = (cards: OnenightRole[], phase: OnenightPhase) => {
    const state = table(cards, phase, { deck: FIVE_TABLE, votes: { p2: 'p1' } });
    return game.projectPublic({ ...state, night: runTo({ ...state, phase: 'night' }, 'dawn').night });
  };

  it.each(['role_peek', 'night', 'dawn', 'discussion', 'vote', 'vote_reveal'] as const)(
    'are not in the public state (%s)',
    (phase) => {
      expect(seen(here, phase)).toEqual(seen(there, phase));
      expect(seen(here, phase)).toMatchObject({ outs: null, result: null, truth: null });
    },
  );

  it('come out one after the other', () => {
    let state = runTo(table(FIVE_TABLE, 'vote', { votes: { p2: 'p1', p3: 'p1' } }), 'cards');
    expect(game.projectPublic(state)).toMatchObject({ outs: [{ playerId: 'p1', role: 'werewolf' }], result: null, truth: null });
    state = runTo(state, 'winner');
    expect(game.projectPublic(state)).toMatchObject({ result: { reason: 'wolf_out' }, truth: null });
    state = runTo(state, 'replay');
    expect(game.projectPublic(state).truth).toMatchObject({ dealt: state.dealt, final: state.final });
  });

  it('are told only to the player they belong to', () => {
    const state = dawnAfter(FIVE_TABLE, { p1: ['middle-2'], p2: ['p1'], p3: ['p2'], p4: ['p1', 'p5'] });
    const mine = game.projectPrivate(state, 'p4');
    expect(mine).toMatchObject({ role: 'troublemaker', story: { role: 'troublemaker', swapped: ['p1', 'p5'], seen: [] } });
    expect(mine.wolfIds).toBeUndefined();
    // The seer was robbed. Nobody tells her.
    expect(state.final.p2).toBe('robber');
    expect(JSON.stringify(game.projectPrivate(state, 'p2'))).not.toContain('robber');
  });

  it('make no sound of their own', () => {
    const night = (cards: OnenightRole[], picks: Picks) => {
      let state = table(cards, 'night');
      const heard: unknown[] = [];
      for (const [id, places] of Object.entries(picks)) {
        const step = act(state, id, { type: 'night_choice', places });
        state = step.state;
        heard.push([step.sfx, step.voiceClip]);
      }
      const dawn = timeOut(state);
      return [...heard, [dawn.sfx, dawn.voiceClip], [timeOut(dawn.state).sfx, timeOut(dawn.state).voiceClip]];
    };
    expect(night(FIVE_TABLE, { p1: ['middle-1'], p2: ['p1'], p3: ['p1'], p4: ['p1', 'p2'], p5: [] })).toEqual(
      night(there, { p1: ['p2'], p2: ['p1'], p3: ['p1'], p4: ['p1'], p5: ['p1', 'p2'] }),
    );
  });
});

describe('the clock', () => {
  it('stands still during a pause', () => {
    let state = table(FIVE_TABLE, 'night', { earliestDawn: NOW + 9_000 });
    for (const id of state.playerIds) state = act(state, id, { type: 'night_choice', places: [] }).state;
    const later = game.shiftDeadlines!(state, 60_000);
    expect(later).toMatchObject({
      phaseDeadline: state.phaseDeadline! + 60_000,
      closesAt: state.closesAt! + 60_000,
      earliestDawn: NOW + 69_000,
    });
    expect(tick(later, NOW + 60_000)).toBeNull();
    expect(game.shiftDeadlines!(table(FIVE_TABLE, 'game_over', { phaseDeadline: undefined }), 5).phaseDeadline).toBeUndefined();
  });

  it('gives a bigger table more time to talk, unless the host has chosen', () => {
    const talk = (players: number, talkSeconds = 0) => {
      const { state } = game.createInitialState(people(players), { ...game.defaultOptions, talkSeconds });
      const { phaseDeadline } = game.forceSkipCurrent!({ ...state, phase: 'dawn' }, people(players))!.state;
      return (phaseDeadline! - NOW) / 1_000;
    };
    expect([3, 4, 5, 6, 7, 10].map((n) => talk(n))).toEqual([180, 180, 240, 240, 300, 300]);
    expect(talk(10, 120)).toBe(120);
  });

  it('lets the host skip every phase', () => {
    const seats = people(4);
    let { state } = game.createInitialState(seats, game.defaultOptions);
    const phases = [state.phase];
    while (state.phase !== 'game_over') phases.push((state = game.forceSkipCurrent!(state, seats)!.state).phase);
    expect(phases).toEqual([
      'role_peek', 'night', 'dawn', 'discussion', 'vote', 'vote_reveal', 'winner', 'replay', 'game_over',
    ]);
  });
});

describe('whole matches with AI players', () => {
  const sets: OnenightRoleSet[] = ['simple', 'standard', 'wild'];
  const games = sets.flatMap((roleSet) => [3, 4, 5, 6, 7, 8, 9, 10].map((players) => ({ roleSet, players })));

  function checkState(state: OnenightState) {
    const sorted = (cards: Record<string, OnenightRole>) => Object.values(cards).sort();
    expect(sorted(state.dealt)).toEqual([...state.deck].sort());
    expect(sorted(state.final)).toEqual([...state.deck].sort());
    const { outs, result, truth, votes } = game.projectPublic(state);
    if (!['cards', 'winner', 'replay', 'game_over'].includes(state.phase)) expect(outs).toBeNull();
    if (!['winner', 'replay', 'game_over'].includes(state.phase)) expect(result).toBeNull();
    if (!['replay', 'game_over'].includes(state.phase)) expect(truth).toBeNull();
    if (['role_peek', 'night', 'dawn', 'discussion', 'vote'].includes(state.phase)) expect(votes).toBeNull();
  }

  it.each(games)('$players players, $roleSet', ({ players, roleSet }) => {
    for (let seed = 1; seed <= (players <= 6 ? 4 : 1); seed++) {
      const { state, scores, ms } = simulate(game, { players, seed, options: { roleSet }, onStep: checkState });
      expect(scores).toEqual(state.result!.points);
      const truth = game.projectPublic(state).truth!;
      expect(cardsAfter(truth, truth.night.length)).toEqual(state.final);
      expect(Object.keys(state.votes)).toHaveLength(players);
      expect(Object.keys(state.claims).length).toBeGreaterThan(0);
      expect(ms).toBeLessThan(6 * 60_000);
    }
  });

  it('speak up at the same moments whatever their cards are', () => {
    const moments = (cards: OnenightRole[]) => {
      const seats = makeSeats(5);
      let state: OnenightState = {
        ...dawnAfter(cards, {}),
        phase: 'discussion',
        phaseDeadline: NOW + 240_000,
        speakAfterMs: { p1: 7_000, p2: 25_500, p3: 13_000, p4: 20_000, p5: 31_000 },
      };
      const spoke: string[] = [];
      for (let ms = 0; ms < 40_000; ms += 500) {
        vi.setSystemTime(NOW + ms);
        for (const { id } of seats) {
          if (state.claims[id] || game.computeBotAction(state, id, seats)?.type !== 'claim') continue;
          spoke.push(`${id} ${ms}`);
          state = game.applyAction(state, id, game.computeBotAction(state, id, seats)!, seats).state;
        }
      }
      vi.setSystemTime(NOW);
      return spoke;
    };
    expect(moments(FIVE_TABLE)).toHaveLength(5);
    expect(moments(FIVE_TABLE)).toEqual(moments([...FIVE_TABLE].reverse()));
  });

  it('end without the people who put their phone down', () => {
    const { state, ms } = simulate(game, { players: 5, seed: 3, absent: ['p1', 'p4'], onStep: checkState });
    expect(state.votes.p1).toBeUndefined();
    expect(state.result).not.toBeNull();
    expect(ms).toBeLessThan(9 * 60_000);
    const asleep = simulate(game, { players: 4, seed: 5, absent: ['p1', 'p2', 'p3', 'p4'] });
    expect(asleep.state.outs).toEqual([]);
  });

  it.each(['werewolf', 'minion'] as const)('do not spare somebody for saying to be the %s', (role) => {
    // p1 is a werewolf; everybody else tells the truth.
    const cards: OnenightRole[] = ['werewolf', 'villager', 'seer', 'troublemaker', 'insomniac', 'werewolf', 'minion', 'robber'];
    const told: OnenightRole[] = [role, 'villager', 'seer', 'troublemaker', 'insomniac'];
    const claims = Object.fromEntries(told.map((r, i) => [`p${i + 1}`, { story: { role: r, seen: [] }, earlier: [] }]));
    const state = table(cards, 'vote', { claims });
    const votes = ['p2', 'p3', 'p4', 'p5'].map((id) => game.computeBotAction(state, id, makeSeats(5)));
    expect(votes).toContainEqual({ type: 'cast_vote', targetId: 'p1' });
  });

  it('decide the same whatever is hidden from them', () => {
    // p1 cannot tell these two tables apart, so the AI in that seat must not either.
    const one = table(['seer', 'villager', 'werewolf', 'robber', 'werewolf', 'minion', 'insomniac'], 'discussion');
    const other = table(['seer', 'villager', 'robber', 'minion', 'werewolf', 'insomniac', 'werewolf'], 'discussion', { deck: one.deck });
    const seen = [{ role: 'seer' as const, actorIds: ['p1'], seen: [{ place: 'p2', role: 'villager' as const }] }];
    const claims = { p3: { story: { role: 'robber' as const, seen: [] }, earlier: [] }, p4: { story: { role: 'seer' as const, seen: [] }, earlier: [] } };
    for (const phase of ['discussion', 'vote'] as const) {
      const moves = [one, other].map((state) => {
        const restore = seedRandom(11);
        const at = { ...state, phase, claims, night: seen, speakAfterMs: one.speakAfterMs, phaseDeadline: NOW + 30_000 };
        const move = game.computeBotAction(at, 'p1', people(4));
        restore();
        return move;
      });
      expect(moves[0]).not.toBeNull();
      expect(moves[0]).toEqual(moves[1]);
    }
  });
});
