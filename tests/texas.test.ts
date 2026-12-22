import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handScore, nameHand, newDeck } from '../src/server/data/texasHands.js';
import type { GameStep, GameStepResult } from '../src/server/games/engine.js';
import { texasGame, type TexasState } from '../src/server/games/texas.js';
import { randomInt, seedRandom } from '../src/server/lib/random.js';
import { TEXAS_OPTIONS } from '../src/shared/options/texas.js';
import { compareEvaluatedHands, evaluateTexasHand } from '../src/shared/pokerEvaluator.js';
import type { PlayingCard, TexasOptions } from '../src/shared/types/texas.js';
import type { PlayerSeat } from '../src/shared/types.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const SUIT = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' } as const;
const RANK: Record<string, number> = { T: 10, J: 11, Q: 12, K: 13, A: 14 };
/** 'As Kd' */
const cards = (text: string): PlayingCard[] =>
  text.split(' ').map((c) => ({ rank: RANK[c[0]] ?? Number(c[0]), suit: SUIT[c[1] as keyof typeof SUIT] }));

const chipsOf = (s: TexasState) => s.players.reduce((n, p) => n + p.chips + p.committed, 0);
const boughtBy = (s: TexasState) => s.players.reduce((n, p) => n + p.totalBuyIn, 0);

/** Plays one table by hand. Every step is checked for lost chips. */
class Table {
  seats: PlayerSeat[];
  state: TexasState;
  last: GameStep<TexasState>;

  /** p1 has the button; everybody is a person unless said otherwise. */
  constructor(
    readonly stacks: number[],
    {
      options = {},
      hole = [],
      board,
    }: { options?: Partial<TexasOptions>; hole?: string[]; board?: string } = {},
  ) {
    this.seats = makeSeats(stacks.length).map((s) => ({ ...s, isBot: false }));
    const { state } = texasGame.createInitialState(this.seats, { ...texasGame.defaultOptions, ...options });
    // Sit down again with these stacks, as if the first hand had just ended.
    this.last = texasGame.forceSkipCurrent(
      {
        ...state,
        phase: 'showdown',
        activePlayerId: null,
        dealerIndex: stacks.length - 1,
        players: state.players.map((p, i) => ({
          ...p,
          chips: stacks[i],
          totalBuyIn: stacks[i],
          committed: 0,
          bet: 0,
          satOut: stacks[i] === 0,
        })),
      },
      this.seats,
    );
    this.state = this.last.state;
    this.state = {
      ...this.state,
      players: this.state.players.map((p, i) => (hole[i] ? { ...p, holeCards: cards(hole[i]) } : p)),
      deck: board ? cards(board).reverse() : this.state.deck,
    };
  }

  get pub() {
    return texasGame.projectPublic(this.state);
  }

  player(id: string) {
    return this.pub.players.find((p) => p.playerId === id)!;
  }

  priv(id: string) {
    return texasGame.projectPrivate(this.state, id);
  }

  take(step: GameStep<TexasState>) {
    expect(chipsOf(step.state)).toBe(boughtBy(step.state));
    this.last = step;
    this.state = step.state;
  }

  try(id: string, action: Record<string, unknown>): GameStepResult<TexasState> {
    const moment = { hand: this.state.handNumber, street: this.state.phase };
    return texasGame.applyAction(this.state, id, { ...moment, ...action } as never, this.seats);
  }

  do(id: string, type: string, more: Record<string, unknown> = {}) {
    const step = this.try(id, { type, ...more });
    expect(step.error).toBeUndefined();
    this.take(step);
    return this;
  }

  raise(id: string, amount: number) {
    return this.do(id, 'raise_to', { amount });
  }

  /** Let time pass until something happens, or until `ms` are over. */
  wait(ms: number) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      vi.setSystemTime(Date.now() + 250);
      const step = texasGame.onTick!(this.state, Date.now(), this.seats);
      if (step) this.take(step);
    }
    return this;
  }

  runOut() {
    for (let i = 0; i < 40 && !['showdown', 'game_over'].includes(this.state.phase); i++) {
      expect(this.state.activePlayerId).toBeNull();
      this.wait(1_000);
    }
    expect(this.state.phase).toBe('showdown');
    return this;
  }
}

let restore: () => void;
beforeEach(() => {
  restore = seedRandom(7);
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
});
afterEach(() => {
  restore();
  vi.useRealTimers();
});

