import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { intrigueGame as game, type IntrigueState } from '../src/server/games/intrigue.js';
import { seedRandom, shuffle } from '../src/server/lib/random.js';
import {
  INTRIGUE_ROLES,
  type IntrigueAction,
  type IntrigueMove,
  type IntrigueRole,
} from '../src/shared/types/intrigue.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const NOW = 1_700_000_000_000;
const ALL_CARDS = INTRIGUE_ROLES.flatMap((role) => [role, role, role]);
let restoreRandom: () => void;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  restoreRandom = seedRandom(7);
});
afterEach(() => {
  vi.useRealTimers();
  restoreRandom();
});

const [T, A, F, E, B]: IntrigueRole[] = ['treasurer', 'assassin', 'thief', 'envoy', 'bodyguard'];

/** p1 to move; everybody holds exactly these cards and coins. An empty hand is a player who is out. */
function table(hands: IntrigueRole[][], coins: number[] = [], over: Partial<IntrigueState> = {}): IntrigueState {
  const { state } = game.createInitialState(makeSeats(hands.length), game.defaultOptions);
  const deck = [...ALL_CARDS];
  const take = (role: IntrigueRole) => deck.splice(deck.indexOf(role), 1)[0];
  const players = Object.fromEntries(
    hands.map((hand, i) => {
      const lost = Array.from({ length: 2 - hand.length }, () => take(deck.find((r) => !hands.flat().includes(r))!));
      return [
        `p${i + 1}`,
        {
          ...state.players[`p${i + 1}`],
          hand: hand.map(take),
          open: lost,
          coins: coins[i] ?? 2,
          ...(hand.length === 0 && { place: hands.length }),
        },
      ];
    }),
  );
  return { ...state, phase: 'turn', players, deck, currentPlayerId: 'p1', turn: 1, step: 10, phaseDeadline: NOW + 30_000, ...over };
}

type Sent = IntrigueAction extends infer Each ? (Each extends { step: number } ? Omit<Each, 'step'> : Each) : never;
const send = (state: IntrigueState, id: string, action: Sent) =>
  game.applyAction(state, id, { step: state.step, ...action } as IntrigueAction, makeSeats(state.seatOrder.length));
/** For moves that have to be accepted. */
const act = (state: IntrigueState, id: string, action: Sent) => {
  const result = send(state, id, action);
  expect(result.error).toBeUndefined();
  expect(result.state).not.toBe(state);
  return result.state;
};
const move = (state: IntrigueState, name: IntrigueMove, targetId?: string) =>
  act(state, state.currentPlayerId, { type: 'move', move: name, ...(targetId && { targetId }) });
const clock = (state: IntrigueState) => game.onTick!(state, state.phaseDeadline!, makeSeats(state.seatOrder.length))!.state;
const allPass = (state: IntrigueState) =>
  state.window!.askedIds.reduce((s, id) => (s.window ? act(s, id, { type: 'pass' }) : s), state);
/** A challenge, its answer, and on to whatever has to be decided next. */
const challenge = (state: IntrigueState, id: string) => clock(clock(act(state, id, { type: 'challenge' })));
const coinsOf = (state: IntrigueState) => state.seatOrder.map((id) => state.players[id].coins);
const cardsOf = (state: IntrigueState) => state.seatOrder.map((id) => state.players[id].hand.length);
const everyCard = (state: IntrigueState) =>
  [...state.deck, ...state.drawn, ...state.seatOrder.flatMap((id) => [...state.players[id].hand, ...state.players[id].open])].sort();

describe('the deal', () => {
  it.each([3, 4, 5, 6])('gives %i players two cards and two coins each', (players) => {
    const { state } = game.createInitialState(makeSeats(players), game.defaultOptions);
    expect(cardsOf(state)).toEqual(Array(players).fill(2));
    expect(coinsOf(state)).toEqual(Array(players).fill(2));
    expect(everyCard(state)).toEqual([...ALL_CARDS].sort());
  });

  it('starts when everybody has looked, or when the time is up', () => {
    const { state } = game.createInitialState(makeSeats(3), game.defaultOptions);
    let s = send(state, 'p1', { type: 'ready' }).state;
    s = send(s, 'p1', { type: 'ready' }).state;
    expect(game.projectPublic(s).readyIds).toEqual(['p1']);
    s = send(send(s, 'p2', { type: 'ready' }).state, 'p3', { type: 'ready' }).state;
    expect(s).toMatchObject({ phase: 'turn', turn: 1 });
    expect(clock(state)).toMatchObject({ phase: 'turn', turn: 1 });
  });
});

