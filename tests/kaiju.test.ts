import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseKeep } from '../src/server/data/kaijuDice.js';
import { kaijuGame as game, type KaijuAction, type KaijuState } from '../src/server/games/kaiju.js';
import { randomInt, seedRandom } from '../src/server/lib/random.js';
import {
  KAIJU_CARDS,
  KAIJU_FACES,
  KAIJU_MONSTERS,
  kaijuAttackersBefore,
  kaijuHarbourOpen,
  type KaijuCardId,
  type KaijuFace,
  type KaijuPlayer,
} from '../src/shared/types/kaiju.js';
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

/** One row of dice, written as `11c hb` and so on: numbers, Claw, Heart, Bolt. */
const dice = (text: string): KaijuFace[] =>
  [...text.replaceAll(' ', '')].map((c) => ({ c: 'claw', h: 'heart', b: 'bolt' } as const)[c] ?? (Number(c) as KaijuFace));

/** p1 is playing and has the given dice on the table; every player is as described. */
function table(
  players: Array<Partial<KaijuPlayer>>,
  roll = '112233',
  over: Partial<KaijuState> = {},
  options: Partial<typeof game.defaultOptions> = {},
): KaijuState {
  const { state } = game.createInitialState(makeSeats(players.length), { ...game.defaultOptions, ...options });
  return {
    ...state,
    phase: 'decide',
    players: state.players.map((p, i) => ({ ...p, monster: KAIJU_MONSTERS[i], ...players[i] })),
    round: 1,
    turn: 1,
    activeId: 'p1',
    dice: dice(roll),
    rollsMade: 1,
    rollsLeft: 2,
    offer: ['movie', 'statue', 'hot_spring'],
    deck: ['front_page', 'whetstone', 'airdrop', 'scandal'],
    phaseDeadline: NOW + 25_000,
    ...over,
  };
}

const seatsOf = (s: KaijuState) => makeSeats(s.players.length);
const act = (s: KaijuState, id: string, action: KaijuAction) => game.applyAction(s, id, action, seatsOf(s));
const timeOut = (s: KaijuState) => game.onTick!(s, s.phaseDeadline!, seatsOf(s))!;
const player = (s: KaijuState, id: string) => s.players.find((p) => p.playerId === id)!;

/** Lets everything play that needs no decision, and returns where it stops and what was shown on the way. */
function settle(s: KaijuState): { state: KaijuState; beats: string[] } {
  const beats: string[] = [];
  while (['resolve', 'rolling', 'landed'].includes(s.phase)) {
    if (s.phase === 'resolve') beats.push(s.beat!.kind);
    s = timeOut(s).state;
  }
  return { state: s, beats };
}

const stop = (s: KaijuState) => settle(act(s, 'p1', { type: 'stop', turn: s.turn, roll: s.rollsMade }).state);
const flee = (s: KaijuState, id: string, answer: boolean) => settle(act(s, id, { type: 'flee', turn: s.turn, flee: answer }).state);
const buy = (s: KaijuState, card: KaijuCardId) => settle(act(s, 'p1', { type: 'buy', turn: s.turn, offerNo: s.offerNo, card }).state);

/** p1 in the shop with this card on offer. */
const shopFor = (card: KaijuCardId, players: Array<Partial<KaijuPlayer>>, options = {}) =>
  table([{ ...players[0], energy: 10 + (players[0].energy ?? 0) }, ...players.slice(1)], '', { phase: 'shop', offer: [card, 'movie', 'statue'] }, options);

