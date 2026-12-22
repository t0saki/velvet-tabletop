import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { avalonGame, type AvalonState } from '../src/server/games/avalon.js';
import { seedRandom } from '../src/server/lib/random.js';
import { applyOptionPatch, GAME_OPTIONS } from '../src/shared/options/index.js';
import {
  isEvilRole,
  questRevealMs,
  revealedCardCount,
  type AvalonAction,
  type AvalonOptions,
  type AvalonRole,
} from '../src/shared/types/avalon.js';
import { makeSeats, simulate } from './helpers/simulate.js';

const ALL_ROLES: Partial<AvalonOptions> = {
  includeMordred: true,
  includeOberon: true,
  includeLadyOfTheLake: true,
};

let restore: () => void;
beforeEach(() => {
  restore = seedRandom(7);
});
afterEach(() => restore());

/** A table that is driven by hand; roles can be fixed by seat so that tests read plainly. */
class Table {
  state: AvalonState;
  seats;
  last: ReturnType<typeof avalonGame.applyAction>;

  constructor(players: number, options: Partial<AvalonOptions> = {}, roles?: AvalonRole[]) {
    this.seats = makeSeats(players);
    this.last = avalonGame.createInitialState(this.seats, {
      ...avalonGame.defaultOptions,
      ...options,
    });
    this.state = this.last.state;
    if (roles) {
      this.state = {
        ...this.state,
        roles: Object.fromEntries(this.state.seatOrder.map((id, i) => [id, roles[i]])),
      };
    }
  }

  get ids() {
    return this.state.seatOrder;
  }
  get pub() {
    return avalonGame.projectPublic(this.state);
  }
  priv(id: string) {
    return avalonGame.projectPrivate(this.state, id);
  }
  with(faction: 'good' | 'evil') {
    return this.ids.filter((id) => isEvilRole(this.state.roles[id]) === (faction === 'evil'));
  }
  holder(role: AvalonRole) {
    return this.ids.find((id) => this.state.roles[id] === role) as string;
  }

  act(id: string, action: AvalonAction | Record<string, unknown>) {
    this.last = avalonGame.applyAction(this.state, id, action as AvalonAction, this.seats);
    this.state = this.last.state;
    return this.last;
  }
  /** Let the running clock expire. */
  expire() {
    const step = avalonGame.onTick?.(this.state, (this.state.phaseDeadline ?? 0) + 1, this.seats);
    if (!step) throw new Error(`no clock in ${this.state.phase}`);
    this.last = step;
    this.state = step.state;
    return step;
  }
  ready() {
    for (const id of this.ids) this.act(id, { type: 'peek_ready' });
    return this;
  }
  propose(team: string[]) {
    return this.act(this.pub.leaderId, { type: 'propose_team', teamIds: team });
  }
  vote(vote: 'approve' | 'reject', voters = this.ids) {
    for (const id of voters) this.act(id, { type: 'cast_vote', vote });
  }
  /** One full quest: everyone approves, the listed saboteurs play a fail. */
  quest(team: string[], saboteurs: string[] = []) {
    this.propose(team);
    this.vote('approve');
    this.expire();
    for (const id of team) {
      this.act(id, { type: 'submit_quest', card: saboteurs.includes(id) ? 'fail' : 'success' });
    }
    this.expire();
    this.expire();
  }
  winThree() {
    while (this.state.phase === 'team_propose') {
      this.quest(this.with('good').slice(0, this.state.quests[this.state.questIndex].teamSize));
    }
  }
}