describe('moves that nobody has to believe', () => {
  const hands = [[T, A], [F, E], [B, B]];

  it('pays wages at once and passes the turn on', () => {
    const s = move(table(hands), 'wages');
    expect(s.phase).toBe('outcome');
    expect(coinsOf(s)).toEqual([3, 2, 2]);
    expect(clock(s)).toMatchObject({ phase: 'turn', turn: 2, currentPlayerId: 'p2' });
  });

  it('gives aid when nobody claims the treasurer, and nothing when somebody does', () => {
    const asked = move(table(hands), 'aid');
    expect(asked.window).toMatchObject({ mayChallenge: false, mayBlockIds: ['p2', 'p3'], blockRoles: [T] });
    expect(send(asked, 'p2', { type: 'challenge' }).error).toBeDefined();
    expect(coinsOf(allPass(asked))).toEqual([4, 2, 2]);
    const blocked = allPass(act(asked, 'p3', { type: 'block', role: T }));
    expect(blocked.play!.result).toBe('blocked');
    expect(coinsOf(blocked)).toEqual([2, 2, 2]);
  });

  it('banishes for seven coins without asking anybody', () => {
    const s = move(table(hands, [7, 2, 2]), 'banish', 'p2');
    expect(s).toMatchObject({ phase: 'lose_card', losing: { playerId: 'p2', reason: 'banish' } });
    expect(coinsOf(s)).toEqual([0, 2, 2]);
    const lost = act(s, 'p2', { type: 'lose', card: 1 });
    expect(lost.players.p2).toMatchObject({ hand: [F], open: [E] });
  });

  it('allows nothing but a banishment with ten coins', () => {
    const s = table(hands, [10, 2, 2]);
    expect(send(s, 'p1', { type: 'move', move: 'wages' }).error?.zh).toContain('必须放逐');
    expect(send(s, 'p1', { type: 'move', move: 'banish', targetId: 'p3' }).error).toBeUndefined();
  });

  it('refuses moves that cost too much or have no valid target', () => {
    const s = table([[T, A], [F, E], [], [B, B]], [2, 0, 0, 2]);
    for (const [name, targetId] of [['banish', 'p2'], ['assassin', 'p2'], ['thief', 'p2'], ['thief', 'p1'], ['thief', 'p3'], ['thief', undefined]] as const) {
      const refused = send(s, 'p1', { type: 'move', move: name, targetId });
      expect(refused.error, name).toBeDefined();
      expect(refused.state).toBe(s);
    }
    expect(send(s, 'p1', { type: 'move', move: 'thief', targetId: 'p4' }).error).toBeUndefined();
  });
});