describe('pots', () => {
  it('pays each pot to the best hand that paid for it, down to the last chip', () => {
    // p1 100, p2 400, p3 1000 all-in; p4 calls 100 and folds later.
    const t = new Table([100, 400, 1000, 1000], {
      hole: ['As Ad', 'Ks Kd', 'Qs Qd', '7c 2d'],
      board: '3h 4c 8s 9h Jd',
    });
    t.raise('p4', 100).do('p1', 'call').do('p2', 'all_in').do('p3', 'all_in').do('p4', 'fold').runOut();
    expect(t.state.results).toMatchObject([
      { amount: 400, winnerIds: ['p1'] },
      { amount: 600, winnerIds: ['p2'] },
    ]);
    expect(t.pub.players.map((p) => p.chips)).toEqual([400, 600, 600, 900]);
  });

  it('gives back what nobody matched before the hands are compared', () => {
    const t = new Table([2000, 300], { hole: ['7c 2d', 'As Ad'], board: '3h 4c 8s 9h Jd' });
    t.do('p1', 'all_in').do('p2', 'call');
    expect(t.player('p1')).toMatchObject({ chips: 1700, allIn: false });
    expect(t.pub.pot).toBe(600);
    t.runOut();
    expect(t.pub.players.map((p) => p.chips)).toEqual([1700, 600]);
  });

  it('keeps chips of players who folded, even above the last all-in (TX-01)', () => {
    const t = new Table([12, 1000, 1000, 5]);
    t.do('p4', 'all_in').do('p1', 'all_in').raise('p2', 100).do('p3', 'fold').runOut();
    expect(t.state.results!.reduce((n, r) => n + r.amount, 0)).toBe(5 + 12 + 20 + 20);
  });

  it('splits evenly and gives the odd chip to the first winner after the button', () => {
    const t = new Table([1000, 1000, 1000], {
      hole: ['As Kd', '7c 2d', 'Ah Kc'],
      board: 'Qs Jd Th 3c 4c',
    });
    t.raise('p1', 45).do('p2', 'fold').do('p3', 'call');
    for (const _ of ['flop', 'turn', 'river']) t.do('p3', 'check').do('p1', 'check');
    t.runOut();
    expect(t.state.results).toMatchObject([{ amount: 100, winnerIds: ['p3', 'p1'] }]);
    const odd = new Table([1000, 1000, 1000], { hole: ['As Kd', '7c 2d', 'Ah Kc'], board: 'Qs Jd Th 3c 4c' });
    odd.raise('p1', 45).raise('p2', 91).do('p3', 'call').do('p1', 'call');
    odd.do('p2', 'all_in').do('p3', 'all_in').do('p1', 'fold').runOut();
    expect(odd.state.results![0].winnerIds).toEqual(['p3']);
  });

  it('matches seven-card scores used for odds with the evaluator', () => {
    for (let i = 0; i < 1_000; i++) {
      const deck = newDeck();
      const [a, b] = [deck.slice(0, 7), [...deck.slice(2, 7), ...deck.slice(7, 9)]];
      const official = compareEvaluatedHands(evaluateTexasHand(a), evaluateTexasHand(b));
      expect(Math.sign(handScore(a) - handScore(b))).toBe(Math.sign(official));
    }
  });
});

describe('whose turn it is', () => {
  it('asks nobody when the only player with chips has already matched (TX-02)', () => {
    const t = new Table([1000, 10, 15]);
    t.do('p1', 'call');
    expect(t.state.activePlayerId).toBeNull();
    expect(t.pub.handsUp).toBe(true);
  });

  it('runs out the board once the last deep opponent folds (TX-02)', () => {
    const t = new Table([100, 1000, 1000]);
    t.do('p1', 'all_in').raise('p2', 500).do('p3', 'call');
    expect(t.state.phase).toBe('flop');
    t.raise('p2', 100).do('p3', 'fold');
    expect(t.state.activePlayerId).toBeNull();
    expect(t.pub.pot).toBe(1100);
    expect(t.player('p2').chips).toBe(500);
  });

  it('charges the full blind even when the big blind is short (TX-14)', () => {
    const t = new Table([1000, 1000, 4, 1000]);
    expect(t.priv('p4').turn).toMatchObject({ toCall: 20, minRaiseTo: 40 });
    t.do('p4', 'fold').do('p1', 'fold');
    // Alone against four chips, the small blind has nothing to decide.
    expect(t.pub).toMatchObject({ activePlayerId: null, handsUp: true, pot: 8 });
  });

  it('lets a short all-in be called but not raised by those who already acted (TX-08)', () => {
    const t = new Table([1000, 1000, 130, 1000]);
    t.raise('p4', 100).do('p1', 'call').do('p2', 'fold').do('p3', 'all_in');
    expect(t.priv('p4').turn).toMatchObject({ toCall: 30, canRaise: false });
    expect(t.try('p4', { type: 'raise_to', amount: 600 }).error).toBeDefined();
    expect(t.try('p4', { type: 'all_in' }).error).toBeDefined();
    t.do('p4', 'call').do('p1', 'call');
    expect(t.state.phase).toBe('flop');
  });

  it('opens the betting again when short all-ins add up to a full raise', () => {
    const t = new Table([1000, 160, 220, 1000]);
    t.raise('p4', 100).do('p1', 'call').do('p2', 'all_in').do('p3', 'all_in');
    expect(t.priv('p4').turn!.canRaise).toBe(true);
  });

  it('gives the big blind the last word before the flop', () => {
    const t = new Table([1000, 1000, 1000]);
    t.do('p1', 'call').do('p2', 'call');
    expect(t.priv('p3').turn).toMatchObject({ toCall: 0, canRaise: true });
    t.do('p3', 'check');
    expect(t.pub).toMatchObject({ phase: 'flop', activePlayerId: 'p2' });
  });

  it('puts the small blind on the button with two players, who then acts last', () => {
    const t = new Table([1000, 1000]);
    expect(t.pub).toMatchObject({ dealerId: 'p1', smallBlindId: 'p1', activePlayerId: 'p1' });
    t.do('p1', 'call').do('p2', 'check');
    expect(t.state.activePlayerId).toBe('p2');
  });
});