describe('setup', () => {
  it('uses the official team sizes, two fails on quest 4 from 7 players, and evil counts', () => {
    const expected: Record<number, [number[], number, number]> = {
      5: [[2, 3, 2, 3, 3], 1, 2],
      6: [[2, 3, 4, 3, 4], 1, 2],
      7: [[2, 3, 3, 4, 4], 2, 3],
      8: [[3, 4, 4, 5, 5], 2, 3],
      9: [[3, 4, 4, 5, 5], 2, 3],
      10: [[3, 4, 4, 5, 5], 2, 4],
    };
    for (const [n, [sizes, fourth, evil]] of Object.entries(expected)) {
      const { pub, state } = new Table(Number(n));
      expect(pub.quests.map((q) => q.teamSize)).toEqual(sizes);
      expect(pub.quests.map((q) => q.requiredFails)).toEqual([1, 1, 1, fourth, 1]);
      expect(Object.values(state.roles).filter(isEvilRole)).toHaveLength(evil);
      expect([...pub.roleDeck].sort()).toEqual(Object.values(state.roles).sort());
    }
  });

  it('shows each role exactly what it may know', () => {
    const t = new Table(10, ALL_ROLES);
    const sees = (role: AvalonRole) => t.priv(t.holder(role)).sees.map((s) => s.playerId);
    const at = (...roles: AvalonRole[]) => t.ids.filter((id) => roles.includes(t.state.roles[id]));
    expect(sees('merlin')).toEqual(at('assassin', 'morgana', 'oberon'));
    expect(sees('percival')).toEqual(at('merlin', 'morgana'));
    expect(sees('assassin')).toEqual(at('morgana', 'mordred'));
    expect(sees('oberon')).toEqual([]);
    expect(sees('loyal')).toEqual([]);
  });

  it('says which chosen roles did not fit (AV-16)', () => {
    expect(new Table(5, ALL_ROLES).pub.leftOutRoles).toEqual(['mordred', 'oberon']);
    expect(new Table(7, ALL_ROLES).pub.leftOutRoles).toEqual(['oberon']);
    expect(new Table(10, ALL_ROLES).pub.leftOutRoles).toEqual([]);
  });

  it('gives the role check a deadline and names who is missing (AV-13)', () => {
    const t = new Table(6);
    for (const id of t.ids.slice(1)) t.act(id, { type: 'peek_ready' });
    expect(t.pub.waitingIds).toEqual([t.ids[0]]);
    t.expire();
    expect(t.state.phase).toBe('team_propose');
  });

  it('takes the discussion time from the lobby', () => {
    const t = new Table(5, { discussionSec: 300 }).ready();
    expect((t.state.phaseDeadline as number) - Date.now()).toBeGreaterThan(299_000);
    const patch = (discussionSec: unknown) =>
      applyOptionPatch(GAME_OPTIONS.avalon, avalonGame.defaultOptions as never, { discussionSec });
    expect(patch(120).discussionSec).toBe(120);
    expect(patch(1).discussionSec).toBe(180);
  });

  it('has a lobby control for every option, and its default is one of the choices', () => {
    const defaults = avalonGame.defaultOptions as unknown as Record<string, unknown>;
    expect(GAME_OPTIONS.avalon.map((o) => o.key).sort()).toEqual(Object.keys(defaults).sort());
    for (const o of GAME_OPTIONS.avalon) {
      if (o.kind === 'choice') expect(o.choices.map((c) => c.value)).toContain(defaults[o.key]);
    }
  });
});

