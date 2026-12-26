import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dreamsGame as game, type DreamsAction, type DreamsState } from '../src/server/games/dreams.js';
import { fits, writeClue } from '../src/server/data/dreamsBots.js';
import { DREAMS_CARDS } from '../src/server/data/dreamsCards.js';
import { seedRandom } from '../src/server/lib/random.js';
import { scoreText } from '../src/client/games/dreams/text.js';
import {
  DREAMS_HAND_SIZE,
  DREAMS_POINTS,
  dreamsClueProblem,
  dreamsDecoyOrder,
  dreamsTellerPicture,
} from '../src/shared/types/dreams.js';
import type { PlayerSeat } from '../src/shared/types.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const NOW = 1_700_000_000_000;
const ALL_PICTURES = DREAMS_CARDS.map((card) => card.id);
let restoreRandom: () => void;

/** The tests do not depend on which pictures are finished. */
const gallery = vi.hoisted(() => ({ pictures: [] as string[] }));
vi.mock('../src/server/data/dreamsGallery.js', () => ({ dreamsPicturesOnFile: () => gallery.pictures }));

beforeEach(() => {
  gallery.pictures = ALL_PICTURES;
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  restoreRandom = seedRandom(11);
});
afterEach(() => {
  vi.useRealTimers();
  restoreRandom();
});

const people = (count: number): PlayerSeat[] => makeSeats(count).map((seat) => ({ ...seat, isBot: false }));

function table(players: number, options: Partial<typeof game.defaultOptions> = {}, usedContent: string[] = []) {
  return game.createInitialState(people(players), { ...game.defaultOptions, ...options }, { language: 'zh', usedContent });
}

const act = (state: DreamsState, id: string, action: DreamsAction, seats = people(state.playerIds.length)) =>
  game.applyAction(state, id, action, seats);

const timeOut = (state: DreamsState) => {
  const step = game.onTick!(state, state.phaseDeadline!, people(state.playerIds.length))!;
  vi.setSystemTime(state.phaseDeadline!);
  return step;
};

const tellerOf = (state: DreamsState) => game.projectPublic(state).tellerId;
const othersOf = (state: DreamsState) => state.playerIds.filter((id) => id !== tellerOf(state));

const tell = (state: DreamsState, over: Partial<Extract<DreamsAction, { type: 'tell' }>> = {}) =>
  act(state, tellerOf(state), {
    type: 'tell',
    round: state.round,
    picture: state.hands[tellerOf(state)][0],
    text: '慢慢来',
    ...over,
  });

/** Everybody plays the first pictures in their hand. */
function pickAll(state: DreamsState): DreamsState {
  for (const id of othersOf(state)) {
    for (const picture of state.hands[id].slice(0, state.picksEach)) {
      state = act(state, id, { type: 'pick', round: state.round, picture }).state;
    }
  }
  return state;
}

/** A round up to the vote, and who the players are in it. */
function votingTable(players: number) {
  const state = timeOut(pickAll(tell(table(players).state).state)).state;
  expect(state.phase).toBe('vote');
  const teller = tellerOf(state);
  return { state, teller, others: othersOf(state), pictureOf: (id: string, i = 0) => state.picks[id][i] };
}

const vote = (state: DreamsState, id: string, picture: string) => act(state, id, { type: 'vote', round: state.round, picture });

/** Votes are given as voter → owner of the picture; whoever is missing does not vote. */
function playVotes(players: number, votes: (others: string[], teller: string) => Array<[voter: string, owner: string]>) {
  const { state: start, teller, others, pictureOf } = votingTable(players);
  let state = start;
  for (const [voter, owner] of votes(others, teller)) state = vote(state, voter, pictureOf(owner)).state;
  if (state.phase === 'vote') state = timeOut(state).state;
  expect(state.phase).toBe('reveal');
  state = timeOut(state).state;
  expect(state.phase).toBe('result');
  return { state, teller, others, round: state.history.at(-1)! };
}