describe('late, wrong and hostile taps', () => {
  it('refuses a second tap that lands on the next street (TX-17)', () => {
    const t = new Table([1000, 1000]);
    t.do('p1', 'call');
    const tap = { type: 'check', hand: t.state.handNumber, street: 'preflop' } as const;
    t.take(texasGame.applyAction(t.state, 'p2', tap, t.seats));
    expect(t.state).toMatchObject({ phase: 'flop', activePlayerId: 'p2' });
    const again = texasGame.applyAction(t.state, 'p2', tap, t.seats);
    expect(again.error).toBeDefined();
    expect(again.state).toBe(t.state);
  });

  it('never lets a check cost chips, a fold waste a free check, or a call do nothing', () => {
    const t = new Table([1000, 1000]);
    expect(t.try('p1', { type: 'check' }).error).toBeDefined();
    t.do('p1', 'call');
    expect(t.try('p2', { type: 'fold' }).error).toBeDefined();
    expect(t.try('p2', { type: 'call' }).error).toBeDefined();
  });

  it('refuses impossible raises instead of guessing (TX-03)', () => {
    const t = new Table([1000, 1000, 1000]);
    for (const amount of [undefined, null, NaN, Infinity, -5, 0, 39, 40.5, 1001, 1e300, '100', {}, [100]]) {
      const res = t.try('p1', { type: 'raise_to', amount });
      expect(res.error, String(amount)).toBeDefined();
      expect(res.state).toBe(t.state);
    }
    t.raise('p1', 40);
  });

  it('survives junk in every field of every action', () => {
    const t = new Table([1000, 1000, 1000], { options: { allowRebuy: true } });
    const types = ['fold', 'check', 'call', 'all_in', 'raise_to', 'plan', 'show_cards', 'ready', 'rebuy', 'sit_out', 'back', 'last_hand', 'next_hand', '', '__proto__'];
    const junk = [undefined, null, NaN, -1, 1e99, '', 'x', {}, [], '__proto__', true];
    const check = () => {
      const before = JSON.stringify(t.state);
      for (const type of types) {
        for (const value of junk) {
          for (const id of ['p1', 'p2', 'ghost']) {
            const action = { type, hand: value, street: value, amount: value, plan: value, on: value };
            const res = texasGame.applyAction(t.state, id, action as never, t.seats);
            expect(chipsOf(res.state)).toBe(boughtBy(res.state));
            if (res.error) {
              expect(res.error.zh && res.error.en).toBeTruthy();
              expect(res.state).toBe(t.state);
            }
          }
        }
      }
      expect(JSON.stringify(t.state)).toBe(before);
    };
    check();
    t.do('p1', 'fold').do('p2', 'fold');
    expect(t.state.phase).toBe('showdown');
    check();
  });

  it('lets only the host call the last hand, and nobody skip the showdown for others (TX-16)', () => {
    const t = new Table([1000, 1000, 1000]);
    expect(t.try('p2', { type: 'last_hand', on: true }).error).toBeDefined();
    t.do('p1', 'last_hand', { on: true });
    expect(t.pub.finalHand).toBe(t.state.handNumber);
    t.do('p1', 'last_hand', { on: false });
    expect(t.pub.finalHand).toBe(20);
    t.do('p1', 'last_hand', { on: true }).do('p1', 'fold').do('p2', 'fold');
    t.do('p3', 'ready');
    expect(t.state.phase).toBe('showdown');
    t.do('p1', 'ready').do('p2', 'ready');
    expect(t.state.phase).toBe('game_over');
  });
});