describe('claims nobody objects to', () => {
  const liars = [[B, B], [F, E], [T, A]];

  it('come true whether the card is there or not', () => {
    expect(coinsOf(allPass(move(table(liars), 'treasurer')))).toEqual([5, 2, 2]);
    expect(coinsOf(allPass(move(table(liars), 'thief', 'p3')))).toEqual([4, 2, 0]);
    expect(allPass(move(table(liars, [3]), 'assassin', 'p2'))).toMatchObject({
      phase: 'lose_card',
      losing: { playerId: 'p2', reason: 'assassin' },
    });
  });

  it('let a thief take only what is there', () => {
    const s = allPass(move(table(liars, [2, 1, 2]), 'thief', 'p2'));
    expect(coinsOf(s)).toEqual([3, 0, 2]);
    expect(s.play).toMatchObject({ result: 'done', coins: 1 });
  });

  it('let the envoy swap cards, and keep as many as before', () => {
    const s = allPass(move(table(liars), 'envoy'));
    expect(s.phase).toBe('exchange');
    const { hand, drawn } = game.projectPrivate(s, 'p1');
    expect(drawn).toHaveLength(2);
    expect(game.projectPrivate(s, 'p2').drawn).toEqual([]);
    for (const cards of [[0], [0, 1, 2], [1, 1], [0, 4], [-1, 0], [0.5, 1], ['0', 1], 'no', null, undefined]) {
      expect(send(s, 'p1', { type: 'keep', cards: cards as number[] }).error, String(cards)).toBeDefined();
    }
    expect(send(s, 'p2', { type: 'keep', cards: [0, 1] }).error).toBeDefined();
    const kept = act(s, 'p1', { type: 'keep', cards: [3, 0] });
    expect(kept.players.p1.hand).toEqual([drawn[1], hand[0]]);
    expect(everyCard(kept)).toEqual(everyCard(s));
    expect(clock(s).players.p1.hand).toEqual(hand);
  });

  it('let an envoy with one card keep any one of three', () => {
    const s = allPass(move(table([[B], [F, E], [T, A]]), 'envoy'));
    const { drawn } = game.projectPrivate(s, 'p1');
    expect(send(s, 'p1', { type: 'keep', cards: [0, 1] }).error).toBeDefined();
    expect(act(s, 'p1', { type: 'keep', cards: [2] }).players.p1.hand).toEqual([drawn[1]]);
  });
});

describe('challenges', () => {
  it('cost the challenger a card when the claim was true, and swap the shown one', () => {
    const start = table([[T, B], [F, E], [A, A]]);
    const s = challenge(move(start, 'treasurer'), 'p3');
    expect(s).toMatchObject({ phase: 'lose_card', losing: { playerId: 'p3', reason: 'wrong_challenge' } });
    expect(s.players.p1.hand).toHaveLength(2);
    expect(s.players.p1.hand[1]).toBe(B);
    expect(everyCard(s)).toEqual(everyCard(start));
    const after = clock(act(s, 'p3', { type: 'lose', card: 0 }));
    expect(after).toMatchObject({ phase: 'outcome', play: { result: 'done', coins: 3 } });
    expect(coinsOf(after)).toEqual([5, 2, 2]);
    expect(cardsOf(after)).toEqual([2, 2, 1]);
  });

  it('cost the liar a card, call the move off and give the price back', () => {
    const s = challenge(move(table([[T, B], [F, E], [A, A]], [3]), 'assassin', 'p2'), 'p3');
    expect(s).toMatchObject({ losing: { playerId: 'p1', reason: 'exposed' }, play: { result: 'exposed' } });
    expect(coinsOf(s)).toEqual([3, 2, 2]);
    const next = clock(act(s, 'p1', { type: 'lose', card: 0 }));
    expect(next).toMatchObject({ phase: 'turn', currentPlayerId: 'p2' });
    expect(cardsOf(next)).toEqual([1, 2, 2]);
  });

  it('do not show the answer before its time', () => {
    const { state: s, sfx } = send(move(table([[T, B], [F, E], [A, A]]), 'treasurer'), 'p2', { type: 'challenge' });
    expect(s.phase).toBe('challenge');
    expect(game.projectPublic(s).play!.challenges).toEqual([{ challengerId: 'p2', accusedId: 'p1', role: T, on: 'move' }]);
    const lie = send(move(table([[B, B], [F, E], [A, A]]), 'treasurer'), 'p2', { type: 'challenge' });
    expect(game.projectPublic(lie.state)).toEqual(game.projectPublic(s));
    expect(lie.sfx).toBe(sfx);
    expect(clock(s).play!.challenges[0].truthful).toBe(true);
  });

  it('leave the target a chance to block after a failed challenge, even if they had passed', () => {
    let s = act(move(table([[F, B], [T, E], [A, A]]), 'thief', 'p2'), 'p2', { type: 'pass' });
    s = clock(act(challenge(s, 'p3'), 'p3', { type: 'lose', card: 0 }));
    expect(s).toMatchObject({ phase: 'last_word', window: { askedIds: ['p2'], mayChallenge: false, blockRoles: [F, E] } });
    expect(send(s, 'p3', { type: 'pass' }).error).toBeDefined();
    expect(coinsOf(act(s, 'p2', { type: 'pass' }))).toEqual([4, 0, 2]);
    expect(coinsOf(allPass(act(s, 'p2', { type: 'block', role: E })))).toEqual([2, 2, 2]);
  });

  it('can cost the target both cards: the wrong challenge, then the assassin', () => {
    const s = challenge(move(table([[A, B], [T, E], [F, F]], [3]), 'assassin', 'p2'), 'p2');
    const asked = clock(act(s, 'p2', { type: 'lose', card: 0 }));
    const lost = act(asked, 'p2', { type: 'pass' });
    expect(lost).toMatchObject({ phase: 'card_lost', play: { losses: [{ reason: 'wrong_challenge' }, { reason: 'assassin', out: true }] } });
    expect(lost.players.p2).toMatchObject({ coins: 0, place: 3 });
  });

  it('let the assassin’s money go when the target is already out', () => {
    const s = challenge(move(table([[A, B], [T], [F, F]], [3]), 'assassin', 'p2'), 'p2');
    expect(s.play!.losses).toMatchObject([{ playerId: 'p2', reason: 'wrong_challenge', out: true }]);
    expect(clock(s)).toMatchObject({ phase: 'outcome', play: { result: 'done' } });
    expect(coinsOf(s)).toEqual([0, 0, 2]);
  });
});