describe('setting up', () => {
  it.each([
    [3, 9],
    [4, 12],
    [5, 10],
    [6, 12],
    [7, 7],
    [8, 8],
  ])('with %i players there are %i rounds', (players, rounds) => {
    expect(table(players).state.rounds).toBe(rounds);
  });

  it('follows the chosen number of turns', () => {
    expect(table(8, { laps: 3 }).state.rounds).toBe(24);
  });

  it('deals six different pictures to everybody', () => {
    const { state, usedContent } = table(8);
    const dealt = Object.values(state.hands).flat();
    expect(new Set(dealt).size).toBe(8 * DREAMS_HAND_SIZE);
    expect([...usedContent!].sort()).toEqual([...dealt].sort());
  });

  it('prefers pictures the room has not seen, and brings back the latest ones last', () => {
    const ids = ALL_PICTURES;
    const seen = ids.slice(0, 80);
    const { state } = table(3, {}, seen);
    const deck = [...Object.values(state.hands).flat(), ...state.deck];
    expect(deck.slice(0, 16).sort()).toEqual(ids.slice(80));
    expect(deck.slice(16, 48).sort()).toEqual(ids.slice(0, 32));
  });

  it('leaves out pictures whose file is missing, unless hardly any are there', async () => {
    const { dreamsPicturesOnFile } = await vi.importActual<typeof import('../src/server/data/dreamsGallery.js')>(
      '../src/server/data/dreamsGallery.js',
    );
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'dreams-'));
    const hang = (ids: string[]) => ids.forEach((id) => fs.writeFileSync(path.join(folder, `${id}.webp`), ''));
    try {
      expect(dreamsPicturesOnFile(path.join(folder, 'missing'))).toEqual(ALL_PICTURES);
      hang(['001', '002']);
      expect(dreamsPicturesOnFile(folder)).toEqual(ALL_PICTURES);
      hang([...ALL_PICTURES.slice(0, 46), 'cover', '100']);
      expect(dreamsPicturesOnFile(folder)).toEqual(ALL_PICTURES.slice(0, 46));
    } finally {
      fs.rmSync(folder, { recursive: true });
    }
  });

  it('starts with a person when there is one', () => {
    const seats = makeSeats(6).map((seat, i) => ({ ...seat, isBot: i !== 3 }));
    const { state } = game.createInitialState(seats, game.defaultOptions);
    expect(tellerOf(state)).toBe('p4');
  });
});

describe('the clue', () => {
  it('may be written or spoken, and does not say which picture it is for', () => {
    const { state } = table(5);
    const written = tell(state, { text: '  慢慢\n来 ' }).state;
    expect(written.phase).toBe('pick');
    expect(game.projectPublic(written).clue).toEqual({ text: '慢慢 来' });
    const spoken = tell(state, { text: undefined, aloud: true }).state;
    expect(game.projectPublic(spoken).clue).toEqual({});
    const picture = state.hands[tellerOf(state)][0];
    expect(JSON.stringify(game.projectPublic(written))).not.toContain(`"${picture}"`);
    expect(game.projectPrivate(written, tellerOf(state)).mine).toEqual([picture]);
  });

  it('is at most twenty Chinese characters or sixty letters', () => {
    expect(dreamsClueProblem('梦'.repeat(20))).toBeNull();
    expect(dreamsClueProblem('梦'.repeat(21))).not.toBeNull();
    expect(dreamsClueProblem('x'.repeat(60))).toBeNull();
    expect(dreamsClueProblem('x'.repeat(61))).not.toBeNull();
    const { state } = table(4);
    const nothingToSee = ['', '   ', '\n', '\u200b', '\u200d\ufeff', '\u3164', '\u0301'];
    for (const text of [...nothingToSee, '梦'.repeat(21)]) {
      expect(tell(state, { text })).toMatchObject({ state, error: { zh: expect.any(String), en: expect.any(String) } });
    }
  });

  it('comes from the storyteller only, for a picture in the hand', () => {
    const { state } = table(4);
    const [other] = othersOf(state);
    const picture = state.hands[other][0];
    expect(act(state, other, { type: 'tell', round: 1, picture, text: '好' }).error).toBeDefined();
    expect(tell(state, { picture }).error).toBeDefined();
  });

  it('is written for a storyteller who only chose a picture in time', () => {
    const { state } = table(4);
    const teller = tellerOf(state);
    const picture = state.hands[teller][3];
    const held = act(state, teller, { type: 'hold', round: 1, picture }).state;
    expect(game.projectPrivate(held, teller).held).toBe(picture);
    expect(JSON.stringify(game.projectPublic(held))).not.toContain(`"${picture}"`);
    const late = timeOut(held).state;
    expect(late).toMatchObject({ phase: 'pick', clue: { written: 'for_them', text: expect.any(String) } });
    expect(late.picks[teller]).toEqual([picture]);
  });

  it('is skipped without a picture, and the next player tells', () => {
    const { state } = table(4);
    const skipped = timeOut(state).state;
    expect(skipped.phase).toBe('skipped');
    const { nextTellerId } = game.projectPublic(skipped);
    const next = timeOut(skipped).state;
    expect(next).toMatchObject({ phase: 'clue', round: 2, history: [{ outcome: 'skipped' }] });
    expect(tellerOf(next)).toBe(nextTellerId);
    expect(Object.values(next.scores)).toEqual([0, 0, 0, 0]);
  });
});