describe('plans made while waiting', () => {
  it('checks when it is free, folds when it is not, and tells nobody', () => {
    const t = new Table([1000, 1000, 1000]);
    const before = JSON.stringify(t.pub);
    t.do('p2', 'plan', { plan: 'check_fold' }).do('p3', 'plan', { plan: 'check_fold' });
    expect(JSON.stringify(t.pub)).toBe(before);
    expect(t.priv('p3').plan).toBe('check_fold');
    expect(t.priv('p1').plan).toBeNull();
    t.do('p1', 'call').wait(1_000);
    expect(t.player('p2')).toMatchObject({ folded: true });
    t.wait(1_000);
    expect(t.pub).toMatchObject({ phase: 'flop' });
    expect(t.player('p3').move).toEqual({ kind: 'check' });
    expect(t.priv('p3').plan).toBeNull();
  });

  it('calls any bet, but asks before it would be all-in', () => {
    const t = new Table([1000, 300, 1000]);
    t.do('p2', 'plan', { plan: 'call_any' }).do('p3', 'plan', { plan: 'call_any' });
    t.raise('p1', 400).wait(2_000);
    expect(t.state.activePlayerId).toBe('p2');
    expect(t.priv('p2')).toMatchObject({ plan: null, turn: { toCall: 390 } });
    t.do('p2', 'fold').wait(1_000);
    expect(t.player('p3').chips).toBe(600);
  });

  it('forgets either plan when new cards come, so nobody folds a hand they just hit', () => {
    for (const plan of ['call_any', 'check_fold']) {
      const t = new Table([1000, 1000, 1000]);
      t.do('p1', 'call').do('p2', 'call').do('p1', 'plan', { plan }).do('p3', 'check');
      expect(t.priv('p1').plan).toBeNull();
    }
  });
});

describe('the clock', () => {
  it('checks for a sleeper if it can and folds otherwise, and shows that time ran out', () => {
    const t = new Table([1000, 1000, 1000]);
    t.wait(25_000);
    expect(t.player('p1')).toMatchObject({ folded: true, away: true, move: { kind: 'fold', timedOut: true } });
    t.do('p2', 'call').wait(25_000);
    expect(t.player('p3')).toMatchObject({ folded: false, away: true, move: { kind: 'check', timedOut: true } });
  });

  it('gives someone who is away a short clock until they do something (TX-12)', () => {
    const t = new Table([1000, 1000]);
    t.do('p1', 'call').wait(25_000);
    expect(t.pub).toMatchObject({ phase: 'flop', activePlayerId: 'p2' });
    expect(t.pub.phaseDeadline! - Date.now()).toBeLessThanOrEqual(6_000);
    t.do('p2', 'back');
    expect(t.player('p2').away).toBe(false);
    expect(t.pub.phaseDeadline! - Date.now()).toBe(25_000);
  });

  it('shortens the clock when a phone drops out, and restores it when it is back', () => {
    const t = new Table([1000, 1000]);
    t.seats[0].connected = false;
    t.wait(500);
    expect(t.pub.phaseDeadline! - Date.now()).toBeLessThanOrEqual(6_000);
    t.seats[0].connected = true;
    t.wait(500);
    expect(t.pub.phaseDeadline! - Date.now()).toBeGreaterThan(20_000);
  });

  it('moves every timestamp when the match was paused', () => {
    const t = new Table([1000, 1000]);
    const later = texasGame.shiftDeadlines!(t.state, 60_000);
    expect(later.phaseDeadline).toBe(t.state.phaseDeadline! + 60_000);
    expect(later.turnStartedAt).toBe(t.state.turnStartedAt + 60_000);
  });
});

