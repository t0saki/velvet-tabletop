import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameStep } from '../src/server/games/engine.js';
import { shiftGameDeadlines } from '../src/server/games/engine.js';
import {
  werewolfGame as game,
  type WerewolfAction,
  type WerewolfState,
} from '../src/server/games/werewolf.js';
import { suspicionOf } from '../src/server/games/werewolfBots.js';
import { seedRandom } from '../src/server/lib/random.js';
import { VOICE_CLIP_CATALOG } from '../src/shared/voiceClips.js';
import type { WerewolfOptions, WerewolfRole } from '../src/shared/types/werewolf.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const SECOND = 1_000;

/** A match with people in every seat, on a clock the test moves by hand. */
class Match {
  readonly seats;
  state: WerewolfState;
  last: GameStep<WerewolfState>;

  constructor(players: number, options: Partial<WerewolfOptions> = {}, bots: number[] = []) {
    this.seats = makeSeats(players).map((s, i) => ({ ...s, isBot: bots.includes(i) }));
    this.last = game.createInitialState(this.seats, { ...game.defaultOptions, ...options });
    this.state = this.last.state;
  }

  get pub() {
    return game.projectPublic(this.state);
  }

  priv(id: string) {
    return game.projectPrivate(this.state, id);
  }

  all(role: WerewolfRole): string[] {
    return this.state.seatOrder.filter((id) => this.state.roles[id] === role);
  }

  one(role: WerewolfRole): string {
    return this.all(role)[0];
  }

  /** People who are neither wolves nor the ones named. */
  bystanders(...except: string[]): string[] {
    return this.state.aliveIds.filter(
      (id) => this.state.roles[id] !== 'werewolf' && !except.includes(id),
    );
  }

  take(step: GameStep<WerewolfState> | null | undefined): this {
    if (step) {
      this.last = step;
      this.state = step.state;
    }
    return this;
  }

  act(id: string, action: WerewolfAction): this {
    const result = game.applyAction(this.state, id, action, this.seats);
    if (result.error) throw new Error(result.error.en);
    return this.take(result);
  }

  refused(id: string, action: unknown): boolean {
    const result = game.applyAction(this.state, id, action as WerewolfAction, this.seats);
    if (result.error) {
      expect(result.error.zh).toBeTruthy();
      expect(result.error.en).toBeTruthy();
    }
    expect(result.state).toBe(this.state);
    return Boolean(result.error);
  }

  wait(ms: number): this {
    vi.setSystemTime(Date.now() + ms);
    return this.take(game.onTick?.(this.state, Date.now(), this.seats));
  }

  /** Let the current phase run out. */
  timeout(): this {
    return this.wait((this.state.phaseDeadline ?? 0) - Date.now() + 1);
  }

  start(): this {
    for (const id of this.state.seatOrder) this.act(id, { type: 'ready' });
    expect(this.state.phase).toBe('night_act');
    return this;
  }

  /** Everybody taps something; `choices` says who picks whom. */
  nightStep(choices: Record<string, string | null | 'heal'> = {}): this {
    for (const id of this.state.seatOrder) {
      const choice = choices[id] ?? null;
      if (choice === 'heal') this.act(id, { type: 'night_choice', targetId: null, heal: true });
      else this.act(id, { type: 'night_choice', targetId: choice });
    }
    return this.timeout();
  }

  night(attacked: string | null, witch: string | null | 'heal' = null, extra: Record<string, string> = {}): this {
    this.nightStep({ ...Object.fromEntries(this.all('werewolf').map((id) => [id, attacked])), ...extra });
    if (this.state.phase === 'night_witch') this.nightStep({ [this.one('witch')]: witch });
    expect(this.state.phase).toBe('dawn');
    return this;
  }

  skipSpeeches(): this {
    while (this.state.phase === 'speech') {
      this.act(this.state.speech!.speakerId, { type: 'end_speech' });
    }
    return this;
  }

  toVote(): this {
    return this.goTo('vote');
  }

  /** Let everything before `phase` pass. */
  goTo(phase: WerewolfState['phase']): this {
    for (let i = 0; this.state.phase !== phase && i < 50; i++) {
      if (this.state.phase === 'speech') this.skipSpeeches();
      else this.timeout();
    }
    expect(this.state.phase).toBe(phase);
    return this;
  }

  /** Everyone votes for `target`, who votes for nobody. */
  allVote(target: string | 'abstain'): this {
    for (const id of this.state.vote!.voterIds) {
      this.act(id, { type: 'cast_vote', targetId: id === target ? 'abstain' : target });
    }
    return this;
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ['Date'] });
});
let restoreRandom = () => {};
beforeEach(() => {
  restoreRandom = seedRandom(7);
});
afterEach(() => {
  restoreRandom();
  vi.useRealTimers();
});