describe('teams', () => {
  it('shows the leader’s picks to everyone while they are being made', () => {
    const t = new Table(5).ready();
    t.act(t.pub.leaderId, { type: 'draft_team', teamIds: [t.ids[3]] });
    expect(t.pub.draftTeamIds).toEqual([t.ids[3]]);
    expect(t.state.phase).toBe('team_propose');
    const other = t.ids.find((id) => id !== t.pub.leaderId) as string;
    expect(t.act(other, { type: 'draft_team', teamIds: [other] }).error).toBeDefined();
    expect(t.pub.draftTeamIds).toEqual([t.ids[3]]);
  });

  it('sends out the leader’s own complete pick when the clock runs out (AV-8)', () => {
    const t = new Table(5).ready();
    const team = [t.ids[2], t.ids[4]];
    t.act(t.pub.leaderId, { type: 'draft_team', teamIds: team });
    t.expire();
    expect(t.pub).toMatchObject({ phase: 'team_vote', teamIds: team, proposedBy: 'clock' });
  });

  it('passes the lead on without a rejection when nothing complete was picked', () => {
    const t = new Table(5).ready();
    const [first, second] = [t.pub.leaderId, t.pub.nextLeaderIds[0]];
    t.act(first, { type: 'draft_team', teamIds: [t.ids[0]] });
    t.expire();
    expect(t.pub).toMatchObject({
      phase: 'team_propose',
      leaderId: second,
      rejectTrack: 0,
      draftTeamIds: [],
      notice: { kind: 'lead_passed', playerId: first },
    });
  });

  it('proposes at random only after a full circle of absent leaders', () => {
    const t = new Table(5).ready();
    for (let i = 0; i < 4; i++) {
      t.expire();
      expect(t.state.phase).toBe('team_propose');
    }
    t.expire();
    expect(t.pub).toMatchObject({ phase: 'team_vote', proposedBy: 'random', rejectTrack: 0 });
    expect(new Set(t.pub.teamIds).size).toBe(2);
    // Nobody votes, the team falls, and the next absent leader does not cost another circle.
    t.expire();
    t.expire();
    t.expire();
    expect(t.pub).toMatchObject({ phase: 'team_vote', proposedBy: 'random', rejectTrack: 1 });
  });
});