describe('showing hands', () => {
  it('gives nothing away about hidden cards while people can still bet', () => {
    const play = (hole: string[], board: string) => {
      const t = new Table([1000, 1000, 1000, 1000], { hole, board });
      const seen: unknown[] = [];
      const look = () => seen.push([t.pub, t.last.sfx, t.last.voiceClip]);
      t.do('p4', 'call').do('p1', 'fold').do('p2', 'call').do('p2', 'plan', { plan: 'call_any' });
      look();
      t.do('p3', 'check');
      look();
      t.raise('p2', 60).do('p3', 'call').do('p4', 'fold');
      look();
      t.do('p2', 'check').do('p3', 'check').raise('p2', 100).do('p3', 'fold');
      look();
      return JSON.stringify(seen);
    };
    const board = '3h 4c 8s 9h Jd';
    expect(play(['As Ad', 'Ks Kd', 'Qs Qd', '5c 6c'], board)).toBe(play(['2c 7d', '2h 7s', 'Tc Td', 'Ah Kc'], board));
  });

  it('never calls a hand safe or lost while a card can still change that', () => {
    // Only a straight flush beats four aces: 3 boards in 990.
    const t = new Table([1000, 1000], { hole: ['As Ad', '9s 8s'], board: 'Ah Ac 7s 2d 3d' });
    t.do('p1', 'call').do('p2', 'check').do('p2', 'all_in').do('p1', 'call');
    expect(t.state.street).toBe('flop');
    expect([t.player('p1').winChance, t.player('p2').winChance]).toEqual([99, 1]);

    const dead = new Table([1000, 1000], { hole: ['As Ad', '9s 8s'], board: 'Ah Ac 2d Tc 3d' });
    dead.do('p1', 'all_in').do('p2', 'call');
    while (dead.state.street !== 'turn') dead.wait(500);
    expect([dead.player('p1').winChance, dead.player('p2').winChance]).toEqual([100, 0]);
  });

  it('turns all-in hands face up and deals the board slowly (TX-10)', () => {
    const t = new Table([1000, 1000, 1000], { hole: ['As Ad', 'Ks Kd', '7c 2d'], board: '3h 4c 8s 9h Jd' });
    t.do('p1', 'all_in').do('p2', 'call').do('p3', 'fold');
    expect(t.player('p1').cards).toHaveLength(2);
    expect(t.player('p2').cards).toHaveLength(2);
    expect(t.player('p3').cards).toBeUndefined();
    expect(t.player('p1').winChance).toBeGreaterThan(70);
    const times: number[] = [];
    let phase = t.state.phase;
    let since = Date.now();
    while (t.state.phase !== 'showdown') {
      t.wait(250);
      if (t.state.phase === phase) continue;
      times.push(Date.now() - since);
      since = Date.now();
      phase = t.state.phase;
    }
    expect(times).toHaveLength(4);
    for (const ms of times) expect(ms).toBeGreaterThanOrEqual(2_500);
  });

  it('keeps cards hidden when everybody else folds, unless the player shows them', () => {
    const t = new Table([1000, 1000, 1000]);
    expect(t.try('p3', { type: 'show_cards' }).error).toBeDefined();
    t.do('p1', 'fold').do('p2', 'fold');
    expect(t.pub.players.every((p) => p.cards === undefined)).toBe(true);
    const chips = t.pub.players.map((p) => p.chips);
    t.do('p3', 'show_cards').do('p1', 'show_cards');
    expect(t.player('p3').cards).toEqual(t.priv('p3').holeCards);
    expect(t.player('p2').cards).toBeUndefined();
    expect(t.pub.players.map((p) => p.chips)).toEqual(chips);
    expect(t.priv('p3').canShow).toBe(false);
  });

  it('stays longer the more there is to read, and goes on when everybody is ready', () => {
    const showdownMs = (t: Table) => t.pub.phaseDeadline! - Date.now();
    const quick = new Table([1000, 1000, 1000]);
    quick.do('p1', 'fold').do('p2', 'fold');
    const busy = new Table([100, 400, 1000, 1000]);
    busy.do('p4', 'all_in').do('p1', 'call').do('p2', 'call').do('p3', 'call').runOut();
    expect(showdownMs(busy)).toBeGreaterThan(showdownMs(quick) + 4_000);

    quick.do('p1', 'ready').do('p1', 'ready').do('p2', 'ready');
    expect(quick.pub).toMatchObject({ phase: 'showdown', readyIds: ['p1', 'p2'] });
    const { handNumber } = quick.state;
    quick.do('p3', 'ready');
    expect(quick.state.handNumber).toBe(handNumber + 1);
    expect(quick.try('p3', { type: 'ready', hand: handNumber }).state).toBe(quick.state);
  });

  it('names the card that decides between two similar hands', () => {
    const t = new Table([1000, 1000], { hole: ['As Kd', 'Ah Qc'], board: 'Ac 9d 7h 4s 2c' });
    t.do('p1', 'all_in').do('p2', 'call').runOut();
    expect(t.player('p1').handName).toEqual({ zh: '一对 A，踢脚 K', en: 'Pair of aces, king kicker' });
    expect(t.player('p2').handName).toEqual({ zh: '一对 A，踢脚 Q', en: 'Pair of aces, queen kicker' });

    const hand = (text: string) => evaluateTexasHand(cards(text));
    const [a, b] = [hand('As Kd Jc 9d 7h 5s 2c'), hand('As Kd Jc 9d 7h 6s 2c')];
    expect(compareEvaluatedHands(a, b)).toBe(0);
    expect(nameHand(hand('Ah Jh 9h 4h 2h'), [hand('Ah Jh 8h 4h 2h')])).toEqual({
      zh: '同花，A J 9 最大',
      en: 'Flush, ace-jack-nine high',
    });
    expect(nameHand(hand('Ts Td As Ad Qc'))).toEqual({
      zh: '两对 A 和 10，踢脚 Q',
      en: 'Two pair, aces and tens, queen kicker',
    });
    expect(nameHand(hand('6s 6d 6c Kd Kc')).en).toBe('Full house, sixes over kings');
    expect(nameHand(hand('As 2d 3c 4d 5c')).zh).toBe('顺子，5 最大');
    expect(nameHand(hand('As Ks Qs Js Ts')).zh).toBe('皇家同花顺');
  });
});