describe('setup', () => {
  it('deals the announced roles at every table size', () => {
    const pools = Object.fromEntries(
      [4, 6, 7, 8, 9, 10].map((n) => {
        const { rolePool: p } = new Match(n).pub;
        return [n, [p.werewolf, p.seer, p.witch, p.hunter, p.guard, p.villager].join('')];
      }),
    );
    expect(pools).toEqual({
      4: '110002',
      6: '211002',
      7: '211102',
      8: '211103',
      9: '311103',
      10: '311113',
    });
    for (const role of ['witch', 'guard'] as const) {
      const { rolePool } = new Match(5, { fifthRole: role }).pub;
      expect(rolePool).toMatchObject({ werewolf: 1, seer: 1, [role]: 1, villager: 2 });
    }
    const drawn = new Set<number>();
    for (let i = 0; i < 40; i++) drawn.add(new Match(5).pub.rolePool.witch);
    expect(drawn.size).toBe(2);
  });

  it('starts the night without someone who never confirms their role', () => {
    const m = new Match(7);
    for (const id of m.state.seatOrder.slice(1)) m.act(id, { type: 'ready' });
    expect(m.state.phase).toBe('role_peek');
    m.wait(21 * SECOND);
    expect(m.state.phase).toBe('night_act');
  });

  it('kills nobody on the first night at four and six players', () => {
    for (const players of [4, 6]) {
      const m = new Match(players).start();
      expect(m.pub.calmFirstNight).toBe(true);
      m.night(m.one('villager'));
      expect(m.state.aliveIds).toHaveLength(players);
    }
  });

  it('keeps the poison corked on a first night on which nobody can die', () => {
    const m = new Match(6).start().nightStep();
    const witch = m.one('witch');
    const poison = { type: 'night_choice', targetId: m.one('werewolf') } as const;
    expect(m.refused(witch, poison)).toBe(true);
    m.timeout().toVote().allVote('abstain').timeout().nightStep();
    m.act(witch, poison);
    expect(m.priv(witch).night?.targetId).toBe(m.one('werewolf'));
  });

  it('gives the witch only poison at five players, and says so', () => {
    const m = new Match(5, { fifthRole: 'witch' }).start();
    expect(m.pub.witchHasNoAntidote).toBe(true);
    m.nightStep({ [m.one('werewolf')]: m.one('villager') });
    expect(m.priv(m.one('witch')).night?.attackedId).toBeUndefined();
    expect(m.refused(m.one('witch'), { type: 'night_choice', targetId: null, heal: true })).toBe(true);
    m.act(m.one('witch'), { type: 'night_choice', targetId: m.one('werewolf') }).timeout().timeout();
    expect(m.pub.winner).toBe('villagers');
  });
});