describe('a turn that ends early', () => {
  it('goes on with the next player when the one to move is caught with the last card', () => {
    const s = challenge(move(table([[B], [F, E], [A, A]], [4, 2, 2]), 'treasurer'), 'p2');
    expect(s).toMatchObject({ phase: 'card_lost', play: { result: 'exposed', losses: [{ playerId: 'p1', out: true }] } });
    expect(s.players.p1).toMatchObject({ coins: 0, place: 3 });
    expect(clock(s)).toMatchObject({ phase: 'turn', turn: 2, currentPlayerId: 'p2' });
  });

  it('ends the match at once when a wrong challenge costs the last opponent the last card', () => {
    const s = challenge(move(table([[T], [F], []]), 'treasurer'), 'p2');
    expect(clock(s)).toMatchObject({ phase: 'game_over', rankings: [{ playerId: 'p1', place: 1 }, { playerId: 'p2', place: 2 }, { playerId: 'p3', place: 3 }] });
  });

  it('gives a thief nothing when the target went out over the block', () => {
    const blocked = act(move(table([[F, B], [T], [A, A]], [2, 5, 2]), 'thief', 'p2'), 'p2', { type: 'block', role: E });
    const s = clock(challenge(blocked, 'p3'));
    expect(s).toMatchObject({ phase: 'outcome', play: { result: 'done', coins: 0 } });
    expect(coinsOf(s)).toEqual([2, 0, 2]);
  });
});

describe('the options', () => {
  const started = (options: object) => {
    const { state } = game.createInitialState(makeSeats(3), { ...game.defaultOptions, ...options });
    return clock(state);
  };
  const time = (state: IntrigueState) => state.phaseDeadline! - Date.now();

  it.each([20, 30, 45])('give %i seconds for a turn', (turnSeconds) => {
    const s = started({ turnSeconds });
    expect(s.phaseDeadline! - NOW).toBe(25_000 + turnSeconds * 1_000);
  });

  it.each([8, 12, 20])('give %i seconds to object to a move and to a block', (objectionSeconds) => {
    const asked = move(started({ objectionSeconds }), 'aid');
    expect(time(asked)).toBe(objectionSeconds * 1_000);
    const [blocker] = asked.window!.askedIds;
    expect(time(act(asked, blocker, { type: 'block', role: T }))).toBe(objectionSeconds * 1_000);
  });
});