describe('buying in again', () => {
  const bust = (options: Partial<TexasOptions> = {}) => {
    const t = new Table([1000, 1000, 1000], {
      options,
      hole: ['As Ad', 'Ks Kd', '7c 2d'],
      board: '3h 4c 8s 9h Jd',
    });
    return t.do('p1', 'all_in').do('p2', 'call').do('p3', 'fold').runOut();
  };

  it('asks, and never buys in by itself', () => {
    const t = bust();
    expect(t.player('p2')).toMatchObject({ chips: 0, canRebuy: true });
    t.do('p1', 'ready').do('p3', 'ready');
    expect(t.state.phase).toBe('showdown');
    t.wait(8_000);
    expect(t.pub).toMatchObject({ phase: 'rebuy', waitingForIds: ['p2'] });
    t.wait(15_000);
    expect(t.pub).toMatchObject({ phase: 'preflop', handNumber: 3 });
    expect(t.player('p2')).toMatchObject({ chips: 0, dealtIn: false, canRebuy: true, rebuys: 0 });
    // Changed their mind: they are back for the next hand.
    t.do('p2', 'rebuy');
    expect(t.player('p2')).toMatchObject({ chips: 2000, dealtIn: false, rebuys: 1 });
    expect(t.try('p2', { type: 'rebuy' }).error).toBeDefined();
    expect(t.try('p1', { type: 'rebuy' }).error).toBeDefined();
  });

  it('deals the next hand as soon as the answer is there', () => {
    const t = bust().do('p1', 'ready').do('p3', 'ready').do('p2', 'rebuy');
    expect(t.player('p2')).toMatchObject({ dealtIn: true, rebuys: 1 });
    const out = bust().do('p1', 'ready').do('p3', 'ready').do('p2', 'sit_out');
    expect(out.player('p2').dealtIn).toBe(false);
    expect(out.state.phase).toBe('preflop');
  });

  it('keeps showing what the hand cost after buying in again', () => {
    const t = bust();
    expect(t.player('p2').handNet).toBe(-1000);
    t.do('p2', 'rebuy');
    expect(t.player('p2')).toMatchObject({ chips: 2000, handNet: -1000 });
    expect(t.player('p1').handNet).toBe(1020);
  });

  it('settles at once when the host ends the session while someone is deciding', () => {
    const t = bust().do('p1', 'ready').do('p3', 'ready').wait(8_000);
    expect(t.state.phase).toBe('rebuy');
    t.do('p1', 'last_hand', { on: true }).wait(500);
    expect(t.pub).toMatchObject({ phase: 'game_over', handNumber: 2 });
  });

  it('is not possible when switched off or when no hand is left to play', () => {
    expect(bust({ allowRebuy: false }).player('p2').canRebuy).toBe(false);
    const t = new Table([1000, 1000], { hole: ['As Ad', 'Ks Kd'], board: '3h 4c 8s 9h Jd' });
    t.do('p1', 'last_hand', { on: true }).do('p1', 'all_in').do('p2', 'call').runOut();
    expect(t.player('p2').canRebuy).toBe(false);
  });
});