describe('choosing a picture', () => {
  it('can be changed until everybody has chosen', () => {
    let { state } = tell(table(4).state);
    const [a, b, c] = othersOf(state);
    const pick = (id: string, i: number) => {
      state = act(state, id, { type: 'pick', round: 1, picture: state.hands[id][i] }).state;
    };
    pick(a, 0);
    pick(a, 2);
    expect(game.projectPublic(state).doneIds).toEqual([a]);
    expect(game.projectPrivate(state, a).mine).toEqual([state.hands[a][2]]);
    pick(b, 0);
    pick(b, 0);
    expect(state.phase).toBe('pick');
    const own = state.hands[a][2];
    pick(c, 0);
    expect(state.phase).toBe('show');
    expect(state.wall).toHaveLength(4);
    expect(state.wall).toContain(own);
    expect(state.hands[a]).toHaveLength(DREAMS_HAND_SIZE - 1);
  });

  it('takes two pictures each from three players, the storyteller gives one', () => {
    let { state } = tell(table(3).state);
    const [a] = othersOf(state);
    const [p1, p2, p3] = state.hands[a];
    for (const picture of [p1, p2, p3]) state = act(state, a, { type: 'pick', round: 1, picture }).state;
    expect(state.picks[a]).toEqual([p2, p3]);
    state = pickAll(state);
    expect(state.phase).toBe('show');
    expect(state.wall).toHaveLength(5);
  });

  it('draws a picture for whoever is too slow, and says so only in the reveal', () => {
    let { state } = tell(table(4).state);
    const [a, b, c] = othersOf(state);
    state = act(state, a, { type: 'pick', round: 1, picture: state.hands[a][0] }).state;
    state = timeOut(timeOut(state).state).state;
    expect(state.wall).toHaveLength(4);
    expect(JSON.stringify(game.projectPublic(state))).not.toContain('drawn');
    state = timeOut(state).state;
    const drawn = state.history[0].pictures.filter((p) => p.drawn).map((p) => p.ownerId);
    expect(drawn.sort()).toEqual([b, c].sort());
  });

  it('refuses the storyteller and pictures from another hand', () => {
    const { state } = tell(table(4).state);
    const [a, b] = othersOf(state);
    const teller = tellerOf(state);
    expect(act(state, teller, { type: 'pick', round: 1, picture: state.hands[teller][1] }).error).toBeDefined();
    expect(act(state, a, { type: 'pick', round: 1, picture: state.hands[b][0] }).error).toBeDefined();
  });
});