describe('the night looks the same whoever is alive or acting', () => {
  it('changes nothing in public while people choose', () => {
    const m = new Match(10).start();
    const before = JSON.stringify(m.pub);
    const [a, b] = m.bystanders();
    const act = (id: string, targetId: string | null) => {
      m.act(id, { type: 'night_choice', targetId });
      expect(JSON.stringify(m.pub)).toBe(before);
      expect(m.last.sfx).toBeUndefined();
      expect(m.last.voiceClip).toBeUndefined();
    };
    act(m.one('seer'), m.one('werewolf'));
    act(m.one('guard'), a);
    for (const wolf of m.all('werewolf')) act(wolf, b);
    for (const id of m.state.seatOrder) act(id, m.state.roles[id] === 'guard' ? a : b);
  });

  it('gives a dead role exactly the time, the sound and the task of a living one', () => {
    const steps = (dead: WerewolfRole | null) => {
      const m = new Match(10).start().night(null);
      m.toVote().allVote(dead ? m.one(dead) : 'abstain');
      if (dead) expect(m.state.aliveIds).not.toContain(m.one(dead));
      m.goTo('night_act');
      const seen: unknown[] = [];
      for (const phase of ['night_act', 'night_witch']) {
        expect(m.state.phase).toBe(phase);
        seen.push([m.state.phaseDeadline! - Date.now(), m.last.sfx, m.last.voiceClip]);
        for (const id of m.state.seatOrder) {
          expect(m.priv(id).night?.done).toBe(false);
        }
        m.timeout();
      }
      return seen;
    };
    const everybodyAlive = steps(null);
    for (const role of ['seer', 'witch', 'guard'] as const) {
      expect(steps(role)).toEqual(everybodyAlive);
    }
  });

  it('is the same in public, second by second, in two worlds that differ only in the roles', () => {
    const base = new Match(10, { enableSheriff: true });
    const reversed = Object.fromEntries(
      base.state.seatOrder.map((id, i, ids) => [id, base.state.roles[ids[ids.length - 1 - i]]]),
    );
    const [exiled] = base.state.seatOrder.filter(
      (id) => base.state.roles[id] !== 'hunter' && reversed[id] !== 'hunter',
    );
    expect(base.state.roles[exiled]).not.toBe(reversed[exiled]);

    const play = (roles: Record<string, WerewolfRole>) => {
      vi.setSystemTime(1_700_000_000_000);
      restoreRandom();
      restoreRandom = seedRandom(11);
      const m = new Match(10, { enableSheriff: true });
      m.state = { ...m.state, roles };
      const seen: string[] = [];
      const record = () => seen.push(JSON.stringify([m.pub, m.last.sfx, m.last.voiceClip]));
      const act = (id: string, action: WerewolfAction) => {
        m.act(id, action);
        record();
      };
      for (const id of m.state.seatOrder) act(id, { type: 'ready' });
      for (let i = 0; i < 1_500 && m.state.dayNumber < 3; i++) {
        const { phase } = m.state;
        const id = m.state.seatOrder[i % 12];
        if (id && (phase.startsWith('night') || m.state.aliveIds.includes(id) || phase === 'speech')) {
          if (phase.startsWith('night')) act(id, { type: 'night_choice', targetId: null });
          if (phase === 'sheriff_signup') act(id, { type: 'sheriff_signup', run: false });
          if (phase === 'vote') act(id, { type: 'cast_vote', targetId: id === exiled || m.state.dayNumber > 1 ? 'abstain' : exiled });
          if (phase === 'speech') act(id, { type: 'end_speech' });
        }
        m.wait(SECOND);
        record();
      }
      expect(m.state.dayNumber).toBe(3);
      expect(m.state.aliveIds).toHaveLength(9);
      return seen;
    };
    expect(play(base.state.roles)).toEqual(play(reversed));
  });

  it('waits for the harmless tap of the dead and ends only after the announcer is done', () => {
    const m = new Match(7).start();
    m.night(m.one('villager')).toVote().allVote('abstain').timeout();
    expect(m.state.phase).toBe('night_act');
    const dead = m.one('villager');
    for (const id of m.state.aliveIds) m.act(id, { type: 'night_choice', targetId: null });
    m.wait(20 * SECOND);
    expect(m.state.phase).toBe('night_act');
    m.act(dead, { type: 'night_choice', targetId: m.one('seer') });
    m.wait(3 * SECOND);
    expect(m.state.phase).toBe('night_witch');

    for (const id of m.state.seatOrder) m.act(id, { type: 'night_choice', targetId: null });
    m.wait(8 * SECOND);
    expect(m.state.phase).toBe('night_witch');
    m.wait(5 * SECOND);
    expect(m.state.phase).toBe('dawn');
  });

  it('stops waiting for a phone that did nothing all last night', () => {
    const m = new Match(7).start();
    const sleeper = m.all('villager')[1];
    const tapAll = () => {
      for (const id of m.state.seatOrder) {
        if (id !== sleeper) m.act(id, { type: 'night_choice', targetId: null });
      }
      return m;
    };
    tapAll().timeout();
    tapAll().timeout();
    m.toVote().allVote('abstain').timeout();
    tapAll().wait(12 * SECOND);
    expect(m.state.phase).toBe('night_witch');
  });

  it('says the same thing when a night choice is refused, whatever the role', () => {
    const m = new Match(10).start().night(null, null, {});
    m.toVote().allVote('abstain').timeout();
    const errors = m.state.seatOrder.map(
      (id) =>
        game.applyAction(m.state, id, { type: 'night_choice', targetId: 'nobody' }, m.seats).error?.zh,
    );
    expect(new Set(errors).size).toBe(1);
  });

  it('keeps the private step end in line with the clock after a pause', () => {
    const m = new Match(7).start();
    for (const id of m.state.seatOrder) m.act(id, { type: 'night_choice', targetId: null });
    m.take({ state: shiftGameDeadlines(game, m.state, 60 * SECOND) });
    m.wait(60 * SECOND);
    expect(m.state.phase).toBe('night_act');
    m.wait(13 * SECOND);
    expect(m.state.phase).toBe('night_witch');
  });
});