describe('blocks', () => {
  const stab = (hands: IntrigueRole[][]) => move(table(hands, [3]), 'assassin', 'p2');

  it('are up to the target, with a role that fits', () => {
    const s = stab([[A, B], [T, E], [B, F]]);
    expect(send(s, 'p3', { type: 'block', role: B }).error).toBeDefined();
    expect(send(s, 'p2', { type: 'block', role: T }).error).toBeDefined();
    expect(act(s, 'p2', { type: 'block', role: B })).toMatchObject({ phase: 'block', window: { askedIds: ['p3', 'p1'] } });
  });

  it('stop an assassin, who has paid all the same', () => {
    const s = allPass(act(stab([[A, B], [B, E], [T, F]]), 'p2', { type: 'block', role: B }));
    expect(s.play!.result).toBe('blocked');
    expect(coinsOf(s)).toEqual([0, 2, 2]);
    expect(cardsOf(s)).toEqual([2, 2, 2]);
  });

  it('stand when a challenge to them fails', () => {
    let s = challenge(act(stab([[A, B], [B, E], [T, F]]), 'p2', { type: 'block', role: B }), 'p1');
    expect(s.losing).toEqual({ playerId: 'p1', reason: 'wrong_challenge' });
    s = clock(act(s, 'p1', { type: 'lose', card: 0 }));
    expect(s).toMatchObject({ phase: 'outcome', play: { result: 'blocked' } });
    expect(cardsOf(s)).toEqual([1, 2, 2]);
  });

  it('cost a liar both cards against an assassin', () => {
    let s = challenge(act(stab([[A, B], [T, E], [T, F]]), 'p2', { type: 'block', role: B }), 'p3');
    expect(s.losing).toEqual({ playerId: 'p2', reason: 'exposed' });
    s = clock(act(s, 'p2', { type: 'lose', card: 0 }));
    expect(s.play!.losses.map((l) => l.reason)).toEqual(['exposed', 'assassin']);
    expect(s.players.p2.place).toBe(3);
  });

  it('let the aid through when the treasurer was a lie', () => {
    let s = challenge(act(move(table([[A, B], [B, E], [T, F]]), 'aid'), 'p2', { type: 'block', role: T }), 'p1');
    s = clock(act(s, 'p2', { type: 'lose', card: 0 }));
    expect(coinsOf(s)).toEqual([4, 2, 2]);
  });
});

describe('what the table remembers', () => {
  it('notes claims, marks the ones that were lies, and forgets them with the cards', () => {
    let s = allPass(move(table([[T, B], [F, E], [A, A]], [2, 3]), 'treasurer'));
    expect(s.players.p1.claims).toEqual([{ role: T, exposed: false }]);
    s = challenge(move(clock(s), 'assassin', 'p1'), 'p1');
    expect(s.players.p2.claims).toEqual([{ role: A, exposed: true }]);
    s = clock(act(s, 'p2', { type: 'lose', card: 0 }));
    s = challenge(move({ ...s, currentPlayerId: 'p1' }, 'treasurer'), 'p3');
    expect(s.players.p1.claims).toEqual([]);
  });
});

describe('a player who has been caught', () => {
  /** p1 was caught without a treasurer and says it again a round later. */
  const caught = () => {
    const s = clock(act(challenge(move(table([[A, B], [F, E], [T, F], [E, T]]), 'treasurer'), 'p2'), 'p1', { type: 'lose', card: 0 }));
    return { ...s, currentPlayerId: 'p1' };
  };

  it('stays marked when they claim the same role again, until they get a new card', () => {
    const again = move(caught(), 'treasurer');
    expect(game.projectPublic(again).players.p1.claims).toEqual([{ role: T, exposed: true }]);
    const swapped = allPass(move(caught(), 'envoy'));
    expect(act(swapped, 'p1', { type: 'keep', cards: [0] }).players.p1.claims).toEqual([]);
  });

  it('does not fool an AI player with it, and an AI player does not try', () => {
    const again = move(caught(), 'treasurer');
    const answers = Array.from({ length: 40 }, () => game.computeBotAction(again, 'p4', [])!.type);
    expect(answers.filter((type) => type === 'challenge').length).toBeGreaterThan(20);
    const moves = Array.from({ length: 100 }, () => game.computeBotAction(caught(), 'p1', []));
    expect(moves).not.toContainEqual(expect.objectContaining({ move: 'treasurer' }));
  });
});