describe('the end', () => {
  it('ranks players without chips by how long they lasted (TX-09)', () => {
    const t = new Table([3000, 500, 0, 0], { options: { allowRebuy: false }, hole: ['As Ad', 'Ks Kd'], board: '3h 4c 8s 9h Jd' });
    t.state = {
      ...t.state,
      players: t.state.players.map((p, i) => ({
        ...p,
        totalBuyIn: 875,
        chipsAtDeal: i > 1 ? 500 : p.chipsAtDeal,
        bustedAtHand: i === 2 ? 0 : i === 3 ? 1 : undefined,
      })),
    };
    t.do('p1', 'all_in').do('p2', 'call').wait(25_000);
    expect(t.state.phase).toBe('game_over');
    expect(t.pub.rankings!.map((r) => [r.playerId, r.place])).toEqual([['p1', 1], ['p2', 2], ['p4', 3], ['p3', 4]]);
  }, 5_000);

  it('gives equal points for equal results and none to the loser of two (TX-15)', () => {
    const tie = new Table([1000, 1000, 1000, 1000]);
    tie.do('p1', 'last_hand', { on: true });
    tie.state = { ...tie.state, phase: 'showdown', activePlayerId: null, players: tie.state.players.map((p) => ({ ...p, chips: 1000, committed: 0, bet: 0 })) };
    const end = texasGame.forceSkipCurrent(tie.state, tie.seats);
    expect(end.state.rankings!.map((r) => r.place)).toEqual([1, 1, 1, 1]);
    expect(end.scoreDeltas).toEqual({});

    // First is clear; the three others did equally well, which is no achievement.
    const oneUp = { ...tie.state, players: tie.state.players.map((p, i) => ({ ...p, chips: i ? 900 : 1300 })) };
    expect(texasGame.forceSkipCurrent(oneUp, tie.seats).scoreDeltas).toEqual({ p1: 3 });

    const two = new Table([1000, 1000], { hole: ['As Ad', 'Ks Kd'], board: '3h 4c 8s 9h Jd', options: { allowRebuy: false } });
    two.do('p1', 'all_in').do('p2', 'call').runOut().wait(20_000);
    expect(two.last.scoreDeltas).toEqual({ p1: 3 });
  });

  it('does not put someone ahead for having bought in more often', () => {
    const t = new Table([1000, 1000, 1000, 1000]);
    const bought = [2000, 4000, 2000, 2000];
    const chips = [3000, 5000, 1500, 500];
    t.state = {
      ...t.state,
      phase: 'showdown',
      activePlayerId: null,
      finalHand: t.state.handNumber,
      players: t.state.players.map((p, i) => ({ ...p, chips: chips[i], totalBuyIn: bought[i], committed: 0, bet: 0 })),
    };
    const end = texasGame.forceSkipCurrent(t.state, t.seats);
    expect(end.state.rankings!.map((r) => [r.playerId, r.place])).toEqual([['p1', 1], ['p2', 1], ['p3', 3], ['p4', 4]]);
    expect(end.scoreDeltas).toEqual({ p1: 3, p2: 3 });
  });

  it('raises the blinds on schedule and says when', () => {
    const t = new Table([1000, 1000], { options: { sessionHands: 10 } });
    expect(t.pub).toMatchObject({ handNumber: 2, bigBlind: 20, nextBlinds: { inHands: 2, smallBlind: 15, bigBlind: 30 } });
    while (t.state.handNumber < 4) t.take(texasGame.forceSkipCurrent(t.state, t.seats));
    expect(t.pub).toMatchObject({ bigBlind: 30 });
  });
});

describe('AI players', () => {
  const decide = (t: Table, id: string) => {
    vi.setSystemTime(Date.now() + 3_000);
    return texasGame.computeBotAction(t.state, id, t.seats)!;
  };
  const often = (make: () => Table, id: string, type: string) => {
    let n = 0;
    for (let i = 0; i < 60; i++) if (decide(make(), id).type === type) n++;
    return n / 60;
  };

  it('does not take a pair on the board for its own (TX-18)', () => {
    const make = () => {
      const t = new Table([2000, 2000], { hole: ['As Ad', '3c 2d'], board: 'Ks Kh 9c 7d 6s' });
      t.do('p1', 'call').do('p2', 'check');
      for (const _ of ['flop', 'turn']) t.do('p2', 'check').do('p1', 'check');
      return t.do('p2', 'check').do('p1', 'all_in');
    };
    expect(often(make, 'p2', 'fold')).toBe(1);
  });

  it('throws bad hands away before the flop and raises good ones', () => {
    const first = (hole: string) => () => new Table([2000, 2000, 2000, 2000, 2000, 2000], { hole: ['', '', '', hole] });
    expect(often(first('7c 2d'), 'p4', 'fold')).toBe(1);
    expect(often(first('9h 4c'), 'p4', 'fold')).toBe(1);
    expect(often(first('As Ad'), 'p4', 'raise_to')).toBe(1);
  });

  it('calls an all-in with aces and folds seven-two', () => {
    const facing = (hole: string) => () => new Table([2000, 2000], { hole: ['', hole] }).do('p1', 'all_in');
    expect(often(facing('As Ad'), 'p2', 'call') + often(facing('As Ad'), 'p2', 'all_in')).toBe(1);
    expect(often(facing('7s 2h'), 'p2', 'fold')).toBe(1);
  });

  it('does not follow a crowd all-in with one weak pair', () => {
    const make = () => {
      const t = new Table([2000, 2000, 2000, 2000], { hole: ['As 8d', 'Qd 9s', 'Kh Ts', '7c Jd'], board: '9h Qs Js' });
      t.do('p4', 'call').do('p1', 'call').do('p2', 'call').do('p3', 'check');
      return t.do('p2', 'all_in').do('p3', 'call');
    };
    expect(often(make, 'p4', 'fold')).toBe(1);
  });

  it('buys in for itself but not in the name of a guest who left', () => {
    const t = new Table([1000, 1000, 1000], { hole: ['As Ad', 'Ks Kd', '7c 2d'], board: '3h 4c 8s 9h Jd' });
    t.do('p1', 'all_in').do('p2', 'call').do('p3', 'fold').runOut();
    t.seats[1].botTakeover = true;
    expect(decide(t, 'p2')).toEqual({ type: 'sit_out' });
    t.seats[1] = { ...t.seats[1], botTakeover: false, isBot: true };
    expect(decide(t, 'p2')).toEqual({ type: 'rebuy' });
  });
});