describe('votes', () => {
  it('leaves the rest of the discussion time for the vote when a leader is quick', () => {
    const clockAfter = (discussionSec: number) => {
      const t = new Table(5, { discussionSec }).ready();
      t.propose(t.ids.slice(0, 2));
      return Math.round(((t.state.phaseDeadline as number) - Date.now()) / 1_000);
    };
    expect(clockAfter(300)).toBe(300);
    expect(clockAfter(90)).toBe(90);
    const t = new Table(5, { discussionSec: 300 }).ready();
    t.act(t.pub.leaderId, { type: 'draft_team', teamIds: t.ids.slice(0, 2) });
    const { phaseDeadline } = t.state;
    t.expire();
    expect((t.state.phaseDeadline as number) - (phaseDeadline as number)).toBeLessThan(91_000);
  });

  it.each([
    [5, 3], [6, 4], [7, 4], [8, 5], [9, 5], [10, 6],
  ])('with %i players a team needs %i approvals; a tie is not enough', (players, needed) => {
    for (const yes of [needed - 1, needed]) {
      const t = new Table(players).ready();
      t.propose(t.ids.slice(0, t.state.quests[0].teamSize));
      t.vote('reject', t.ids.slice(yes));
      t.vote('approve', t.ids.slice(0, yes));
      expect(t.pub.voteResult?.approved).toBe(yes === needed);
    }
  });

  it('keeps votes hidden until all are in, then turns them over together', () => {
    const t = new Table(5).ready();
    t.propose(t.ids.slice(0, 2));
    t.act(t.ids[4], { type: 'cast_vote', vote: 'reject' });
    t.act(t.ids[0], { type: 'cast_vote', vote: 'approve' });
    expect(t.pub.waitingIds).toEqual(t.ids.slice(1, 4));
    expect(t.pub.voteResult).toBeUndefined();
    expect(JSON.stringify(t.pub)).not.toMatch(/approve|reject"/);
    t.vote('approve', t.ids.slice(1, 4));
    expect(t.state.phase).toBe('vote_reveal');
    expect(t.pub.voteResult?.votes[t.ids[4]]).toBe('reject');
    expect(t.pub.voteHistory).toEqual([]);
    t.expire();
    expect(t.state.phase).toBe('quest_execute');
    expect(t.pub.voteHistory).toHaveLength(1);
  });

  it('lets a player change a vote until the last one is in (AV-9)', () => {
    const t = new Table(5).ready();
    t.propose(t.ids.slice(0, 2));
    t.act(t.ids[0], { type: 'cast_vote', vote: 'approve' });
    t.act(t.ids[0], { type: 'cast_vote', vote: 'reject' });
    expect(t.priv(t.ids[0]).myVote).toBe('reject');
    t.vote('approve', t.ids.slice(1));
    expect(t.pub.voteResult?.votes[t.ids[0]]).toBe('reject');
    expect(t.act(t.ids[0], { type: 'cast_vote', vote: 'approve' }).error).toBeDefined();
  });

  it('records a missed vote as no vote, which does not help the team (AV-8)', () => {
    const t = new Table(6).ready();
    t.propose(t.ids.slice(0, 2));
    t.vote('approve', t.ids.slice(0, 3));
    t.expire();
    expect(t.state.phase).toBe('vote_reveal');
    expect(Object.values(t.pub.voteResult?.votes ?? {})).toEqual([
      'approve', 'approve', 'approve', 'none', 'none', 'none',
    ]);
    // Three of six is not more than half.
    expect(t.pub.voteResult?.approved).toBe(false);
    t.expire();
    expect(t.pub).toMatchObject({ phase: 'team_propose', rejectTrack: 1 });
  });

  it('hands evil the match after five rejections in a row, with the last vote on show', () => {
    const t = new Table(5).ready();
    for (let i = 0; i < 5; i++) {
      t.propose(t.ids.slice(0, 2));
      t.vote('reject');
      expect(t.state.phase).toBe('vote_reveal');
      t.expire();
    }
    expect(t.pub).toMatchObject({ phase: 'game_over', winner: 'evil' });
    expect(t.last.scoreDeltas).toEqual(Object.fromEntries(t.with('evil').map((id) => [id, 2])));
  });
});

describe('quests', () => {
  function onQuest(players = 5) {
    const t = new Table(players).ready();
    const [evil] = t.with('evil');
    const team = [evil, ...t.with('good')].slice(0, t.state.quests[0].teamSize);
    t.propose(team);
    t.vote('approve');
    t.expire();
    return { t, evil, good: team[1], team };
  }

  it('answers a good player’s fail exactly like any other card, and counts it as a success', () => {
    const { t, evil, good } = onQuest();
    const reply = t.act(good, { type: 'submit_quest', card: 'fail' });
    expect(reply.error).toBeUndefined();
    t.act(evil, { type: 'submit_quest', card: 'success' });
    expect(t.pub.questCards).toEqual(['success', 'success']);
  });

  it('shows who still has to play, not what was played, and keeps the first card', () => {
    const { t, evil, good } = onQuest();
    const [fail, success] = (['fail', 'success'] as const).map((card) =>
      avalonGame.applyAction(t.state, evil, { type: 'submit_quest', card }, t.seats),
    );
    expect(avalonGame.projectPublic(fail.state)).toEqual(avalonGame.projectPublic(success.state));
    expect([fail.sfx, fail.voiceClip]).toEqual([success.sfx, success.voiceClip]);

    t.act(evil, { type: 'submit_quest', card: 'fail' });
    expect(t.pub.waitingIds).toEqual([good]);
    expect(t.pub.questCards).toBeUndefined();
    t.act(evil, { type: 'submit_quest', card: 'success' });
    t.act(good, { type: 'submit_quest', card: 'success' });
    expect(t.pub.questCards).toContain('fail');
  });

  it('announces the result only after the last card (AV-15)', () => {
    const { t, evil, good } = onQuest();
    t.act(evil, { type: 'submit_quest', card: 'fail' });
    const reveal = t.act(good, { type: 'submit_quest', card: 'success' });
    expect(reveal.voiceClip).toBeUndefined();
    expect(t.state.phase).toBe('quest_reveal');
    expect(t.pub.quests[0]).toMatchObject({ status: 'active', failCount: 0 });
    const result = t.expire();
    expect(result.voiceClip).toBe('quest_fail');
    expect(t.pub.quests[0]).toMatchObject({ status: 'fail', failCount: 1, teamIds: t.pub.teamIds });
  });

  it('works out the open cards from the clock alone, so a repaint cannot restart it (AV-7)', () => {
    const total = questRevealMs(3);
    const open = [total, total - 1_700, total - 1_900, total - 3_200, total - 4_500, 0];
    expect(open.map((left) => revealedCardCount(3, left))).toEqual([0, 0, 1, 2, 3, 3]);
  });

  it('counts a missing card as a success and says so only after the match', () => {
    const { t, evil, team } = onQuest();
    t.expire();
    expect(t.pub.questCards).toEqual(['success', 'success']);
    expect(JSON.stringify(t.pub)).not.toContain('none');
    t.expire();
    t.expire();
    while (t.state.phase !== 'game_over') t.expire();
    expect(t.pub.secrets?.questCards[0]).toEqual({ [evil]: 'none', [team[1]]: 'none' });
  });

  it('needs two fails on the fourth quest from 7 players', () => {
    const t = new Table(7).ready();
    const [evil] = t.with('evil');
    const good = t.with('good');
    t.quest(good.slice(0, 2));
    t.quest([evil, good[0], good[1]], [evil]);
    t.quest(good.slice(0, 3));
    t.quest([evil, ...good.slice(0, 3)], [evil]);
    expect(t.state.quests[3]).toMatchObject({ status: 'success', failCount: 1 });
    expect(t.state.phase).toBe('assassin_shot');
  });

  it('ends with an evil win after three failed quests', () => {
    const t = new Table(5).ready();
    const [evil] = t.with('evil');
    while (t.state.phase !== 'game_over') {
      const size = t.state.quests[t.state.questIndex].teamSize;
      t.quest([evil, ...t.with('good')].slice(0, size), [evil]);
    }
    expect(t.pub.winner).toBe('evil');
    expect(t.last.scoreDeltas).toEqual(Object.fromEntries(t.with('evil').map((id) => [id, 2])));
    expect(t.pub.secrets?.questCards).toHaveLength(3);
    expect(t.pub.secrets?.questCards[0][evil]).toBe('fail');
    expect(t.pub.secrets?.roles).toEqual(t.state.roles);
  });
});

describe('Lady of the Lake', () => {
  function atLady() {
    const t = new Table(7, { includeMordred: true, includeLadyOfTheLake: true }).ready();
    const good = t.with('good');
    t.quest(good.slice(0, 2));
    expect(t.state.phase).toBe('team_propose');
    t.quest(good.slice(0, 3));
    expect(t.state.phase).toBe('lady_peek');
    return t;
  }

  it('stays out of games with fewer than 7 players', () => {
    expect(new Table(6, { includeLadyOfTheLake: true }).pub.lady).toBeUndefined();
  });

  it('tells only the holder, gives them time to read, and hands the Lady on (AV-21)', () => {
    const t = atLady();
    const holder = t.pub.lady?.holderId as string;
    const target = t.ids.find((id) => id !== holder && t.state.roles[id] === 'mordred') ?? t.holder('morgana');
    expect(t.act(target, { type: 'lady_inspect', targetId: holder }).error).toBeDefined();
    expect(t.act(holder, { type: 'lady_inspect', targetId: holder }).error).toBeDefined();
    t.act(holder, { type: 'lady_inspect', targetId: target });

    expect(t.pub).toMatchObject({ phase: 'lady_result', waitingIds: [holder] });
    expect(t.priv(holder).ladyFindings).toEqual([{ targetId: target, faction: 'evil', questIndex: 1 }]);
    for (const id of t.ids) if (id !== holder) expect(t.priv(id).ladyFindings).toEqual([]);
    expect(t.pub.lady).toEqual({
      holderId: target,
      testedIds: [holder, target],
      history: [{ questIndex: 1, holderId: holder, targetId: target }],
    });
    expect(JSON.stringify(t.pub.lady)).not.toMatch(/evil|good/);

    t.act(target, { type: 'lady_done' });
    expect(t.state.phase).toBe('lady_result');
    t.act(holder, { type: 'lady_done' });
    expect(t.pub).toMatchObject({ phase: 'team_propose', questIndex: 2 });
  });

  it('is simply not used when the holder runs out of time', () => {
    const t = atLady();
    const holder = t.pub.lady?.holderId as string;
    t.expire();
    expect(t.pub).toMatchObject({
      phase: 'team_propose',
      questIndex: 2,
      notice: { kind: 'lady_unused', playerId: holder },
    });
    expect(t.pub.lady).toMatchObject({ holderId: holder, history: [] });
  });
});

describe('the Assassin', () => {
  function atShot() {
    const t = new Table(5).ready();
    t.winThree();
    expect(t.state.phase).toBe('assassin_shot');
    return t;
  }

  it('keeps the Assassin secret until the last strike', () => {
    const t = new Table(5).ready();
    expect(t.pub.assassinId).toBeUndefined();
    t.winThree();
    expect(t.pub.assassinId).toBe(t.holder('assassin'));
    expect(t.pub.secrets).toBeUndefined();
  });

  it('shows the target first and the outcome after a pause', () => {
    const t = atShot();
    const [assassin, merlin] = [t.holder('assassin'), t.holder('merlin')];
    t.act(assassin, { type: 'assassinate', targetId: merlin });
    expect(t.pub).toMatchObject({ phase: 'assassin_reveal', assassinTargetId: merlin });
    expect(t.pub.winner).toBeUndefined();
    expect(t.pub.points).toBeUndefined();
    t.expire();
    expect(t.pub).toMatchObject({ phase: 'game_over', winner: 'evil' });
    expect(t.last.scoreDeltas).toEqual({ [assassin]: 3, [t.holder('morgana')]: 2 });
    expect(t.pub.points).toEqual(t.last.scoreDeltas);
  });

  it('gives good the match when the Assassin picks someone else', () => {
    const t = atShot();
    t.act(t.holder('assassin'), { type: 'assassinate', targetId: t.holder('percival') });
    t.expire();
    expect(t.pub.winner).toBe('good');
    expect(t.last.scoreDeltas).toEqual({
      [t.holder('merlin')]: 3,
      [t.holder('percival')]: 2,
      [t.holder('loyal')]: 2,
    });
  });

  it('gives good the match when the Assassin never strikes, instead of shooting for them (AV-8)', () => {
    const t = atShot();
    expect((t.state.phaseDeadline as number) - Date.now()).toBeGreaterThan(120_000);
    t.expire();
    expect(t.pub).toMatchObject({ phase: 'game_over', winner: 'good' });
    expect(t.pub.assassinTargetId).toBeUndefined();
  });

  it('refuses the Assassin’s own side and strangers', () => {
    const t = atShot();
    const assassin = t.holder('assassin');
    for (const targetId of [assassin, t.holder('morgana'), 'ghost']) {
      expect(t.act(assassin, { type: 'assassinate', targetId }).error).toBeDefined();
    }
    expect(t.act(t.holder('merlin'), { type: 'assassinate', targetId: assassin }).error).toBeDefined();
    expect(t.state.phase).toBe('assassin_shot');
  });
});

describe('hostile and late input', () => {
  const JUNK = [undefined, null, NaN, -1, 1.5, 1e300, '', '__proto__', 'constructor', {}, [], ['__proto__'], true, 'p1', ['p1', 'p1'], ['p1', null], Array(5_000).fill('p1')];
  const TYPES = ['peek_ready', 'draft_team', 'propose_team', 'cast_vote', 'submit_quest', 'lady_inspect', 'lady_done', 'assassinate', '__proto__', '', 5];

  /** What is wrong with a state after a junk action, if anything. */
  function damage(before: AvalonState, reply: ReturnType<typeof avalonGame.applyAction>) {
    const { state, error } = reply;
    if (error && (state !== before || !error.zh || !error.en)) return 'bad refusal';
    if (Object.values(state.votes).some((v) => v !== 'approve' && v !== 'reject')) return 'bad vote';
    if (Object.values(state.questCards).some((c) => c !== 'success' && c !== 'fail')) return 'bad card';
    const named = [...state.teamIds, ...state.draftTeamIds, state.assassinTargetId ?? 'p1'];
    if (named.some((id) => !state.seatOrder.includes(id))) return 'unknown player';
    return null;
  }

  it('never throws, never changes the state on a refusal, and never mutates (AV-19)', () => {
    const phases = new Set<string>();
    const problems: string[] = [];
    const tryJunk = (state: AvalonState) => {
      if (phases.has(state.phase)) return;
      phases.add(state.phase);
      const before = JSON.stringify(state);
      for (const actor of [...state.seatOrder, 'ghost', '__proto__']) {
        for (const type of TYPES) {
          for (const junk of JUNK) {
            const action = { type, teamIds: junk, vote: junk, card: junk, targetId: junk };
            const found = damage(state, avalonGame.applyAction(state, actor, action as never, []));
            if (found) problems.push(`${state.phase} ${actor} ${type} ${String(junk)}: ${found}`);
          }
        }
      }
      expect(JSON.stringify(state)).toBe(before);
    };
    for (let seed = 1; phases.size < 12 && seed < 40; seed++) {
      simulate(avalonGame, { players: 7, seed, options: ALL_ROLES, onStep: tryJunk });
    }
    expect(phases.size).toBe(12);
    expect(problems).toEqual([]);
  });
});

describe('whole matches with AI players', () => {
  const SECRET = /"(merlin|percival|morgana|mordred|oberon|assassin|minion|loyal|evil|good)"/;

  function checkState(state: AvalonState) {
    const pub = avalonGame.projectPublic(state);
    if (state.phase === 'game_over') {
      expect(pub.secrets?.roles).toEqual(state.roles);
      return;
    }
    expect(state.phaseDeadline).toBeTypeOf('number');
    expect(pub.points).toBeUndefined();
    // The announcer's deck is public; who holds which role is not.
    const { roleDeck, leftOutRoles, phase, assassinId, ...rest } = pub;
    expect(JSON.stringify(rest)).not.toMatch(SECRET);
    if (!phase.startsWith('assassin')) expect(assassinId).toBeUndefined();
    if (phase === 'team_vote') expect(pub.voteResult).toBeUndefined();
    if (phase === 'quest_execute') expect(pub.questCards).toBeUndefined();
    expect(pub.rejectTrack).toBeLessThan(5);
    if (pub.teamIds.length > 0) expect(pub.teamIds).toHaveLength(pub.quests[pub.questIndex].teamSize);
    // Swapping two hidden roles must not change anything on the TV.
    if (!phase.startsWith('assassin')) {
      const [a, b] = state.seatOrder;
      const swapped = { ...state, roles: { ...state.roles, [a]: state.roles[b], [b]: state.roles[a] } };
      expect(avalonGame.projectPublic(swapped)).toEqual(pub);
    }
  }

  it.each([5, 6, 7, 8, 9, 10])('%i players finish cleanly', (players) => {
    for (const seed of [1, 2, 3]) {
      const { state, scores } = simulate(avalonGame, {
        players,
        seed,
        options: seed === 1 ? {} : ALL_ROLES,
        onStep: checkState,
      });
      const winners = state.seatOrder.filter(
        (id) => isEvilRole(state.roles[id]) === (state.winner === 'evil'),
      );
      expect(Object.keys(scores).sort()).toEqual([...winners].sort());
      for (const points of Object.values(scores)) expect([2, 3]).toContain(points);
    }
  });

  it('carries on with absent players, and even with nobody at all', () => {
    simulate(avalonGame, { players: 6, seed: 5, absent: ['p2', 'p5'], onStep: checkState });
    const everyone = makeSeats(5).map((s) => s.id);
    const { state } = simulate(avalonGame, { players: 5, seed: 5, absent: everyone, onStep: checkState });
    expect(state.winner).toBe('evil');
    expect(state.voteHistory.every((v) => Object.values(v.votes).every((x) => x === 'none'))).toBe(true);
  });

  it('is balanced: evil does not run away with every match (AV-12)', () => {
    let evil = 0;
    const games = 60;
    for (let seed = 100; seed < 100 + games; seed++) {
      if (simulate(avalonGame, { players: 5 + (seed % 3), seed }).state.winner === 'evil') evil += 1;
    }
    expect(evil / games).toBeGreaterThan(0.3);
    expect(evil / games).toBeLessThan(0.8);
  });

  it('decides with nothing but its own seat’s knowledge', () => {
    // Two loyal knights must act the same whichever hidden player is evil.
    const roles: AvalonRole[] = ['loyal', 'merlin', 'percival', 'assassin', 'morgana'];
    const other: AvalonRole[] = ['loyal', 'assassin', 'morgana', 'merlin', 'percival'];
    const choices = [roles, other].map((deal) => {
      const t = new Table(5, {}, deal);
      t.state = { ...t.state, leaderCursor: 0 };
      t.ready();
      const undo = seedRandom(99);
      const picks = Array.from({ length: 20 }, () => avalonGame.computeBotAction(t.state, 'p1', t.seats));
      undo();
      return picks;
    });
    expect(choices[0]).toEqual(choices[1]);
  });

  it('a knight told by the Lady that someone is evil votes that team down', () => {
    const t = new Table(7, { includeLadyOfTheLake: true }, [
      'loyal', 'loyal', 'merlin', 'percival', 'assassin', 'morgana', 'minion',
    ]).ready();
    t.state = {
      ...t.state,
      lady: {
        holderId: 'p5',
        testedIds: ['p1', 'p5'],
        findings: [{ questIndex: 1, holderId: 'p1', targetId: 'p5', faction: 'evil' }],
      },
    };
    t.propose(['p1', 'p5']);
    for (let i = 0; i < 30; i++) {
      expect(avalonGame.computeBotAction(t.state, 'p1', t.seats)).toEqual({ type: 'cast_vote', vote: 'reject' });
    }
  });

  it('good leaders leave out players they know are evil once a quest has been played', () => {
    const t = new Table(5).ready();
    t.quest(t.with('good').slice(0, 2));
    t.state = { ...t.state, leaderCursor: t.ids.indexOf(t.holder('merlin')) };
    for (let i = 0; i < 30; i++) {
      const action = avalonGame.computeBotAction(t.state, t.holder('merlin'), t.seats);
      if (action?.type !== 'draft_team') throw new Error('expected a team');
      expect(action.teamIds.some((id) => t.with('evil').includes(id))).toBe(false);
    }
  });

  it('gives people time to watch: bots do not act during reveals and pace themselves', () => {
    const t = new Table(5).ready();
    t.propose(t.ids.slice(0, 2));
    t.vote('approve');
    for (const id of t.ids) expect(avalonGame.computeBotAction(t.state, id, t.seats)).toBeNull();
    t.state = { ...t.state, phase: 'assassin_shot' };
    expect(avalonGame.botPaceMs?.(t.state)[0]).toBeGreaterThanOrEqual(6_000);
  });
});

it('skipping from the host menu works in every phase and always ends the match', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const t = new Table(7, ALL_ROLES);
    for (let i = 0; i < 400 && t.state.phase !== 'game_over'; i++) {
      t.state = avalonGame.forceSkipCurrent(t.state, t.seats).state;
    }
    expect(t.state.phase).toBe('game_over');
    expect(avalonGame.forceSkipCurrent(t.state, t.seats).state).toBe(t.state);
  } finally {
    vi.useRealTimers();
  }
});