it('teaches an AI thief to leave somebody alone who has just stopped one', () => {
  const s = table([[F, A], [F, E], [B, T]], [1, 4, 4]);
  const log = [{ turn: 0, actorId: 'p1', move: F, targetId: 'p2', block: { playerId: 'p2', role: F }, challenges: [], losses: [], result: 'blocked' }];
  const players = { ...s.players, p2: { ...s.players.p2, claims: [{ role: F, exposed: false }] } };
  const after = { ...s, players, log } as IntrigueState;
  const goesFor = (state: IntrigueState, targetId: string) =>
    Array.from({ length: 200 }, () => game.computeBotAction(state, 'p1', [])).filter((a) => a?.type === 'move' && a.targetId === targetId).length;
  expect(goesFor(s, 'p2')).toBeGreaterThan(20);
  expect(goesFor(after, 'p2')).toBeLessThan(goesFor(after, 'p3') / 3);
});

describe('the clock', () => {
  const hands = [[T, A], [F, E], [B, B]];

  it('takes silence for consent', () => {
    expect(coinsOf(clock(move(table(hands), 'treasurer')))).toEqual([5, 2, 2]);
  });

  it('takes wages for somebody who does not move, and says so', () => {
    const s = clock(table(hands));
    expect(s.play).toMatchObject({ move: 'wages', timedOut: true });
    expect(coinsOf(s)).toEqual([3, 2, 2]);
  });

  it('banishes the richest when ten coins force it', () => {
    expect(clock(table(hands, [10, 3, 5])).losing).toEqual({ playerId: 'p3', reason: 'banish' });
    expect(clock(table(hands, [10, 3, 3])).losing!.playerId).toBe('p2');
    expect(clock(table([[T, A], [F], [B, B]], [10, 3, 3])).losing!.playerId).toBe('p3');
  });

  it('turns the card on the left for somebody who does not choose', () => {
    const s = clock(move(table(hands, [7]), 'banish', 'p2'));
    expect(s.players.p2.open).toEqual([F]);
    expect(s.play!.losses[0].timedOut).toBe(true);
  });
});

describe('taps that come twice, late or out of turn', () => {
  it('count once, and the first objection wins', () => {
    const asked = move(table([[T, A], [F, E], [B, B], [E, B]]), 'treasurer');
    const passed = act(asked, 'p2', { type: 'pass' });
    expect(send(passed, 'p2', { type: 'pass' })).toEqual({ state: passed });
    const called = act(passed, 'p2', { type: 'challenge' });
    const tooLate = game.applyAction(called, 'p3', { type: 'challenge', step: asked.step }, []);
    expect(tooLate).toEqual({ state: called });
  });

  it('do not move the next player', () => {
    const start = table([[T, A], [F, E], [B, B]]);
    const next = clock(move(start, 'wages'));
    expect(game.applyAction(next, 'p1', { type: 'move', move: 'wages', step: start.step }, [])).toEqual({ state: next });
    expect(send(next, 'p1', { type: 'move', move: 'wages' }).error).toBeDefined();
    expect(send(move(start, 'treasurer'), 'p1', { type: 'pass' }).error).toBeDefined();
  });
});