describe('scoring', () => {
  const { found, spoiled, fooled } = DREAMS_POINTS;

  it('pays the storyteller and those who found the picture when some did', () => {
    const { state, teller, others, round } = playVotes(5, ([a, b, c, d], t) => [[a, t], [b, t], [c, a], [d, a]]);
    const [a, b, c, d] = others;
    expect(round.outcome).toBe('some');
    expect(round.points).toEqual({ [teller]: found, [a]: found + 2 * fooled, [b]: found, [c]: 0, [d]: 0 });
    expect(state.scores).toEqual(round.points);
  });

  it('pays everybody but the storyteller when all found it', () => {
    const { teller, others, round } = playVotes(4, (ids, t) => ids.map((id) => [id, t]));
    expect(round.outcome).toBe('all');
    expect(round.points).toEqual({ [teller]: 0, ...Object.fromEntries(others.map((id) => [id, spoiled])) });
  });

  it('pays everybody but the storyteller, and the owners of the chosen pictures, when nobody found it', () => {
    const { teller, others, round } = playVotes(4, ([a, b, c]) => [[a, b], [b, c], [c, b]]);
    const [a, b, c] = others;
    expect(round.outcome).toBe('none');
    expect(round.points).toEqual({ [teller]: 0, [a]: spoiled, [b]: spoiled + 2 * fooled, [c]: spoiled + fooled });
  });

  it('gives nothing for a vote that was not cast, and judges by the others', () => {
    const { teller, others, round } = playVotes(4, ([a, b], t) => [[a, t], [b, t]]);
    expect(round.outcome).toBe('all');
    expect(round.points).toEqual({ [teller]: 0, [others[0]]: spoiled, [others[1]]: spoiled, [others[2]]: 0 });
  });

  it('gives nobody anything when nobody votes', () => {
    const { round } = playVotes(4, () => []);
    expect(Object.values(round.points)).toEqual([0, 0, 0, 0]);
  });

  it('counts the points only after the reveal', () => {
    const { state, others, teller, pictureOf } = votingTable(4);
    let next = state;
    for (const id of others) next = vote(next, id, pictureOf(teller)).state;
    expect(next.phase).toBe('reveal');
    expect(Object.values(game.projectPublic(next).scores)).toEqual([0, 0, 0, 0]);
  });
});

describe('what a player is told about the round', () => {
  it('accounts for every point', () => {
    for (const players of [3, 5]) {
      const { state } = simulate(game, { players, seed: 3, absent: ['p2'] });
      for (const round of state.history.filter((r) => r.outcome !== 'skipped')) {
        for (const id of state.playerIds) {
          for (const text of Object.values(scoreText(round, id))) {
            const parts = [...text.matchAll(/\+(\d+)/g)].reduce((sum, [, n]) => sum + Number(n), 0);
            expect(parts, text).toBe(round.points[id]);
          }
        }
      }
    }
  });
});

describe('the reveal', () => {
  it('names the decoys nobody fell for first, and in an order that does not point at the answer', () => {
    const { round } = playVotes(5, ([a, b, c, d], t) => [[a, b], [b, t], [c, b], [d, c]]);
    const order = dreamsDecoyOrder(round).map((p) => p.voterIds.length);
    expect(order).toEqual([0, 0, 1, 2]);

    // From left to right, the first gap would be the storyteller's picture.
    const orders = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      seedRandom(seed);
      const { round: quiet } = playVotes(5, () => []);
      const places = dreamsDecoyOrder(quiet).map((p) => quiet.pictures.indexOf(p));
      expect([...places].sort()).toEqual([0, 1, 2, 3, 4].filter((i) => quiet.pictures[i].ownerId !== quiet.tellerId));
      orders.add(places.join());
    }
    expect(orders.size).toBeGreaterThan(10);
  });
});