describe('night choices', () => {
  it('kills nobody when the wolves do nothing', () => {
    const m = new Match(7).start().timeout().timeout();
    expect(m.state.phase).toBe('dawn');
    expect(m.state.aliveIds).toHaveLength(7);
  });

  it('lets the wolves choose nobody', () => {
    const m = new Match(8).start().night(null);
    expect(m.state.aliveIds).toHaveLength(8);
  });

  it('does not let the last wolf attack himself, but a pack may', () => {
    const alone = new Match(5).start();
    const wolf = alone.one('werewolf');
    expect(alone.refused(wolf, { type: 'night_choice', targetId: wolf })).toBe(true);
    const pack = new Match(9).start();
    const [first] = pack.all('werewolf');
    expect(pack.refused(first, { type: 'night_choice', targetId: 'nobody' })).toBe(true);
    expect(pack.act(first, { type: 'night_choice', targetId: first }).priv(first).night?.targetId).toBe(first);
  });

  it('gives a human wolf the final say over AI wolves', () => {
    for (let seed = 0; seed < 20; seed++) {
      restoreRandom();
      restoreRandom = seedRandom(seed);
      const m = new Match(9).start();
      const [human, ...bots] = m.all('werewolf');
      for (const seat of m.seats) seat.isBot = bots.includes(seat.id);
      const [first, second] = m.bystanders();
      for (const bot of bots) m.act(bot, { type: 'night_choice', targetId: first });
      m.act(human, { type: 'night_choice', targetId: second });
      for (const bot of bots) {
        expect(game.computeBotAction(m.state, bot, m.seats)).toMatchObject({ targetId: second });
      }
      m.timeout().timeout();
      expect(m.state.deaths.map((d) => d.playerId)).toEqual([second]);
    }
  });

  it('settles a split pack by lot among the most picked', () => {
    const victims = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      restoreRandom();
      restoreRandom = seedRandom(seed);
      const m = new Match(7).start();
      const [a, b] = m.bystanders();
      const [w1, w2] = m.all('werewolf');
      m.nightStep({ [w1]: a, [w2]: b }).timeout();
      expect(m.state.deaths).toHaveLength(1);
      victims.add(m.state.deaths[0].playerId === a ? 'first' : 'second');
    }
    expect(victims.size).toBe(2);
  });

  it('shows the seer the answer at once and does not let her check twice', () => {
    const m = new Match(8).start();
    const seer = m.one('seer');
    m.act(seer, { type: 'night_choice', targetId: m.one('werewolf') });
    m.act(seer, { type: 'night_choice', targetId: m.one('villager') });
    expect(m.priv(seer).night?.result).toEqual({ targetId: m.one('werewolf'), isWolf: true });
    expect(m.priv(seer).seerChecks).toHaveLength(1);
    expect(m.refused(seer, { type: 'night_choice', targetId: 'nobody' })).toBe(true);
  });

  it('does not let the guard protect the same player twice in a row', () => {
    const m = new Match(10).start();
    const guard = m.one('guard');
    const [a] = m.bystanders(guard);
    m.night(a, null, { [guard]: a });
    expect(m.state.aliveIds).toContain(a);
    m.toVote().allVote('abstain').timeout();
    expect(m.priv(guard).lastGuardedId).toBe(a);
    expect(m.refused(guard, { type: 'night_choice', targetId: a })).toBe(true);
    m.act(guard, { type: 'night_choice', targetId: null });
  });

  it('follows the option when guard and antidote meet', () => {
    for (const sameGuardHealDies of [true, false]) {
      const m = new Match(10, { sameGuardHealDies }).start();
      const guard = m.one('guard');
      const [a] = m.bystanders(guard);
      m.night(a, 'heal', { [guard]: a });
      expect(m.state.aliveIds.includes(a)).toBe(!sameGuardHealDies);
    }
  });

  it('tells the witch who was attacked only while she has the antidote', () => {
    const m = new Match(8).start();
    const witch = m.one('witch');
    const [a, b] = m.bystanders(witch);
    m.night(a, 'heal');
    expect(m.state.aliveIds).toContain(a);
    expect(m.priv(witch).potions).toMatchObject({ antidote: false, healedId: a });
    m.toVote().allVote('abstain').timeout();
    m.nightStep(Object.fromEntries(m.all('werewolf').map((w) => [w, b])));
    expect(m.state.phase).toBe('night_witch');
    expect(m.priv(witch).night).not.toHaveProperty('attackedId');
    expect(m.refused(witch, { type: 'night_choice', targetId: null, heal: true })).toBe(true);
  });

  it('does not let the witch poison herself', () => {
    const m = new Match(7).start().nightStep();
    const witch = m.one('witch');
    expect(m.refused(witch, { type: 'night_choice', targetId: witch })).toBe(true);
    expect(m.priv(witch).potions?.poison).toBe(true);
  });

  it('ends with the last wolf poisoned, even if he takes someone with him', () => {
    const m = new Match(5, { fifthRole: 'witch' }).start();
    m.night(m.one('seer'), m.one('werewolf')).timeout();
    expect(m.pub).toMatchObject({ phase: 'game_over', winner: 'villagers' });
  });

  it('lists a double death in seat order, whoever was poisoned', () => {
    const m = new Match(9).start();
    const [low, high] = m.bystanders(m.one('witch'), m.one('hunter'));
    m.night(high, low);
    expect(m.pub.deaths.map((d) => d.playerId)).toEqual([low, high]);
    expect(m.pub.log.at(-1)).toMatchObject({ kind: 'night', deaths: [low, high] });
    expect(m.pub.deaths.map((d) => d.cause)).toEqual(['night', 'night']);
    expect(m.state.speech ?? m.state.agenda[0]).toMatchObject({ queue: [low, high] });
  });

  it('lets an attacked hunter shoot, but not one who was also poisoned', () => {
    const attacked = new Match(7).start();
    attacked.night(attacked.one('hunter')).timeout();
    expect(attacked.state.phase).toBe('hunter');

    const both = new Match(7).start();
    both.night(both.one('hunter'), both.one('hunter')).timeout();
    expect(both.state.phase).toBe('speech');
    expect(both.state.deaths[0].cause).toBe('poison');
    expect(both.pub.deaths[0].cause).toBe('night');
  });
});