describe('going out', () => {
  /** p1 banishes p2, who has one card left. */
  const banished = (hands: IntrigueRole[][]) => move(table(hands, [7]), 'banish', 'p2');

  it('needs no choice for the last card', () => {
    expect(banished([[T, A], [F], [B, B]])).toMatchObject({ phase: 'card_lost', players: { p2: { open: [expect.anything(), F], place: 3 } } });
  });

  it('allows one bet within a round, and shows the cards only after it', () => {
    const s = banished([[T, A], [F], [B, B], [E, E]]);
    expect(game.projectPublic(s).players.p2.bet).toEqual({ lastTurn: 4 });
    expect(game.projectPrivate(s, 'p2').court).toBeNull();
    expect(send(s, 'p2', { type: 'bet', onId: 'p2' }).error).toBeDefined();
    expect(send(s, 'p3', { type: 'bet', onId: 'p1' }).error).toBeDefined();
    const placed = act(s, 'p2', { type: 'bet', onId: 'p1' });
    expect(send(placed, 'p2', { type: 'bet', onId: 'p3' })).toEqual({ state: placed });
    expect(game.projectPrivate(placed, 'p2').court).toEqual({ p1: [T, A], p2: [], p3: [B, B], p4: [E, E] });
    expect(game.projectPrivate(placed, 'p1').court).toBeNull();
    const late = { ...s, turn: 5 };
    expect(send(late, 'p2', { type: 'bet', onId: 'p1' }).error).toBeDefined();
    expect(game.projectPrivate(late, 'p2').court).not.toBeNull();
    const closed = { ...placed, options: { ...placed.options, outSeesAll: false } };
    expect(game.projectPrivate(closed, 'p2').court).toBeNull();
  });

  it('gives no bet to somebody whose place already scores', () => {
    const s = banished([[T, A], [F], [B, B], [], []]);
    expect(s.players.p2).toMatchObject({ place: 3 });
    expect(s.players.p2.bet).toBeUndefined();
  });

  it('pays 3, 2 and 1 with five players, and a won bet as much as the third place', () => {
    const s = table([[T, A], [F], [], [], []], [7]);
    const players = Object.fromEntries(
      s.seatOrder.map((id, i) => [id, { ...s.players[id], ...(i > 1 && { place: i + 1 }), ...(i > 2 && { bet: { lastTurn: 1, onId: 'p1' } }) }]),
    );
    const last = move({ ...s, players }, 'banish', 'p2');
    expect(game.onTick!(last, last.phaseDeadline!, [])!.scoreDeltas).toEqual({ p1: 3, p2: 2, p3: 1, p4: 1, p5: 1 });
  });

  it('ends the match with the last player, and pays places and bets', () => {
    const s = table([[T, A], [F], [], []], [7, 2, 0, 0], {});
    const players = {
      ...s.players,
      p3: { ...s.players.p3, place: 3, bet: { lastTurn: 3, onId: 'p1' } },
      p4: { ...s.players.p4, place: 4, bet: { lastTurn: 3, onId: 'p2' } },
    };
    const last = move({ ...s, players }, 'banish', 'p2');
    const end = game.onTick!(last, last.phaseDeadline!, [])!;
    expect(end.state.phase).toBe('game_over');
    expect(end.scoreDeltas).toEqual({ p1: 2, p2: 1, p3: 1 });
    const shown = game.projectPublic(end.state);
    expect(shown.rankings!.map((r) => [r.playerId, r.place, r.points])).toEqual([['p1', 1, 2], ['p2', 2, 1], ['p3', 3, 1], ['p4', 4, 0]]);
    expect(shown.hands!.p1).toEqual([T, A]);
    expect(send(end.state, 'p4', { type: 'bet', onId: 'p1' }).state).toBe(end.state);
  });
});

it('survives anything a phone may send', () => {
  const junk = [undefined, null, NaN, -1, 1.5, 99, '', '0', 'p9', '__proto__', 'constructor', {}, [], [NaN], true];
  const claim = move(table([[T, A], [F, E], [B, B]], [7]), 'thief', 'p2');
  const states = [
    game.createInitialState(makeSeats(3), game.defaultOptions).state,
    table([[T, A], [F, E], [B, B]], [7]),
    claim,
    act(claim, 'p2', { type: 'block', role: F }),
    move(table([[T, A], [F, E], [B, B]], [7]), 'banish', 'p2'),
    allPass(move(table([[T, A], [F, E], [B, B]]), 'envoy')),
    move(table([[T, A], [F], [B, B], [E, E]], [7]), 'banish', 'p2'),
  ];
  for (const state of states) {
    const before = structuredClone(state);
    for (const value of junk) {
      for (const [type, extra] of Object.entries({
        move: { move: value, targetId: value },
        block: { role: value },
        lose: { card: value },
        keep: { cards: value },
        bet: { onId: value },
        nonsense: {},
      })) {
        for (const id of ['p1', 'p2', 'p3', 'nobody', 'constructor']) {
          const result = game.applyAction(state, id, { type, step: state.step, ...extra } as unknown as IntrigueAction, []);
          expect(result.state, `${type} ${String(value)}`).toBe(state);
        }
      }
      for (const type of ['pass', 'challenge', 'move']) {
        if (typeof value === 'number' && value < state.step && value >= 0) continue;
        const result = game.applyAction(state, 'p2', { type, step: value } as unknown as IntrigueAction, []);
        expect(result.state).toBe(state);
      }
    }
    expect(state).toEqual(before);
  }
});