describe('secrets', () => {
  /** What the room sees and hears of two situations that differ only in what one player knows. */
  const seenOf = ({ state, ...effects }: { state: DreamsState }) => ({ ...effects, screen: game.projectPublic(state) });

  it('do not show in anything the room sees or hears', () => {
    const clue = table(5).state;
    const teller = tellerOf(clue);
    const holds = [0, 3].map((i) => act(clue, teller, { type: 'hold', round: 1, picture: clue.hands[teller][i] }));
    expect(seenOf(holds[0])).toEqual(seenOf(holds[1]));
    expect(seenOf(holds[0]).screen).toEqual(game.projectPublic(clue));
    const tells = [0, 3].map((i) => tell(clue, { picture: clue.hands[teller][i] }));
    expect(seenOf(tells[0])).toEqual(seenOf(tells[1]));

    const [a] = othersOf(clue);
    const picks = [0, 3].map((i) => act(tells[0].state, a, { type: 'pick', round: 1, picture: clue.hands[a][i] }));
    expect(seenOf(picks[0])).toEqual(seenOf(picks[1]));

    const { state: wall, others, pictureOf, teller: painter } = votingTable(5);
    const votes = [painter, others[1]].map((owner) => vote(wall, others[0], pictureOf(owner)));
    expect(seenOf(votes[0])).toEqual(seenOf(votes[1]));
    const [first, second] = others;
    const swapped = { ...wall, picks: { ...wall.picks, [first]: wall.picks[second], [second]: wall.picks[first] } };
    expect(game.projectPublic(swapped)).toEqual(game.projectPublic(wall));
  });

  it('do not show in how long an AI player thinks', () => {
    const { state } = votingTable(5);
    const votes = { ...state, votes: { [othersOf(state)[0]]: state.wall[0] } };
    expect(game.botPaceMs!(votes)).toEqual(game.botPaceMs!(state));
  });
});

describe('voting', () => {
  it('can be changed, but not for an own picture or one that is not there', () => {
    const { state, teller, others: [a, b], pictureOf } = votingTable(3);
    for (const own of [0, 1]) expect(vote(state, a, pictureOf(a, own)).error).toBeDefined();
    expect(vote(state, a, state.hands[a][0]).error).toBeDefined();
    expect(vote(state, teller, pictureOf(a)).error).toBeDefined();
    const first = vote(state, a, pictureOf(b)).state;
    const second = vote(first, a, pictureOf(teller)).state;
    expect(game.projectPrivate(second, a).vote).toBe(pictureOf(teller));
    expect(second.phase).toBe('vote');
  });

  it('keeps votes and owners secret until the reveal', () => {
    const { state, others: [a], teller, pictureOf } = votingTable(5);
    const pub = JSON.stringify(game.projectPublic(vote(state, a, pictureOf(teller)).state));
    expect(pub).not.toContain('voterIds');
    expect(pub).not.toContain('ownerId');
    expect(game.projectPublic(state).wall).toHaveLength(5);
  });

  it('hangs the storyteller’s picture anywhere', () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      seedRandom(seed);
      const { state, teller, pictureOf } = votingTable(4);
      places.add(state.wall.indexOf(pictureOf(teller)));
    }
    expect(places.size).toBe(4);
  });
});