describe('choosing a monster', () => {
  it('gives everybody a different one and starts when all have chosen', () => {
    let { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    state = act(state, 'p1', { type: 'choose', monster: 'kong' }).state;
    expect(act(state, 'p2', { type: 'choose', monster: 'kong' })).toMatchObject({ state, error: { zh: '这只已经有人选了' } });
    expect(act(state, 'p2', { type: 'choose', monster: 'godfather' as 'kong' }).error).toBeDefined();
    state = act(state, 'p1', { type: 'choose', monster: 'moth' }).state;
    state = act(state, 'p2', { type: 'choose', monster: 'kong' }).state;
    expect(state.phase).toBe('choose');
    state = act(state, 'p3', { type: 'choose', monster: 'mecha' }).state;
    expect(state).toMatchObject({ phase: 'ready', round: 1, turn: 1 });
    expect(Object.fromEntries(state.players.map((p) => [p.playerId, p.monster]))).toEqual({ p1: 'moth', p2: 'kong', p3: 'mecha' });
  });

  it('chooses for whoever does not', () => {
    const { state } = game.createInitialState(makeSeats(6), game.defaultOptions);
    const next = timeOut(state).state;
    expect(new Set(next.players.map((p) => p.monster)).size).toBe(6);
    expect(next.activeId).toBe(next.players[0].playerId);
  });

  it.each([
    [3, 'comeback', [2, 5, 5]],
    [4, 'comeback', [3, 4, 5, 5]],
    [5, 'comeback', [3, 4, 5, 5, 6]],
    [6, 'comeback', [3, 4, 4, 5, 5, 6]],
    [3, 'out', [5, 4, 3]],
    [5, 'out', [3, 4, 4, 5, 5]],
  ] as const)('hands %i players (%s) their first energy in turn order', (count, afterKnockout, energy) => {
    const { state } = game.createInitialState(makeSeats(count), { ...game.defaultOptions, afterKnockout });
    expect(timeOut(state).state.players.map((p) => p.energy)).toEqual(energy);
  });
});

describe('rolling', () => {
  it('rolls six dice, hides them while they are in the air, and keeps what was kept', () => {
    let s = timeOut(game.createInitialState(makeSeats(3), game.defaultOptions).state).state;
    const me = s.activeId!;
    s = act(s, me, { type: 'roll', turn: 1, roll: 0, keep: [] }).state;
    expect(game.projectPublic(s).dice).toEqual(Array(6).fill(null));
    s = timeOut(s).state;
    expect(s).toMatchObject({ phase: 'decide', rollsMade: 1, rollsLeft: 2 });
    const before = s.dice;
    s = act(s, me, { type: 'roll', turn: 1, roll: 1, keep: [4, 1] }).state;
    expect(game.projectPublic(s).dice).toEqual([null, before[1], null, null, before[4], null]);
    s = timeOut(s).state;
    expect([s.dice[1], s.dice[4]]).toEqual([before[1], before[4]]);
    s = act(s, me, { type: 'roll', turn: 1, roll: 2, keep: [] }).state;
    s = timeOut(s).state;
    // The last roll takes effect only after everybody has seen it.
    expect(s).toMatchObject({ phase: 'landed', beat: { kind: 'turn' }, rollsLeft: 0 });
    expect(game.projectPublic(s).dice).toEqual(s.dice);
    for (const action of [{ type: 'keep', keep: [] }, { type: 'roll', keep: [] }, { type: 'stop' }]) {
      expect(act(s, me, { ...action, turn: 1, roll: 3 } as KaijuAction)).toEqual({ state: s });
    }
    expect(timeOut(s).state.phase).toBe('resolve');
  });

  it('shows the room what is being kept, and refuses dice that do not exist', () => {
    const s = table([{}, {}, {}]);
    expect(act(s, 'p1', { type: 'keep', turn: 1, roll: 1, keep: [5, 0] }).state.kept).toEqual([0, 5]);
    for (const keep of [[6], [-1], [0, 0], [0.5], ['0'], 'all', null, {}, [0, 1, 2, 3, 4, 5, 0]]) {
      const refused = act(s, 'p1', { type: 'keep', turn: 1, roll: 1, keep: keep as number[] });
      expect(refused.error).toBeDefined();
      expect(refused.state).toBe(s);
    }
    expect(act(s, 'p1', { type: 'roll', turn: 1, roll: 1, keep: [0, 1, 2, 3, 4, 5] }).error).toBeDefined();
    expect(act(s, 'p2', { type: 'stop', turn: 1, roll: 1 })).toMatchObject({ state: s, error: { en: 'It is not your turn' } });
  });

  it('ignores taps that belong to an earlier roll or turn', () => {
    const s = table([{}, {}, {}], '112233', { rollsMade: 2 });
    expect(act(s, 'p1', { type: 'roll', turn: 1, roll: 1, keep: [] })).toEqual({ state: s });
    expect(act(s, 'p1', { type: 'stop', turn: 0, roll: 2 })).toEqual({ state: s });
    expect(act(s, 'p1', { type: 'done', turn: 1 })).toEqual({ state: s });
    expect(act(s, 'p1', { type: 'flee', turn: 1, flee: true })).toEqual({ state: s });
  });
});

describe('what the dice do', () => {
  it.each([
    ['112233', 0],
    ['111223', 1],
    ['111122', 2],
    ['222233', 3],
    ['333333', 6],
    ['111333', 4],
  ])('%s is worth %i fame', (roll, fame) => {
    // The city is taken, so nothing else can give fame.
    const { state } = stop(table([{}, { place: 'city' }, {}], roll));
    expect(player(state, 'p1').fame).toBe(fame);
  });

  it('gives energy and heals outside the city, up to the maximum', () => {
    const hurt = stop(table([{ life: 5, energy: 1 }, { place: 'city' }, {}], '123bbh')).state;
    expect(player(hurt, 'p1')).toMatchObject({ life: 6, energy: 3 });
    const nearlyWell = stop(table([{ life: 9 }, { place: 'city' }, {}], '12hhhh')).state;
    expect(player(nearlyWell, 'p1').life).toBe(10);
    const inCity = stop(table([{ life: 5, place: 'city' }, {}, {}], '1122hh'));
    expect(player(inCity.state, 'p1').life).toBe(5);
    expect(inCity.beats[0]).toBe('nothing');
  });

  it('claws from outside hit the whole city, from the city everybody outside, and never those who are down', () => {
    const five = [{}, { place: 'city' }, { place: 'harbour' }, {}, { status: 'down', life: 0 }] as Array<Partial<KaijuPlayer>>;
    const life = (s: KaijuState) => s.players.map((p) => p.life);
    expect(life(stop(table(five, '112ccc')).state)).toEqual([10, 7, 7, 10, 0]);
    const fromCity = [{ place: 'city' }, {}, { place: 'harbour' }, {}, { status: 'down', life: 0 }] as Array<Partial<KaijuPlayer>>;
    const hit = act(table(fromCity, '1122cc'), 'p1', { type: 'stop', turn: 1, roll: 1 }).state;
    expect(life(hit)).toEqual([10, 8, 10, 8, 0]);
    expect(hit.players[0].damageDealt).toBe(4);
  });
});

describe('the city', () => {
  it('has to be entered when it is empty, for one fame, and pays three for holding it', () => {
    const { state, beats } = stop(table([{}, {}, {}], '112233'));
    expect(beats).toEqual(['nothing', 'enter']);
    expect(player(state, 'p1')).toMatchObject({ place: 'city', fame: 1 });
    expect(state).toMatchObject({ phase: 'ready', activeId: 'p2' });
    const back = { ...state, activeId: 'p3', phase: 'shop' as const };
    const again = act(back, 'p3', { type: 'done', turn: back.turn }).state;
    expect(again).toMatchObject({ activeId: 'p1', round: 2 });
    expect(player(again, 'p1').fame).toBe(4);
  });

  it('opens the harbour from five monsters on', () => {
    const second = (count: number) => stop(table([{}, { place: 'city' }, ...Array(count - 2).fill({})], '112233')).state;
    expect(player(second(4), 'p1').place).toBeNull();
    expect(player(second(5), 'p1').place).toBe('harbour');
  });

  it('asks whoever was clawed there: fleeing lets the attacker in, standing firm keeps the place', () => {
    const asked = stop(table([{}, {}, { place: 'city' }], '1122cc')).state;
    expect(asked).toMatchObject({ phase: 'flee', flight: { attackerId: 'p1', askedIds: ['p3'] } });
    expect(act(asked, 'p2', { type: 'flee', turn: 1, flee: true }).error).toBeDefined();
    expect(act(asked, 'p3', { type: 'flee', turn: 1, flee: 'yes' as unknown as boolean }).error).toBeDefined();
    const fled = flee(asked, 'p3', true);
    expect(fled.beats).toEqual(['flight', 'enter']);
    expect(fled.state.players.map((p) => [p.place, p.fame])).toEqual([['city', 1], [null, 0], [null, 0]]);
    const stayed = flee(asked, 'p3', false).state;
    expect(stayed.players.map((p) => [p.place, p.fame])).toEqual([[null, 0], [null, 0], ['city', 0]]);
  });

  it('waits for both when city and harbour were hit, and counts the first answer', () => {
    const asked = stop(table([{}, { place: 'city' }, { place: 'harbour' }, {}, {}], '1122cc')).state;
    expect(asked.flight!.askedIds).toEqual(['p2', 'p3']);
    const one = act(asked, 'p3', { type: 'flee', turn: 1, flee: true }).state;
    expect(one.phase).toBe('flee');
    // The other one must not know what was chosen before both have.
    const answered = (answer: boolean) => act(asked, 'p3', { type: 'flee', turn: 1, flee: answer });
    const shown = (answer: boolean) => game.projectPublic(answered(answer).state);
    expect(shown(true)).toEqual(shown(false));
    // Not from a sound, a line or a score either: nothing but the state changes.
    expect([Object.keys(answered(true)), Object.keys(answered(false))]).toEqual([['state'], ['state']]);
    expect(shown(true).flight).toEqual({ attackerId: 'p1', askedIds: ['p2', 'p3'], answeredIds: ['p3'] });
    expect(act(one, 'p3', { type: 'flee', turn: 1, flee: false })).toEqual({ state: one });
    const both = flee(one, 'p2', false).state;
    expect(both.players.slice(0, 3).map((p) => p.place)).toEqual(['harbour', 'city', null]);
  });

  it('counts who can still attack before the turn of whoever is asked', () => {
    const s = table([{}, { place: 'city' }, { status: 'down', life: 0 }, { status: 'out', life: 0 }, {}, { place: 'harbour' }]);
    // Who is down has a turn again before; who is out, or in the city as well, is no danger.
    expect(['p2', 'p3', 'p5', 'p6'].map((id) => kaijuAttackersBefore(s, id))).toEqual([0, 0, 1, 2]);
    expect(kaijuAttackersBefore({ ...s, activeId: 'p5' }, 'p2')).toBe(1);
  });

  it('does not ask when the claws came from the city', () => {
    expect(stop(table([{ place: 'city' }, {}, {}], '1122cc'))).toMatchObject({ beats: ['claws'], state: { phase: 'ready', activeId: 'p2' } });
  });
});

describe('knockouts', () => {
  it('cost five fame and the place, but no cards, and pay two to the attacker', () => {
    const victim: Partial<KaijuPlayer> = { place: 'city', life: 2, fame: 9, cards: ['landlord'] };
    const { state, beats } = stop(table([{}, victim, {}], '1122cc'));
    expect(beats).toEqual(['claws', 'knockout', 'enter']);
    expect(player(state, 'p1')).toMatchObject({ fame: 3, knockouts: 1, place: 'city' });
    // The turn of the fallen one has come, and it is up again.
    expect(state.activeId).toBe('p2');
    expect(player(state, 'p2')).toMatchObject({ status: 'up', life: 6, fame: 4, place: null, cards: ['landlord'] });
  });

  it('never take more fame than there is', () => {
    expect(player(stop(table([{}, {}, { place: 'city', life: 1, fame: 3 }], '1122cc')).state, 'p3')).toMatchObject({ status: 'down', fame: 0 });
  });

  it('credit each fall to whoever caused it, also when both sides fall at once', () => {
    const { state, beats } = stop(
      table([{ place: 'city', life: 1, fame: 10 }, { life: 1, fame: 6 }, { cards: ['back_spikes'] }], '1122cc'),
    );
    expect(beats.filter((b) => b === 'knockout')).toHaveLength(2);
    expect(player(state, 'p1')).toMatchObject({ status: 'down', fame: 7, knockouts: 1 });
    expect(player(state, 'p2').fame).toBe(1);
    expect(player(state, 'p3')).toMatchObject({ fame: 2, knockouts: 1 });
  });

  it('are final when the host wants it so, and the last one standing wins', () => {
    const out = { afterKnockout: 'out' } as const;
    const victim: Partial<KaijuPlayer> = { place: 'city', life: 1, fame: 9, cards: ['landlord'] };
    const first = stop(table([{}, victim, {}], '1122cc', {}, out)).state;
    expect(player(first, 'p2')).toMatchObject({ status: 'out', fame: 9, cards: [] });
    expect(first.discard).toContain('landlord');
    expect(first.activeId).toBe('p3');
    const last = stop(table([{}, victim, { status: 'out', life: 0, fame: 20 }], '1122cc', { outInTurn: { p3: 0 } }, out)).state;
    expect(last).toMatchObject({ phase: 'game_over', ending: 'last' });
    expect(last.rankings!.map((r) => [r.playerId, r.place])).toEqual([['p1', 1], ['p2', 2], ['p3', 3]]);
  });

  it('close the harbour for good when fewer than five are left', () => {
    const five: Array<Partial<KaijuPlayer>> = [{}, { place: 'city', life: 1 }, { place: 'harbour' }, {}, {}];
    const { state } = stop(table(five, '11223c', {}, { afterKnockout: 'out' }));
    expect(player(state, 'p3').place).toBeNull();
    expect(player(state, 'p1').place).toBe('city');
  });
});

describe('power cards', () => {
  it('are sold at the end of a turn, and only when something could be bought', () => {
    expect(stop(table([{ energy: 2 }, { place: 'city' }, {}], '112233')).state.phase).toBe('ready');
    const s = stop(table([{ energy: 5 }, { place: 'city' }, {}], '112233')).state;
    expect(s).toMatchObject({ phase: 'shop', activeId: 'p1' });
    expect(act(s, 'p2', { type: 'buy', turn: 1, offerNo: s.offerNo, card: 'movie' }).error).toBeDefined();
    expect(act(s, 'p1', { type: 'buy', turn: 1, offerNo: s.offerNo, card: 'statue' })).toMatchObject({ state: s, error: { zh: '电不够' } });
    expect(act(s, 'p1', { type: 'buy', turn: 1, offerNo: s.offerNo, card: 'whetstone' }).error).toBeDefined();
    expect(act(s, 'p1', { type: 'buy', turn: 1, offerNo: s.offerNo, card: 'hot_spring' }).error).toMatchObject({ zh: '这张牌现在用不上' });
    const bought = act(s, 'p1', { type: 'buy', turn: 1, offerNo: s.offerNo, card: 'movie' }).state;
    expect(player(bought, 'p1')).toMatchObject({ energy: 0, fame: 3 });
    expect(bought.offer).toEqual(['scandal', 'statue', 'hot_spring']);
    // The same tap again, or one meant for the old offer.
    expect(act(bought, 'p1', { type: 'buy', turn: 1, offerNo: s.offerNo, card: 'movie' })).toEqual({ state: bought });
  });

  it('can be swept away for two energy', () => {
    const s = shopFor('movie', [{}, {}, {}]);
    const swept = act(s, 'p1', { type: 'sweep', turn: 1, offerNo: s.offerNo }).state;
    expect(player(swept, 'p1').energy).toBe(8);
    expect(swept.offer).toHaveLength(3);
    expect(swept.offer.some((card) => s.offer.includes(card))).toBe(false);
    expect(act(swept, 'p1', { type: 'sweep', turn: 1, offerNo: s.offerNo })).toEqual({ state: swept });
    const poor = { ...swept, players: swept.players.map((p) => ({ ...p, energy: 1 })) };
    expect(act(poor, 'p1', { type: 'sweep', turn: 1, offerNo: poor.offerNo }).error).toBeDefined();
  });

  const crowd: Array<Partial<KaijuPlayer>> = [
    { life: 5 },
    { life: 6, fame: 8, energy: 1, place: 'city' },
    { life: 9, fame: 8, energy: 5 },
    { life: 9, fame: 2, energy: 0, cards: ['iron_scales'] },
  ];
  const after = (card: KaijuCardId, key: 'life' | 'fame' | 'energy') => buy(shopFor(card, crowd), card).state.players.map((p) => p[key]);

  it('do at once what they say', () => {
    expect(after('front_page', 'fame')).toEqual([2, 8, 8, 2]);
    expect(after('rampage', 'fame')[0]).toBe(4);
    expect(after('rampage', 'life')[0]).toBe(1);
    expect(after('hot_spring', 'life')[0]).toBe(10);
    // Damage of just one does nothing to iron scales.
    expect(after('thunderstorm', 'life')).toEqual([5, 5, 8, 9]);
    expect(after('meteor', 'life')).toEqual([5, 4, 7, 7]);
    expect(after('tail_whip', 'life')).toEqual([5, 3, 6, 9]);
    expect(after('earthquake', 'life')).toEqual([5, 1, 9, 9]);
    expect(after('scandal', 'fame')).toEqual([0, 4, 4, 2]);
    expect(after('stolen_lunch', 'life')).toEqual([7, 6, 7, 7]);
    expect(after('power_line', 'energy')).toEqual([10 - KAIJU_CARDS.power_line.cost + 2, 0, 4, 0]);
    expect(after('blackout', 'energy')).toEqual([10 - KAIJU_CARDS.blackout.cost, 0, 2, 0]);
  });

  it('take energy and fame also from a monster on the ground, but cannot hurt it', () => {
    const players: Array<Partial<KaijuPlayer>> = [{ life: 5 }, { status: 'down', life: 0, fame: 9, energy: 4 }, { fame: 3, energy: 1 }];
    const down = (card: KaijuCardId) => player(act(shopFor(card, players), 'p1', { type: 'buy', turn: 1, offerNo: 1, card }).state, 'p2');
    expect(down('blackout').energy).toBe(1);
    expect(down('power_line').energy).toBe(3);
    expect(down('scandal').fame).toBe(5);
    expect(down('meteor')).toMatchObject({ life: 0, status: 'down' });
    expect(player(buy(shopFor('tail_whip', players), 'tail_whip').state, 'p3').life).toBe(7);
  });

  it.each([
    ['rampage', [{ life: 4 }, {}, {}]],
    ['hot_spring', [{ life: 10 }, {}, {}]],
    ['airdrop', [{ place: 'harbour' }, {}, {}, {}, {}]],
    ['earthquake', [{ place: 'city' }, {}, {}]],
    ['power_line', [{}, {}, { status: 'out', life: 0, energy: 5 }]],
    ['blackout', [{}, {}, {}]],
    ['scandal', [{ fame: 4 }, {}, {}]],
  ] as Array<[KaijuCardId, Array<Partial<KaijuPlayer>>]>)('cannot be wasted: %s', (card, players) => {
    const s = shopFor(card, players);
    expect(act(s, 'p1', { type: 'buy', turn: 1, offerNo: s.offerNo, card })).toMatchObject({ state: s, error: { zh: '这张牌现在用不上' } });
  });

  it('land in the city and push the other one out', () => {
    const { state } = buy(shopFor('airdrop', crowd), 'airdrop');
    expect(state.players.map((p) => p.place)).toEqual(['city', null, null, null]);
    expect(player(state, 'p1').fame).toBe(1);
  });

  it('give one more turn, which does not count as holding the city', () => {
    const s = buy(shopFor('encore', [{ place: 'city' }, {}, {}]), 'encore').state;
    const next = act(s, 'p1', { type: 'done', turn: 1 }).state;
    expect(next).toMatchObject({ phase: 'ready', activeId: 'p1', turn: 2, round: 1, encore: false });
    expect(player(next, 'p1').fame).toBe(0);
  });

  it('change the dice for as long as they are held', () => {
    const ready = (cards: KaijuCardId[]) => {
      const s = table([{ cards, energy: 0, place: 'city', life: 6 }, {}, {}], '', { activeId: 'p3', phase: 'shop' });
      return act(s, 'p3', { type: 'done', turn: 1 }).state;
    };
    expect(ready(['spring_legs']).rollsLeft).toBe(4);
    const twoHeads = ready(['second_head']);
    expect(act(twoHeads, 'p1', { type: 'roll', turn: 2, roll: 0, keep: [] }).state.dice).toHaveLength(7);
    const holder = player(ready(['landlord', 'eel_tail', 'night_nurse']), 'p1');
    expect(holder).toMatchObject({ fame: 4, energy: 1, life: 7 });
  });

  it('count while fighting', () => {
    const attack = (mine: KaijuCardId[], theirs: KaijuCardId[], roll = '1122cc') =>
      act(table([{ cards: mine }, { place: 'city', cards: theirs, energy: 3 }, {}], roll), 'p1', { type: 'stop', turn: 1, roll: 1 }).state;
    expect(player(attack(['whetstone'], []), 'p2').life).toBe(7);
    expect(player(attack([], ['iron_scales']), 'p2').life).toBe(8);
    expect(player(attack([], ['iron_scales'], '11223c'), 'p2').life).toBe(10);
    expect(player(attack([], ['back_spikes']), 'p1').life).toBe(9);
    expect(player(attack(['fan_club', 'sticky_paws'], []), 'p1')).toMatchObject({ fame: 1, energy: 1 });
    expect(player(attack(['selfie_stick'], [], '1112cc'), 'p1').fame).toBe(4);
    const healed = stop(table([{ place: 'city', life: 5, cards: ['city_clinic'] }, {}, {}], '1122hh')).state;
    expect(player(healed, 'p1').life).toBe(7);
    const slipped = flee(stop(table([{}, { place: 'city', cards: ['banana_peel'] }, {}], '1122cc')).state, 'p2', true).state;
    expect(player(slipped, 'p1')).toMatchObject({ life: 8, place: 'city' });
  });

  it('save from one knockout', () => {
    const { state, beats } = stop(table([{}, { place: 'city', life: 1, fame: 9, cards: ['spare_egg'] }, {}], '1122cc'));
    expect(beats).toEqual(['claws', 'card']);
    expect(state.phase).toBe('flee');
    expect(player(state, 'p2')).toMatchObject({ life: 4, fame: 9, place: 'city', cards: [] });
    expect(state.discard).toContain('spare_egg');
  });

  it('are cheaper for regular customers', () => {
    const s = shopFor('front_page', [{ cards: ['regular'] }, {}, {}]);
    expect(player(buy(s, 'front_page').state, 'p1').energy).toBe(8);
  });

  it('raise the maximum of life', () => {
    expect(player(buy(shopFor('big_belly', [{ life: 10 }, {}, {}]), 'big_belly').state, 'p1')).toMatchObject({ life: 12, maxLife: 12 });
  });
});

describe('the end of a match', () => {
  it('comes with twenty-five fame, and only for a monster that is standing', () => {
    const won = act(table([{ fame: 23 }, { place: 'city', fame: 12 }, { fame: 12, life: 3 }], '3333hb'), 'p1', { type: 'stop', turn: 1, roll: 1 }).state;
    const end = timeOut(won);
    expect(end.state).toMatchObject({ phase: 'game_over', ending: 'fame', phaseDeadline: undefined });
    expect(end.state.rankings).toEqual([
      { playerId: 'p1', place: 1, points: 2 },
      { playerId: 'p2', place: 2, points: 1 },
      { playerId: 'p3', place: 3, points: 0 },
    ]);
    expect(end.scoreDeltas).toEqual({ p1: 2, p2: 1 });
    // The fan club would give the last point, but the spikes are faster.
    const fell = stop(table([{ fame: 24, life: 1, cards: ['fan_club'] }, { place: 'city', cards: ['back_spikes'] }, {}], '1122cc')).state;
    expect(fell.phase).not.toBe('game_over');
    expect(player(fell, 'p1')).toMatchObject({ status: 'down', fame: 20 });
  });

  it('comes at dawn after round twelve; fame, then life, decides, and the rest is shared', () => {
    const s = table([{ fame: 5 }, { fame: 9, life: 4 }, { fame: 9, life: 7 }, { fame: 9, life: 7 }, { fame: 1 }], '', {
      phase: 'shop',
      activeId: 'p5',
      round: 12,
    });
    const end = act(s, 'p5', { type: 'done', turn: 1 });
    expect(end.state).toMatchObject({ phase: 'game_over', ending: 'dawn' });
    expect(end.state.rankings).toEqual([
      { playerId: 'p3', place: 1, points: 3 },
      { playerId: 'p4', place: 1, points: 3 },
      { playerId: 'p2', place: 3, points: 1 },
      { playerId: 'p1', place: 4, points: 0 },
      { playerId: 'p5', place: 5, points: 0 },
    ]);
  });
});

describe('the announcer', () => {
  it('warns once when somebody comes close, and never swallows the warning', () => {
    // The first knockout has its own line in the same moment, so the warning follows with the next step.
    let step: ReturnType<typeof timeOut> = act(table([{ fame: 18 }, { place: 'city', life: 2 }, {}], '1122cc'), 'p1', { type: 'stop', turn: 1, roll: 1 });
    const lines: Array<string | undefined> = [];
    while (step.state.phase === 'resolve') lines.push((step = timeOut(step.state)).voiceClip);
    expect(lines.filter(Boolean)).toEqual(['kaiju_knockout', 'kaiju_close']);
  });
});

describe('running out of time', () => {
  it('rolls, then counts the dice on the table, and says so', () => {
    let s = timeOut(game.createInitialState(makeSeats(3), game.defaultOptions).state).state;
    // Being slow to roll costs nothing: the dice still get the whole clock.
    s = timeOut(s).state;
    expect(s).toMatchObject({ phase: 'rolling', timedOut: false });
    const landed = s.phaseDeadline!;
    s = timeOut(s).state;
    expect(s.phaseDeadline! - landed).toBe(25_000);
    s = timeOut(s).state;
    expect(s).toMatchObject({ phase: 'resolve', timedOut: true, rollsMade: 1, awayIds: [s.activeId] });
  });

  it('hurries somebody who has let the clock run out, until the next tap', () => {
    const s = table([{}, {}, {}], '112233', { phase: 'rolling', awayIds: ['p1'], phaseDeadline: NOW });
    const hurried = timeOut(s).state;
    expect(hurried.phaseDeadline).toBe(NOW + 6_000);
    vi.setSystemTime(NOW + 5_000);
    const back = act(hurried, 'p1', { type: 'keep', turn: 1, roll: 1, keep: [2] }).state;
    expect(back).toMatchObject({ kept: [2], awayIds: [], phaseDeadline: NOW + 30_000 });
    // Tapping more does not buy more time.
    vi.setSystemTime(NOW + 9_000);
    expect(act(back, 'p1', { type: 'keep', turn: 1, roll: 1, keep: [] }).state.phaseDeadline).toBe(NOW + 30_000);
  });

  it('gives a player who comes back the whole clock again', () => {
    const s = table([{}, {}, {}], '112233', { awayIds: ['p1'], timedOut: true });
    const back = act(s, 'p1', { type: 'roll', turn: 1, roll: 1, keep: [0] }).state;
    expect(back).toMatchObject({ awayIds: [], timedOut: false });
    expect(timeOut(back).state.phaseDeadline).toBe(back.phaseDeadline! + 25_000);
  });

  it('stands firm in the city, unless little life is left', () => {
    const asked = (life: number) => stop(table([{}, {}, { place: 'city', life }], '1122cc')).state;
    expect(settle(timeOut(asked(6)).state).state.players[2]).toMatchObject({ place: 'city', life: 4 });
    expect(settle(timeOut(asked(5)).state).state.players[2]).toMatchObject({ place: null, life: 3 });
    expect(timeOut(asked(5)).state.beat).toMatchObject({ kind: 'flight', fledIds: ['p3'], lateIds: ['p3'] });
    expect(act(asked(5), 'p3', { type: 'flee', turn: 1, flee: false }).state.beat).toMatchObject({ stayedIds: ['p3'], lateIds: [] });
  });

  it('buys nothing', () => {
    const next = timeOut(shopFor('movie', [{}, {}, {}])).state;
    expect(next).toMatchObject({ phase: 'ready', activeId: 'p2' });
    expect(player(next, 'p1').energy).toBe(10);
  });

  it('lets the host skip from the beginning to the end', () => {
    let { state } = game.createInitialState(makeSeats(4), game.defaultOptions);
    for (let i = 0; i < 1_000 && state.phase !== 'game_over'; i++) state = game.forceSkipCurrent(state, makeSeats(4)).state;
    expect(state.phase).toBe('game_over');
    expect(game.forceSkipCurrent(state, makeSeats(4)).state).toBe(state);
  });
});

describe('the AI players', () => {
  it('leave the choice of a monster to the people first', () => {
    const { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    const seats = makeSeats(3).map((seat) => ({ ...seat, isBot: seat.id !== 'p1' }));
    expect(game.computeBotAction(state, 'p2', seats)).toBeNull();
    const chosen = act(state, 'p1', { type: 'choose', monster: 'bunny' }).state;
    expect(game.computeBotAction(chosen, 'p2', seats)).toMatchObject({ type: 'choose' });
  });

  it('keep the dice that are worth the most, and stop when nothing can get better', () => {
    // Only threes count, and only from three on.
    const threes = (counts: readonly number[]) => (counts[2] >= 3 ? counts[2] : 0);
    expect(chooseKeep(dice('313c3b'), 2, threes)).toEqual([0, 2, 4]);
    expect(chooseKeep(dice('333333'), 2, threes)).toHaveLength(6);
    // One roll left: a pair of threes is better than anything else to build on.
    expect(chooseKeep(dice('33112c'), 1, threes)).toEqual([0, 1]);
  });

  it('hold on to the claw that wins the match', () => {
    const s = table([{ fame: 23 }, { place: 'city', life: 1 }, {}], '1112cb');
    const move = game.computeBotAction(s, 'p1', seatsOf(s))!;
    expect(move.type === 'stop' || (move.type === 'roll' && move.keep.includes(4))).toBe(true);
  });
});

/** Frozen all the way down: a state that is changed in place throws. */
function freeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

const CARD_COUNT = Object.keys(KAIJU_CARDS).length;

function checkState(s: KaijuState) {
  freeze(s);
  const taken = s.players.map((p) => p.place).filter((place) => place !== null);
  expect(new Set(taken).size).toBe(taken.length);
  if (!kaijuHarbourOpen(s.players)) expect(taken).not.toContain('harbour');
  const broken = s.players.filter((p) => {
    if (p.life < 0 || p.life > p.maxLife || p.energy < 0 || p.fame < 0) return true;
    return p.status === 'up' ? p.life === 0 && s.phase !== 'resolve' : p.life !== 0 || p.place !== null;
  });
  expect(broken).toEqual([]);
  const cards = [...s.deck, ...s.discard, ...s.offer, ...s.players.flatMap((p) => p.cards)];
  expect([cards.length, new Set(cards).size]).toEqual([CARD_COUNT, CARD_COUNT]);
  expect(s.offer).toHaveLength(3);
  expect(s.phaseDeadline === undefined).toBe(s.phase === 'game_over');
  expect(s.dice.every((d) => KAIJU_FACES.includes(d))).toBe(true);
  const shown = game.projectPublic(s);
  if (s.phase === 'rolling') expect(shown.dice.filter((d) => d !== null)).toHaveLength(s.kept.length);
}

/** The same state with everything different that nobody at the table can know. */
const withOtherSecrets = (s: KaijuState): KaijuState => ({
  ...s,
  deck: [...s.deck].reverse(),
  dice: s.dice.map((face, i) => (s.phase === 'rolling' && !s.kept.includes(i) ? (face === 'claw' ? 'heart' : 'claw') : face)),
  flight: s.flight && {
    ...s.flight,
    answers: Object.fromEntries(Object.entries(s.flight.answers).map(([id, answer]) => [id, !answer])),
  },
});

/** Everything that leaves the engine without a tap: screens, clocks, and what the AI players do and how fast. */
function visible(s: KaijuState) {
  const restore = seedRandom(1);
  const seats = seatsOf(s);
  const shown = {
    screen: game.projectPublic(s),
    phones: seats.map(({ id }) => game.projectPrivate(s, id)),
    bots: seats.map(({ id }) => game.computeBotAction(s, id, seats)),
    pace: game.botPaceMs!(s),
  };
  restore();
  return shown;
}

describe('secrets', () => {
  it.each([3, 5, 6])('show in nothing that %i players see, nor in what the AI players do', (players) => {
    const compared = new Set<string>();
    simulate(game, {
      players,
      seed: 11,
      onStep: (s) => {
        if (s.phase === 'game_over') return;
        compared.add(s.phase);
        expect(visible(withOtherSecrets(s))).toEqual(visible(s));
      },
    });
    expect([...compared]).toEqual(expect.arrayContaining(['ready', 'rolling', 'decide', 'landed', 'resolve', 'flee', 'shop']));
  });
});

describe('whole matches', () => {
  it.each([3, 4, 5, 6])('end properly with %i AI players', (players) => {
    for (const afterKnockout of ['comeback', 'out'] as const) {
      for (let seed = 1; seed <= 3; seed++) {
        const { state, scores } = simulate(game, { players, seed, options: { afterKnockout }, onStep: checkState });
        const { rankings, ending } = state;
        expect(rankings).toHaveLength(players);
        const best = state.players.find((p) => p.playerId === rankings![0].playerId)!;
        if (ending === 'fame') expect(best.fame).toBeGreaterThanOrEqual(25);
        if (ending === 'last') expect(state.players.filter((p) => p.status === 'up')).toEqual([best]);
        if (ending === 'dawn') expect(state.round).toBe(12);
        for (const { playerId, points } of rankings!) expect(scores[playerId] ?? 0).toBe(points);
      }
    }
  });

  it('go on when two of five never touch their phones', () => {
    const { state, ms } = simulate(game, { players: 5, seed: 3, absent: ['p2', 'p4'], onStep: checkState });
    expect(state.phase).toBe('game_over');
    expect(ms).toBeLessThan(45 * 60_000);
  });

  it('survive any order of valid and invalid taps', () => {
    const { state: first } = game.createInitialState(makeSeats(5), game.defaultOptions);
    let s = first;
    const cards = Object.keys(KAIJU_CARDS) as KaijuCardId[];
    for (let i = 0; i < 6_000 && s.phase !== 'game_over'; i++) {
      const turn = s.turn - (randomInt(5) === 0 ? 1 : 0);
      const at = { turn, roll: s.rollsMade, offerNo: s.offerNo };
      const keep = Array.from({ length: randomInt(7) }, () => randomInt(8));
      const taps: KaijuAction[] = [
        { type: 'choose', monster: KAIJU_MONSTERS[randomInt(6)] },
        { type: 'keep', ...at, keep },
        { type: 'roll', ...at, keep },
        { type: 'stop', ...at },
        { type: 'flee', turn, flee: randomInt(2) === 0 },
        { type: 'buy', ...at, card: randomInt(3) ? s.offer[randomInt(3)] : cards[randomInt(cards.length)] },
        { type: 'sweep', ...at },
        { type: 'done', turn },
        { type: 'nonsense' } as unknown as KaijuAction,
      ];
      const before = s;
      const next = act(s, `p${1 + randomInt(6)}`, taps[randomInt(taps.length)]);
      if (next.error) expect(next.state).toBe(before);
      s = next.state;
      if (randomInt(12) === 0 && s.phaseDeadline) s = timeOut(s).state;
      checkState(s);
    }
    expect(s.phase).toBe('game_over');
  });
});