describe('whole sessions', () => {
  /** Throws instead of calling expect: this runs tens of thousands of times. */
  const must = (ok: boolean, what: string, s: TexasState) => {
    if (!ok) throw new Error(`${what}: ${JSON.stringify(s)}`);
  };
  const checkState = (s: TexasState) => {
    must(chipsOf(s) === boughtBy(s), 'chips were lost or made', s);
    const pub = texasGame.projectPublic(s);
    const split = pub.pots.reduce((n, p) => n + p.amount, 0);
    must(pub.pots.length === 0 || split === pub.pot, 'pots do not add up', s);
    s.players.forEach((p, i) => {
      must([p.chips, p.bet, p.committed].every((n) => Number.isInteger(n) && n >= 0), 'odd amount', s);
      const mayBeSeen = (s.handsUp && !p.folded) || p.shown;
      must(mayBeSeen || !(pub.players[i].cards || pub.players[i].handName), 'hidden cards in public', s);
    });
    const { players, communityCards, results, ...rest } = pub;
    must(!/suit|deck|plan/.test(JSON.stringify(rest)), 'secret in public', s);
    must(s.handsUp || !JSON.stringify(results ?? []).includes('suit'), 'hidden hand in the result', s);
    if (!s.activePlayerId) return;
    const { turn } = texasGame.projectPrivate(s, s.activePlayerId);
    const canAnswer = s.players.some(
      (p) => p.playerId !== s.activePlayerId && p.holeCards.length > 0 && !p.folded && !p.allIn,
    );
    must(turn!.toCall > 0 || canAnswer, 'asked to act with nothing to decide', s);
  };

  it('ends after the chosen number of hands at every table size', () => {
    for (let players = 2; players <= 10; players++) {
      const { state, scores, ms } = simulate(texasGame, { players, seed: players, options: { sessionHands: 10 }, onStep: checkState });
      expect(state.rankings).toHaveLength(players);
      expect(state.handNumber).toBeLessThanOrEqual(10);
      expect(Math.max(0, ...Object.values(scores))).toBeLessThanOrEqual(3);
      expect(ms).toBeLessThan(25 * 60_000);
    }
  }, 20_000);

  it('plays down to one player when asked to', () => {
    for (const players of [2, 6, 10]) {
      const { state } = simulate(texasGame, { players, seed: 40 + players, options: { sessionHands: 0 }, onStep: checkState });
      expect(state.players.filter((p) => p.chips > 0)).toHaveLength(1);
      expect(state.rankings!.map((r) => r.place)).toEqual([...new Set(state.rankings!.map((r) => r.place))].sort((a, b) => a - b));
      expect(state.handNumber).toBeLessThan(70);
    }
  }, 20_000);

  it('is carried by the clock when everybody put the phone down', () => {
    const { state } = simulate(texasGame, { players: 4, seed: 3, options: { sessionHands: 10 }, absent: ['p1', 'p2', 'p3', 'p4'], onStep: checkState });
    expect(state.phase).toBe('game_over');
  });

  it('never loses a chip in thousands of random legal and random raises', () => {
    let hands = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const undo = seedRandom(seed);
      const seats = makeSeats(2 + (seed % 9));
      let { state } = texasGame.createInitialState(seats, { ...texasGame.defaultOptions, sessionHands: 0, startingChips: 1000 });
      while (state.phase !== 'game_over' && state.handNumber < 40) {
        const id = state.activePlayerId;
        if (!id) {
          state = texasGame.forceSkipCurrent(state, seats).state;
          checkState(state);
          continue;
        }
        const turn = texasGame.projectPrivate(state, id).turn!;
        const moment = { hand: state.handNumber, street: state.street };
        const roll = randomInt(10);
        const action =
          turn.canRaise && roll < 2
            ? { type: 'raise_to' as const, amount: turn.minRaiseTo + randomInt(1 + Math.min(200, turn.maxRaiseTo - turn.minRaiseTo)) }
            : turn.canRaise && roll === 2
              ? { type: 'all_in' as const }
              : turn.toCall === 0
                ? { type: 'check' as const }
                : { type: roll < 6 ? ('fold' as const) : ('call' as const) };
        const res = texasGame.applyAction(state, id, { ...action, ...moment }, seats);
        expect(res.error).toBeUndefined();
        state = res.state;
        checkState(state);
      }
      hands += state.handNumber;
      undo();
    }
    expect(hands).toBeGreaterThan(300);
  }, 20_000);
});

it('offers only options the engine starts with', () => {
  for (const spec of TEXAS_OPTIONS) {
    const value = texasGame.defaultOptions[spec.key as keyof TexasOptions];
    if (spec.kind === 'choice') expect(spec.choices.map((c) => c.value)).toContain(value);
    else expect(typeof value).toBe('boolean');
  }
});