describe('repeated and late taps', () => {
  it('change nothing', () => {
    const start = table(4).state;
    const told = tell(start).state;
    const picture = start.hands[tellerOf(start)][1];
    expect(act(told, tellerOf(start), { type: 'tell', round: 1, picture, text: '再来' })).toEqual({ state: told });

    const { state, others: [a], teller, pictureOf } = votingTable(4);
    const voted = vote(state, a, pictureOf(teller)).state;
    expect(vote(voted, a, pictureOf(teller))).toEqual({ state: voted });
    expect(act(voted, a, { type: 'pick', round: 1, picture: voted.hands[a][0] })).toEqual({ state: voted });

    const { state: result } = playVotes(4, () => []);
    const second = timeOut(result).state;
    expect(second.round).toBe(2);
    expect(act(second, tellerOf(second), { type: 'tell', round: 1, picture, text: '晚了' })).toEqual({ state: second });
    expect(act(second, a, { type: 'ready', round: 1 })).toEqual({ state: second });
  });

  it('go on as soon as every person who is there wants to', () => {
    const { state } = playVotes(4, () => []);
    const seats = people(4).map((s, i) => ({ ...s, isBot: i === 0, connected: i !== 1 }));
    const one = act(state, 'p3', { type: 'ready', round: 1 }, seats).state;
    expect(one.phase).toBe('result');
    expect(act(one, 'p4', { type: 'ready', round: 1 }, seats).state).toMatchObject({ phase: 'clue', round: 2 });
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, NaN, -1, 1.5, 1e99, {}, [], ['001'], '__proto__', 'constructor', '999', true];

  it('is refused with a message and changes nothing', () => {
    const clue = table(4).state;
    const pick = tell(clue).state;
    const { state: voting } = votingTable(4);
    const stages: Array<[DreamsState, DreamsAction['type']]> = [[clue, 'hold'], [clue, 'tell'], [pick, 'pick'], [voting, 'vote']];
    for (const [state, type] of stages) {
      const id = type === 'hold' || type === 'tell' ? tellerOf(state) : othersOf(state)[0];
      for (const value of junk) {
        for (const action of [{ type, round: 1, picture: value }, { type, round: value, picture: state.hands[id][0] }]) {
          const result = act(state, id, action as unknown as DreamsAction);
          expect(result.state).toBe(state);
          if (action.round !== -1) expect(result.error, `${type} ${String(value)}`).toBeDefined();
        }
      }
    }
    for (const text of [undefined, null, 5, {}, ['好']]) {
      expect(tell(clue, { text: text as unknown as string }).error).toBeDefined();
    }
    expect(tell(clue, { text: undefined, aloud: 'yes' as unknown as boolean }).error).toBeDefined();
    for (const type of ['nope', '__proto__', 'constructor', 'toString']) {
      expect(act(clue, 'p1', { type, round: 1 } as unknown as DreamsAction)).toMatchObject({ state: clue, error: {} });
    }
    expect(act(clue, 'stranger', { type: 'ready', round: 1 }).error).toBeDefined();
  });
});

describe('people who dropped out', () => {
  it('are waited for only briefly, and get the time back when they return', () => {
    const { state } = table(4);
    const teller = tellerOf(state);
    const seats = people(4).map((s) => ({ ...s, connected: s.id !== teller }));
    const short = game.onTick!(state, NOW, seats)!.state;
    expect(short.phaseDeadline! - NOW).toBeLessThan(state.phaseDeadline! - NOW);
    expect(game.onTick!(short, NOW + 500, seats)).toBeNull();
    const back = game.onTick!(short, NOW + 1_000, people(4))!.state;
    expect(back.phaseDeadline).toBe(state.phaseDeadline);
    expect(game.shiftDeadlines!(short, 5_000)).toMatchObject({
      phaseDeadline: short.phaseDeadline! + 5_000,
      fullDeadline: state.phaseDeadline! + 5_000,
    });
  });
});

describe('what the AI players know', () => {
  const best = (clue: string) => {
    const scores = fits(clue, ALL_PICTURES);
    return DREAMS_CARDS[scores.indexOf(Math.max(...scores))].id;
  };

  it('is what can be seen and what people would say about it, in both languages', () => {
    expect(best('一只穿着毛衣的狼')).toBe('083');
    expect(best('打工人的早高峰')).toBe('068');
    expect(best('睡不著的晚上')).toBe('076');
    expect(best('a monk drinking tea')).toBe('045');
    expect(best('Penguins, queueing')).toBe('027');
  });

  it('has text for all 96 pictures, and no clue is just what the picture shows', () => {
    expect(ALL_PICTURES).toEqual(Array.from({ length: 96 }, (_, i) => String(i + 1).padStart(3, '0')));
    for (const card of DREAMS_CARDS) {
      for (const { seen, ideas, lines } of [card.zh, card.en]) {
        const clues = [...ideas.split(','), ...lines];
        for (const clue of clues) {
          expect(dreamsClueProblem(clue), clue).toBeNull();
          expect(seen.split(','), card.id).not.toContain(clue);
        }
        expect(lines.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('does not repeat a clue while there are others', () => {
    const said: string[] = [];
    for (let i = 0; i < 10; i++) said.push(writeClue('001', 'zh', said));
    expect(new Set(said).size).toBe(10);
  });
});

describe('whole matches', () => {
  function checkState(state: DreamsState): void {
    const onWall = state.phase === 'clue' || state.phase === 'pick' ? [] : state.wall;
    const everywhere = [...state.deck, ...state.discard, ...Object.values(state.hands).flat(), ...onWall];
    expect(everywhere.sort()).toEqual(gallery.pictures);

    const pub = game.projectPublic(state);
    if (['clue', 'pick', 'skipped'].includes(state.phase)) expect(pub.wall).toEqual([]);
    const secret = pub.phase === 'clue' || pub.phase === 'pick' || pub.phase === 'show' || pub.phase === 'vote';
    expect(pub.history).toHaveLength(state.round - (secret ? 1 : 0));
    const current = JSON.stringify({ ...pub, history: [] });
    for (const picture of Object.values(state.hands).flat()) expect(current).not.toContain(`"${picture}"`);
    if (pub.rankings) {
      const totals = Object.fromEntries(state.playerIds.map((id) => [id, 0]));
      for (const round of pub.history) for (const [id, n] of Object.entries(round.points)) totals[id] += n;
      expect(pub.scores).toEqual(totals);
    }
  }

  it.each([3, 4, 5, 6, 7, 8])('run to the end with %i AI players', (players) => {
    for (const seed of [1, 2]) {
      const { state, scores } = simulate(game, { players, seed, onStep: checkState });
      expect(state.history).toHaveLength(state.rounds);
      const told = state.playerIds.map((id) => state.history.filter((r) => r.tellerId === id).length);
      expect(new Set(told).size).toBe(1);
      for (const round of state.history) {
        expect(round.pictures).toHaveLength(players === 3 ? 5 : players);
        expect(dreamsTellerPicture(round)).toBeDefined();
      }
      const shown = state.rankings!.filter((r) => r.points > 0).map((r) => [r.playerId, r.points]);
      expect(scores).toEqual(Object.fromEntries(shown));
      expect(state.rankings![0]).toMatchObject({ place: 1, points: players >= 5 ? 3 : 2 });
    }
  });

  it.each([3, 4, 5, 6, 7, 8])('work with half the pictures and %i players, without showing the same ones twice in a row', (players) => {
    gallery.pictures = ALL_PICTURES.slice(0, 46);
    let lastWall: string[] = [];
    const { state } = simulate(game, {
      players,
      seed: 5,
      onStep: (now) => {
        checkState(now);
        if (now.phase === 'clue') {
          expect(new Set(Object.values(now.hands).map((hand) => hand.length))).toEqual(new Set([now.handSize]));
          for (const hand of Object.values(now.hands)) expect(hand.filter((id) => lastWall.includes(id))).toEqual([]);
        }
        lastWall = now.wall;
      },
    });
    expect(state.history).toHaveLength(state.rounds);
    expect(state.handSize).toBe(players <= 6 ? DREAMS_HAND_SIZE : 12 - players);
  });

  it('shares a place and its points in a tie', () => {
    const { state } = table(5);
    const last = { ...state, round: state.rounds, phase: 'result' as const, scores: { p1: 9, p2: 12, p3: 12, p4: 4, p5: 9 } };
    const { state: over, scoreDeltas } = timeOut(last);
    expect(over.rankings!.map((r) => [r.playerId, r.place, r.points])).toEqual([
      ['p2', 1, 3],
      ['p3', 1, 3],
      ['p1', 3, 1],
      ['p5', 3, 1],
      ['p4', 5, 0],
    ]);
    expect(scoreDeltas).toEqual({ p2: 3, p3: 3, p1: 1, p5: 1 });
  });

  it('end by the clock when people are away, who then get nothing for votes they did not cast', () => {
    const { state } = simulate(game, { players: 5, seed: 4, absent: ['p2', 'p3'], onStep: checkState });
    expect(state.phase).toBe('game_over');
    expect(state.history.filter((r) => r.outcome === 'skipped')).toHaveLength(4);
    const nobody = simulate(game, { players: 4, seed: 4, absent: ['p1', 'p2', 'p3', 'p4'] });
    expect(Object.values(nobody.state.scores)).toEqual([0, 0, 0, 0]);
  });

  it('writes clues in the language of the room', () => {
    const seats = makeSeats(4);
    const { state } = game.createInitialState(seats, game.defaultOptions, { language: 'en', usedContent: [] });
    const action = game.computeBotAction(state, tellerOf(state), seats);
    expect(action).toMatchObject({ type: 'tell', text: expect.stringMatching(/^[\x20-\x7e’]+$/) });
  });
});