describe('the day', () => {
  it('never asks people to close their eyes while they have to use their phones', () => {
    const m = new Match(5, { fifthRole: 'witch' }).start();
    const spoken = () => {
      const clip = VOICE_CLIP_CATALOG.find((c) => c.key === m.last.voiceClip);
      expect(clip).toBeDefined();
      return `${clip?.zhText} ${clip?.enText}`;
    };
    expect(spoken()).not.toMatch(/眼|eyes/);
    m.timeout();
    expect(m.state.phase).toBe('night_witch');
    // At five she never had an antidote.
    expect(spoken()).not.toMatch(/眼|eyes|解药|elixir|antidote/);
  });

  it('gives the dawn and vote lines time to finish', () => {
    const m = new Match(7).start().night(null);
    expect(m.state.phaseDeadline! - Date.now()).toBeGreaterThan(9.2 * SECOND);
  });

  it('hears last words from first-night deaths and exiled players only', () => {
    const m = new Match(8).start();
    const [a, b] = m.bystanders(m.one('hunter'));
    m.night(a).timeout();
    expect(m.pub.speech).toMatchObject({ topic: 'last_words', speakerId: a });
    expect(m.refused(b, { type: 'end_speech' })).toBe(false);
    m.act(a, { type: 'end_speech' });
    expect(m.pub.speech?.topic).toBe('discussion');

    m.toVote().allVote(m.one('werewolf'));
    expect(m.state.phase).toBe('vote_result');
    expect(m.pub.log.at(-1)).toMatchObject({
      kind: 'vote',
      record: { outcome: 'chosen', chosenId: m.one('werewolf') },
    });
    m.timeout();
    expect(m.pub.speech).toMatchObject({ topic: 'last_words', speakerId: m.one('werewolf') });
    m.timeout();
    expect(m.state.phase).toBe('night_act');

    m.night(b).timeout();
    expect(m.pub.speech?.topic).toBe('discussion');
  });

  it('opens the discussion at a random seat in a random direction and announces both', () => {
    const openings = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      restoreRandom();
      restoreRandom = seedRandom(seed);
      const m = new Match(6).start().night(null).timeout();
      const { speakerId, queue, order } = m.pub.speech!;
      expect(order?.firstId).toBe(speakerId);
      const ring = order!.reverse ? m.state.aliveIds.toReversed() : m.state.aliveIds;
      const at = ring.indexOf(speakerId);
      expect([speakerId, ...queue]).toEqual([...ring.slice(at), ...ring.slice(0, at)]);
      openings.add(`${speakerId}${order!.reverse}`);
    }
    expect(openings.size).toBeGreaterThan(8);
  });

  it('lets tied players speak before one re-vote, then exiles nobody', () => {
    const m = new Match(6).start().night(null).toVote();
    const [a, b, ...rest] = m.state.aliveIds;
    const split = () => {
      m.act(a, { type: 'cast_vote', targetId: b });
      m.act(b, { type: 'cast_vote', targetId: a });
      for (const id of rest) m.act(id, { type: 'cast_vote', targetId: 'abstain' });
    };
    split();
    expect(m.pub.log.at(-1)).toMatchObject({ record: { outcome: 'tie', tiedIds: [a, b] } });
    m.timeout();
    expect(m.pub.speech).toMatchObject({ topic: 'tie', speakerId: a, queue: [b] });
    m.skipSpeeches();
    expect(m.pub.vote).toMatchObject({ revote: true, candidateIds: [a, b] });
    expect(m.refused(a, { type: 'cast_vote', targetId: rest[0] })).toBe(true);
    split();
    m.timeout();
    expect(m.state.phase).toBe('night_act');
    expect(m.state.aliveIds).toHaveLength(6);
  });

  it('lets people change their vote until the last one is in, and marks who ran out of time', () => {
    const m = new Match(6).start().night(null).toVote();
    const [a, b, c] = m.state.aliveIds;
    m.act(a, { type: 'cast_vote', targetId: b });
    m.act(a, { type: 'cast_vote', targetId: c });
    expect(m.priv(a).myBallot).toBe(c);
    expect(JSON.stringify(m.pub)).not.toContain('ballots');
    m.timeout();
    const entry = m.pub.log.at(-1);
    expect(entry).toMatchObject({ kind: 'vote', record: { chosenId: c, ballots: { [a]: c } } });
    expect(entry?.kind === 'vote' && entry.record.missing).toEqual(m.state.seatOrder.filter((id) => id !== a));
  });

  it('announces the hunter and the badge as steps of their own', () => {
    const m = new Match(8, { enableSheriff: true }).start().night(null).timeout();
    const [sheriff] = m.all('villager');
    for (const id of m.state.aliveIds) m.act(id, { type: 'sheriff_signup', run: id === sheriff });
    expect(m.state.phase).toBe('badge_result');
    expect(m.state.sheriffId).toBe(sheriff);
    m.timeout();
    expect([...m.pub.speech!.queue].at(-1)).toBe(sheriff);

    m.toVote().allVote(m.one('hunter')).timeout();
    expect(m.state.phase).toBe('hunter');
    expect(m.last.voiceClip).toBe('hunter_shot');
    m.act(m.one('hunter'), { type: 'hunter_shoot', targetId: sheriff });
    expect(m.state.phase).toBe('shot_result');
    expect(m.pub.log.at(-1)).toMatchObject({ kind: 'shot', targetId: sheriff, timedOut: false });
    m.timeout();
    expect(m.pub).toMatchObject({ phase: 'badge', badgeFromId: sheriff });
    m.act(sheriff, { type: 'pass_badge', targetId: m.one('seer') });
    expect(m.pub).toMatchObject({ phase: 'badge_result', sheriffId: m.one('seer') });
  });

  it('holds fire and drops the badge when nobody answers', () => {
    const m = new Match(8, { enableSheriff: true }).start().night(null).timeout();
    const hunter = m.one('hunter');
    for (const id of m.state.aliveIds) m.act(id, { type: 'sheriff_signup', run: id === hunter });
    m.toVote().allVote(hunter).timeout().timeout();
    expect(m.pub.log.at(-1)).toMatchObject({ kind: 'shot', targetId: null, timedOut: true });
    m.timeout().timeout();
    expect(m.pub.log.at(-1)).toMatchObject({ kind: 'badge', toId: null, timedOut: true });
    expect(m.state.sheriffId).toBeNull();
  });
});