describe('whole matches', () => {
  const sorted = [...ALL_CARDS].sort();

  /** The same table with other cards face down: nobody must be able to tell the difference. */
  function redealt(state: IntrigueState): IntrigueState {
    const hidden = shuffle([...state.deck, ...state.seatOrder.flatMap((id) => state.players[id].hand)]);
    const players = Object.fromEntries(
      state.seatOrder.map((id) => [id, { ...state.players[id], hand: hidden.splice(0, state.players[id].hand.length), lies: 0 }]),
    );
    return { ...state, players, deck: hidden };
  }

  /** What the room hears and how long it lasts must not give a hand away either, whatever somebody does. */
  function checkObjections(state: IntrigueState) {
    if (!state.window || state.step % 5) return;
    const other = redealt(state);
    for (const id of state.window.askedIds) {
      for (const action of [{ type: 'pass' }, { type: 'challenge' }, ...state.window.blockRoles.map((role) => ({ type: 'block', role }))] as Sent[]) {
        const [a, b] = [send(state, id, action), send(other, id, action)];
        if (a.state.phase === 'card_lost') continue; // a last card was turned up: now everybody may see it
        expect({ ...b, state: game.projectPublic(b.state) }).toEqual({ ...a, state: game.projectPublic(a.state) });
      }
    }
  }

  function checkTable(state: IntrigueState) {
    checkObjections(state);
    expect(everyCard(state)).toEqual(sorted);
    for (const id of state.seatOrder) {
      const { coins, hand, open } = state.players[id];
      expect(coins).toBeGreaterThanOrEqual(0);
      expect(coins).toBeLessThanOrEqual(12);
      expect(hand.length + open.length).toBe(2);
    }
    if (state.phase === 'game_over') return;
    expect(game.projectPublic(redealt(state))).toEqual(game.projectPublic(state));
    expect(game.botPaceMs!(redealt(state))).toEqual(game.botPaceMs!(state));
  }

  it.each([3, 4, 5, 6])('come to an end with %i AI players', (players) => {
    for (let seed = 1; seed <= 12; seed++) {
      const { state, scores } = simulate(game, { players, seed, onStep: checkTable });
      expect(cardsOf(state).filter((n) => n > 0)).toHaveLength(1);
      expect(state.rankings!.map((r) => r.place)).toEqual(state.seatOrder.map((_, i) => i + 1));
      expect(scores).toEqual(Object.fromEntries(state.rankings!.filter((r) => r.points).map((r) => [r.playerId, r.points])));
      expect(state.rankings![0].points).toBe(players >= 5 ? 3 : 2);
    }
  });

  it.each([3, 6])('can be skipped from beginning to end by the host with %i players', (players) => {
    let { state } = game.createInitialState(makeSeats(players), game.defaultOptions);
    for (let i = 0; state.phase !== 'game_over'; i++) {
      expect(i).toBeLessThan(2_000);
      state = game.forceSkipCurrent(state, []).state;
    }
    expect(state.rankings).toHaveLength(players);
  });

  it('are carried by the clock when people put their phones down', () => {
    simulate(game, { players: 4, seed: 3, absent: ['p1', 'p2'], onStep: checkTable });
    simulate(game, { players: 3, seed: 4, absent: ['p1', 'p2', 'p3'], onStep: checkTable });
  });
});