describe('the sheriff', () => {
  const election = (runners: number) => {
    const m = new Match(8, { enableSheriff: true }).start().night(null).timeout();
    const candidates = m.state.aliveIds.slice(0, runners);
    for (const id of m.state.aliveIds) {
      m.act(id, { type: 'sheriff_signup', run: candidates.includes(id) });
    }
    return { m, candidates, voters: m.state.aliveIds.slice(runners) };
  };

  it('hears the candidates, lets the others vote and publishes the ballots', () => {
    const { m, candidates, voters } = election(3);
    expect(m.pub.speech).toMatchObject({ topic: 'campaign', speakerId: candidates[0] });
    m.skipSpeeches();
    expect(m.pub.vote).toMatchObject({ topic: 'sheriff', voterIds: voters });
    expect(m.refused(candidates[0], { type: 'cast_vote', targetId: candidates[0] })).toBe(true);
    m.allVote(candidates[1]);
    expect(m.state.sheriffId).toBe(candidates[1]);
    expect(m.pub.log.at(-1)).toMatchObject({
      record: { topic: 'sheriff', ballots: { [voters[0]]: candidates[1] } },
    });
  });

  it('has one re-vote on a tie and then no sheriff', () => {
    const { m, candidates, voters } = election(4);
    m.skipSpeeches();
    const tie = () =>
      voters.forEach((id, i) => m.act(id, { type: 'cast_vote', targetId: candidates[i % 2] }));
    tie();
    m.timeout();
    expect(m.pub.vote).toMatchObject({ revote: true, candidateIds: candidates.slice(0, 2) });
    m.timeout().timeout();
    expect(m.state.sheriffId).toBeNull();
    expect(m.pub.speech?.topic).toBe('discussion');
  });

  it('elects nobody without a single vote, and lets everyone vote when everyone runs', () => {
    const none = election(2).m.skipSpeeches().timeout();
    expect(none.state.sheriffId).toBeNull();
    const { m } = election(8);
    m.skipSpeeches();
    expect(m.pub.vote?.voterIds).toHaveLength(8);
  });

  it('counts the exile vote of the sheriff one and a half times', () => {
    const { m, candidates } = election(1);
    m.timeout().skipSpeeches();
    const [sheriff] = candidates;
    const [a, b, ...rest] = m.state.aliveIds.filter((id) => id !== sheriff);
    m.act(sheriff, { type: 'cast_vote', targetId: a });
    m.act(a, { type: 'cast_vote', targetId: b });
    for (const id of [b, ...rest]) m.act(id, { type: 'cast_vote', targetId: 'abstain' });
    expect(m.pub.log.at(-1)).toMatchObject({ record: { chosenId: a, sheriffId: sheriff } });
  });

  it('is not elected at small tables', () => {
    const m = new Match(5, { enableSheriff: true, fifthRole: 'guard' }).start().night(null).timeout();
    expect(m.pub.speech?.topic).toBe('discussion');
  });
});

describe('the end', () => {
  it('ends when the wolves are gone, rewards the winners and reveals everything', () => {
    const m = new Match(4).start();
    const wolf = m.one('werewolf');
    m.nightStep({ [m.all('villager')[0]]: wolf, [m.all('villager')[1]]: m.one('seer'), [m.one('seer')]: wolf });
    m.toVote();
    expect(m.pub.truth).toBeUndefined();
    m.allVote(wolf).timeout();
    expect(m.pub).toMatchObject({ phase: 'game_over', winner: 'villagers' });
    expect(m.last.scoreDeltas).toEqual(Object.fromEntries(m.bystanders().map((id) => [id, 3])));
    expect(m.pub.truth?.roles).toEqual(m.state.roles);
    expect(m.pub.truth?.nights[0].check).toEqual({ targetId: wolf, isWolf: true });
    expect(m.pub.sharpestEye).toEqual({ playerId: m.all('villager')[0], hits: 1, guesses: 1 });
    expect(m.pub.phaseDeadline).toBeUndefined();
  });

  it('ends when the wolves are as many as the others, after the result was shown', () => {
    const m = new Match(4).start().night(null);
    m.toVote().allVote(m.one('seer'));
    expect(m.state.phase).toBe('vote_result');
    m.timeout().timeout();
    expect(m.state.phase).toBe('night_act');
    m.night(m.one('villager')).timeout();
    expect(m.pub).toMatchObject({ phase: 'game_over', winner: 'werewolves' });
    expect(m.last.scoreDeltas).toEqual({ [m.one('werewolf')]: 3 });
    expect(m.pub.points).toEqual(m.last.scoreDeltas);
  });

  it('lets the hunter turn a lost match with the last shot', () => {
    const m = new Match(7).start();
    const [v1, v2] = m.all('villager');
    m.night(v1).toVote().allVote(v2).timeout().timeout();
    m.night(m.one('hunter'));
    expect(m.state.aliveIds).toHaveLength(4);
    m.timeout();
    expect(m.state.phase).toBe('hunter');
    m.act(m.one('hunter'), { type: 'hunter_shoot', targetId: m.one('werewolf') }).timeout();
    expect(m.state.phase).not.toBe('game_over');
  });
});

describe('watching after being voted out', () => {
  it('shows everything to the dead who ask, once they have nothing left to say', () => {
    const m = new Match(8).start();
    const [a, b] = m.bystanders(m.one('hunter'));
    m.night(a);
    expect(m.priv(a).canSeeTruth).toBe(false);
    m.act(a, { type: 'see_truth' });
    expect(m.priv(a).truth).toBeUndefined();
    m.timeout().act(a, { type: 'end_speech' });
    expect(m.priv(a)).toMatchObject({ canSeeTruth: true, truth: undefined });
    m.act(a, { type: 'see_truth' });
    expect(m.priv(a).truth?.roles).toEqual(m.state.roles);
    m.act(b, { type: 'see_truth' });
    expect(m.priv(b)).toMatchObject({ canSeeTruth: false, truth: undefined });
    expect(m.pub.truth).toBeUndefined();
  });
});

describe('hostile input', () => {
  const junk = [undefined, null, 0, NaN, 1e308, '', 'nobody', '__proto__', 'constructor', [], {}, true];
  const types = ['ready', 'night_choice', 'see_truth', 'sheriff_signup', 'cast_vote', 'end_speech', 'hunter_shoot', 'pass_badge', 'nonsense'];

  it('never throws, never breaks the state, and leaves it alone when it refuses', () => {
    const m = new Match(8, { enableSheriff: true });
    const seen: Record<string, number> = {};
    const hunter = m.one('hunter');
    const real = (x: unknown) => x === null || m.state.seatOrder.includes(x as string);
    for (let i = 0; i < 60 && m.state.phase !== 'game_over'; i++) {
      const { phase } = m.state;
      seen[phase] = (seen[phase] ?? 0) + 1;
      const broken: unknown[] = [];
      for (const id of seen[phase] > 2 ? [] : [...m.state.seatOrder, 'stranger', '__proto__']) {
        for (const type of types) {
          for (const value of junk) {
            const action = { type, targetId: value, run: value, heal: value } as unknown as WerewolfAction;
            const result = game.applyAction(m.state, id, action, m.seats);
            const { state } = result;
            const badgeIsPlaced =
              state.sheriffId === null || state.aliveIds.includes(state.sheriffId) || state.badgeFromId !== undefined || state.agenda.length > 0;
            const fine =
              (!result.error || state === m.state) && Object.values(state.choices).every((c) => real(c.targetId)) && badgeIsPlaced;
            if (!fine) broken.push([phase, id, action]);
          }
        }
      }
      expect(broken).toEqual([]);
      if (m.state.phase === 'sheriff_signup') {
        for (const id of m.state.aliveIds) m.act(id, { type: 'sheriff_signup', run: id === hunter });
      } else if (m.state.phase === 'vote' && m.state.vote!.topic === 'exile') {
        m.allVote(m.state.aliveIds.includes(hunter) ? hunter : 'abstain');
      } else if (m.state.phase === 'night_act' && m.state.dayNumber > 1) {
        for (const wolf of m.all('werewolf')) {
          m.act(wolf, { type: 'night_choice', targetId: m.bystanders()[0] });
        }
        m.timeout();
      } else m.timeout();
    }
    expect(Object.keys(seen)).toEqual(
      expect.arrayContaining(['role_peek', 'night_act', 'night_witch', 'dawn', 'sheriff_signup', 'speech', 'vote', 'vote_result', 'hunter', 'badge']),
    );
  });

  it('refuses a shot, a badge or a vote for someone who is not there', () => {
    const m = new Match(7).start();
    const hunter = m.one('hunter');
    m.night(hunter).timeout();
    expect(m.refused(hunter, { type: 'hunter_shoot', targetId: 'nobody' })).toBe(true);
    expect(m.refused(hunter, { type: 'hunter_shoot', targetId: hunter })).toBe(true);
    expect(m.refused(hunter, { type: 'hunter_shoot' })).toBe(true);
    m.toVote();
    expect(m.refused(hunter, { type: 'cast_vote', targetId: 'abstain' })).toBe(true);
    expect(m.refused(m.state.aliveIds[0], { type: 'cast_vote', targetId: hunter })).toBe(true);
  });
});

describe('AI players', () => {
  const tables: Array<[number, Partial<WerewolfOptions>]> = [
    [4, {}],
    [5, { fifthRole: 'witch' }],
    [5, { fifthRole: 'guard' }],
    [6, {}],
    [7, {}],
    [8, { enableSheriff: true }],
    [9, {}],
    [10, { sameGuardHealDies: false }],
    [10, { enableSheriff: true }],
  ];
  const clips = new Set(VOICE_CLIP_CATALOG.map((c) => c.key));

  it.each(tables)('play fair %i-player matches to the end %o', (players, options) => {
    const matches = 25;
    let wolfWins = 0;
    for (let seed = 1; seed <= matches; seed++) {
      const { state, scores } = simulate(game, {
        players,
        seed: seed * 7919,
        options,
        onStep: (s, step) => {
          const dead = s.deaths.map((d) => d.playerId);
          expect(new Set([...s.aliveIds, ...dead]).size).toBe(players);
          expect(s.aliveIds.length + dead.length).toBe(players);
          expect(s.phase === 'game_over' || s.phaseDeadline! > 0).toBe(true);
          if (step.voiceClip) expect(clips).toContain(step.voiceClip);
          if (s.phase === 'game_over') return;
          const pub = game.projectPublic(s);
          expect(pub.truth).toBeUndefined();
          expect(pub.points).toBeUndefined();
          expect(JSON.stringify(pub)).not.toMatch(/poison"|"roles"|suspects|choices|stepClosesAt|isWolf/);
          if (s.speech) expect([...s.aliveIds, ...dead]).toContain(s.speech.speakerId);
        },
      });
      expect(state.winner).toBeDefined();
      expect(Object.values(scores).every((v) => v === 3)).toBe(true);
      if (state.winner === 'werewolves') wolfWins += 1;
    }
    // Wide on purpose: 25 matches scatter by 10 points around the 45-65% measured over 1500 and more.
    expect(wolfWins / matches).toBeGreaterThan(0.25);
    expect(wolfWins / matches).toBeLessThan(0.85);
  });

  it('are carried by the clock when players put their phones down', () => {
    for (const players of [4, 7, 10]) {
      const absent = ['p1', 'p3'];
      const { state } = simulate(game, { players, seed: 5, absent });
      expect(state.winner).toBeDefined();
    }
  });

  it('carry a table of people who never touch their phones through every phase', () => {
    const m = new Match(7, { enableSheriff: true });
    const phases = new Set<string>();
    for (let i = 0; i < 25; i++) {
      phases.add(m.state.phase);
      m.timeout();
    }
    expect([...phases]).toEqual(['role_peek', 'night_act', 'night_witch', 'dawn', 'sheriff_signup', 'badge_result', 'speech', 'vote', 'vote_result']);
    expect(m.state.aliveIds).toHaveLength(7);
  });

  it('decide only from what their own seat may know', () => {
    const m = new Match(9).start().night(null).toVote();
    const [voter] = m.all('villager');
    const decide = () => {
      restoreRandom();
      restoreRandom = seedRandom(3);
      return game.computeBotAction(m.state, voter, m.seats);
    };
    const before = decide();
    const [wolf] = m.all('werewolf');
    const other = m.one('seer');
    m.state = { ...m.state, roles: { ...m.state.roles, [wolf]: 'seer', [other]: 'werewolf' } };
    expect(decide()).toEqual(before);
  });

  it('let the seer vote for a wolf she has found', () => {
    const m = new Match(9).start();
    const wolf = m.all('werewolf')[1];
    m.nightStep({ [m.one('seer')]: wolf }).toVote();
    expect(game.computeBotAction(m.state, m.one('seer'), m.seats)).toEqual({ type: 'cast_vote', targetId: wolf });
  });

  it('do not think better of someone because they poisoned him themselves', () => {
    const m = new Match(9).start();
    const witch = m.one('witch');
    const [wolf] = m.all('werewolf');
    const accused = m.bystanders(witch, m.one('hunter'))[0];
    m.night(null, wolf).toVote();
    const averageSuspicion = (viewer: string) => {
      let sum = 0;
      for (let i = 0; i < 300; i++) {
        sum += suspicionOf(m.pub, { ...m.priv(viewer), role: 'villager', seerChecks: [] })[accused];
      }
      return sum / 300;
    };
    // She knows the dead player may well have been a wolf, so fewer are left to find.
    expect(averageSuspicion(witch)).toBeLessThan(averageSuspicion(m.one('seer')) - 0.03);
  });

  it('see that one of two night deaths was poisoned, and could have been a wolf', () => {
    const m = new Match(9).start();
    const [wolf] = m.all('werewolf');
    const seer = m.one('seer');
    const [victim] = m.bystanders(m.one('witch'), m.one('hunter'), seer);
    m.nightStep({ ...Object.fromEntries(m.all('werewolf').map((w) => [w, victim])), [seer]: wolf });
    m.nightStep({ [m.one('witch')]: wolf }).toVote();
    // She had checked the one who died, so two wolves are left among six others.
    const suspicion = Object.values(suspicionOf(m.pub, m.priv(seer)));
    expect(suspicion.reduce((a, b) => a + b, 0)).toBeLessThan(2 + 6 * 0.1);
    expect(suspicion.reduce((a, b) => a + b, 0)).toBeGreaterThan(1.9);
  });

  it('do not poison without a reason', () => {
    for (let seed = 0; seed < 20; seed++) {
      restoreRandom();
      restoreRandom = seedRandom(seed);
      const m = new Match(8).start().nightStep();
      expect(game.computeBotAction(m.state, m.one('witch'), m.seats)).toMatchObject({ targetId: null, heal: false });
    }
  });
});
