import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import {
  VOTE_REVEAL,
  isEvilRole,
  questRevealMs,
  type AvalonAction,
  type AvalonCard,
  type AvalonFaction,
  type AvalonLadyInspection,
  type AvalonOptions,
  type AvalonPhase,
  type AvalonPrivateState,
  type AvalonPublicState,
  type AvalonQuestRecord,
  type AvalonRole,
  type AvalonVote,
  type AvalonVoteEntry,
} from '../../shared/types/avalon.js';
import { decideForSeat } from '../data/avalonBots.js';
import { shuffle, randomInt } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const CLOCK_MS = {
  role_peek: 90_000,
  team_vote: 90_000,
  vote_reveal: VOTE_REVEAL.totalMs,
  quest_execute: 60_000,
  quest_result: 5_500,
  lady_peek: 60_000,
  lady_result: 20_000,
  assassin_shot: 240_000,
  assassin_reveal: 5_000,
} as const;

const QUEST_TEAM_SIZES: Record<number, number[]> = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

const EVIL_COUNTS: Record<number, number> = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 };

const LADY_MIN_PLAYERS = 7;
/** The Lady is used after the second, third and fourth quest. */
const LADY_AFTER_QUESTS = [1, 2, 3];
const MAX_REJECTIONS = 5;

export interface AvalonState {
  options: AvalonOptions;
  phase: AvalonPhase;
  phaseDeadline?: number;
  seatOrder: string[];
  roles: Record<string, AvalonRole>;
  leftOutRoles: AvalonRole[];
  readyIds: string[];

  questIndex: number;
  quests: AvalonQuestRecord[];
  leaderCursor: number;
  rejectTrack: number;
  /** Leaders in a row who let the clock run out with nothing picked. */
  idleLeaders: number;
  notice?: AvalonPublicState['notice'];

  draftTeamIds: string[];
  teamIds: string[];
  proposedBy: AvalonPublicState['proposedBy'];

  votes: Record<string, AvalonVote>;
  voteResult?: AvalonVoteEntry;
  voteHistory: AvalonVoteEntry[];

  questCards: Record<string, AvalonCard>;
  /** The same cards without names, in the order they are turned over. */
  shuffledCards?: AvalonCard[];
  questLog: Array<Record<string, AvalonCard | 'none'>>;

  lady?: {
    holderId: string;
    testedIds: string[];
    findings: Array<AvalonLadyInspection & { faction: AvalonFaction }>;
  };

  assassinTargetId?: string;
  winner?: AvalonFaction;
  winReason?: LocalizedText;
  points?: Record<string, number>;
}

type Step = GameStep<AvalonState>;

const factionOf = (state: AvalonState, id: string): AvalonFaction =>
  isEvilRole(state.roles[id]) ? 'evil' : 'good';
const leaderOf = (state: AvalonState) => state.seatOrder[state.leaderCursor];
const teamSizeOf = (state: AvalonState) => state.quests[state.questIndex].teamSize;
const assassinOf = (state: AvalonState) =>
  state.seatOrder.find((id) => state.roles[id] === 'assassin') as string;
const inSeatOrder = (state: AvalonState, ids: string[]) =>
  state.seatOrder.filter((id) => ids.includes(id));

// ---------------------------------------------------------------- setup

function dealRoles(count: number, options: AvalonOptions) {
  const evilTotal = EVIL_COUNTS[count];
  const good: AvalonRole[] = ['merlin'];
  if (options.includePercivalMorgana) good.push('percival');
  while (good.length < count - evilTotal) good.push('loyal');

  const wanted: AvalonRole[] = ['assassin'];
  if (options.includePercivalMorgana) wanted.push('morgana');
  if (options.includeMordred) wanted.push('mordred');
  if (options.includeOberon) wanted.push('oberon');
  const evil = wanted.slice(0, evilTotal);
  while (evil.length < evilTotal) evil.push('minion');

  return { deck: [...good, ...evil], leftOutRoles: wanted.slice(evilTotal) };
}

function createQuests(count: number): AvalonQuestRecord[] {
  return QUEST_TEAM_SIZES[count].map((teamSize, questIndex) => ({
    questIndex,
    teamSize,
    requiredFails: count >= 7 && questIndex === 3 ? 2 : 1,
    status: questIndex === 0 ? 'active' : 'pending',
    teamIds: [],
    failCount: 0,
  }));
}

// ---------------------------------------------------------------- phases

function openProposal(state: AvalonState, now: number, notice?: AvalonState['notice']): Step {
  return {
    state: {
      ...state,
      phase: 'team_propose',
      phaseDeadline: now + state.options.discussionSec * 1_000,
      notice,
      draftTeamIds: [],
      teamIds: [],
      proposedBy: 'leader',
      votes: {},
      voteResult: undefined,
      questCards: {},
      shuffledCards: undefined,
    },
  };
}

const passLead = (state: AvalonState): AvalonState => ({
  ...state,
  leaderCursor: (state.leaderCursor + 1) % state.seatOrder.length,
});

function openVote(
  state: AvalonState,
  team: string[],
  proposedBy: AvalonState['proposedBy'],
  now: number,
): Step {
  return {
    state: {
      ...state,
      phase: 'team_vote',
      // A quick leader, often an AI, must not cut the table's discussion short.
      phaseDeadline: Math.max(now + CLOCK_MS.team_vote, state.phaseDeadline ?? 0),
      idleLeaders: proposedBy === 'random' ? state.idleLeaders : 0,
      notice: undefined,
      draftTeamIds: [],
      teamIds: inSeatOrder(state, team),
      proposedBy,
      votes: {},
    },
    voiceClip: 'team_vote',
    sfx: 'cardSlide',
  };
}

function leaderTimeout(state: AvalonState, now: number): Step {
  const size = teamSizeOf(state);
  if (state.draftTeamIds.length === size) return openVote(state, state.draftTeamIds, 'clock', now);

  const idleLeaders = state.idleLeaders + 1;
  if (idleLeaders >= state.seatOrder.length) {
    const team = shuffle(state.seatOrder).slice(0, size);
    return openVote({ ...state, idleLeaders }, team, 'random', now);
  }
  return openProposal(passLead({ ...state, idleLeaders }), now, {
    kind: 'lead_passed',
    playerId: leaderOf(state),
  });
}

function revealVotes(state: AvalonState, now: number): Step {
  const approvals = Object.values(state.votes).filter((v) => v === 'approve').length;
  return {
    state: {
      ...state,
      phase: 'vote_reveal',
      phaseDeadline: now + CLOCK_MS.vote_reveal,
      voteResult: {
        questIndex: state.questIndex,
        attempt: state.rejectTrack + 1,
        leaderId: leaderOf(state),
        teamIds: state.teamIds,
        votes: Object.fromEntries(state.seatOrder.map((id) => [id, state.votes[id] ?? 'none'])),
        approved: approvals > state.seatOrder.length / 2,
      },
    },
    sfx: 'revealDrum',
  };
}

function settleVote(state: AvalonState, now: number): Step {
  const result = state.voteResult as AvalonVoteEntry;
  const next: AvalonState = {
    ...state,
    voteResult: undefined,
    voteHistory: [...state.voteHistory, result],
  };
  if (result.approved) {
    return {
      state: { ...next, phase: 'quest_execute', phaseDeadline: now + CLOCK_MS.quest_execute },
      voiceClip: 'quest_start',
      sfx: 'cardSlide',
    };
  }
  const rejectTrack = state.rejectTrack + 1;
  if (rejectTrack >= MAX_REJECTIONS) {
    return finish({ ...next, rejectTrack }, 'evil', {
      zh: '连续五支队伍都没通过，坏人赢了。',
      en: 'Five teams in a row were voted down.',
    });
  }
  return openProposal(passLead({ ...next, rejectTrack }), now);
}

function revealQuest(state: AvalonState, now: number): Step {
  const log = Object.fromEntries(
    state.teamIds.map((id) => [id, state.questCards[id] ?? 'none'] as const),
  );
  // A card the clock had to play counts as a success, and nobody is told until the match is over.
  const cards = Object.values(log).map((c): AvalonCard => (c === 'fail' ? 'fail' : 'success'));
  return {
    state: {
      ...state,
      phase: 'quest_reveal',
      phaseDeadline: now + questRevealMs(cards.length),
      shuffledCards: shuffle(cards),
      questLog: [...state.questLog, log],
    },
    sfx: 'revealDrum',
  };
}

function announceQuest(state: AvalonState, now: number): Step {
  const failCount = (state.shuffledCards ?? []).filter((c) => c === 'fail').length;
  const passed = failCount < state.quests[state.questIndex].requiredFails;
  return {
    state: {
      ...state,
      phase: 'quest_result',
      phaseDeadline: now + CLOCK_MS.quest_result,
      quests: state.quests.map((q) =>
        q.questIndex === state.questIndex
          ? { ...q, status: passed ? 'success' : 'fail', teamIds: state.teamIds, failCount }
          : q,
      ),
    },
    voiceClip: passed ? 'quest_success' : 'quest_fail',
    sfx: passed ? 'victoryFanfare' : 'gavelBang',
  };
}

function afterQuest(state: AvalonState, now: number): Step {
  const count = (status: AvalonQuestRecord['status']) =>
    state.quests.filter((q) => q.status === status).length;
  if (count('fail') >= 3) {
    return finish(state, 'evil', {
      zh: '三次任务失败，坏人赢了。',
      en: 'Three quests failed.',
    });
  }
  if (count('success') >= 3) {
    return {
      state: {
        ...state,
        phase: 'assassin_shot',
        phaseDeadline: now + CLOCK_MS.assassin_shot,
        shuffledCards: undefined,
      },
      voiceClip: 'assassin_phase',
      sfx: 'revealDrum',
    };
  }
  if (LADY_AFTER_QUESTS.includes(state.questIndex) && ladyTargets(state).length > 0) {
    return {
      state: {
        ...state,
        phase: 'lady_peek',
        phaseDeadline: now + CLOCK_MS.lady_peek,
        shuffledCards: undefined,
      },
      voiceClip: 'lady_phase',
      sfx: 'cardFlip',
    };
  }
  return nextQuest(state, now);
}

function nextQuest(state: AvalonState, now: number, notice?: AvalonState['notice']): Step {
  const questIndex = state.questIndex + 1;
  const next = passLead({
    ...state,
    questIndex,
    rejectTrack: 0,
    quests: state.quests.map((q) =>
      q.questIndex === questIndex ? { ...q, status: 'active' } : q,
    ),
  });
  return openProposal(next, now, notice);
}

const ladyTargets = (state: AvalonState): string[] =>
  state.lady ? state.seatOrder.filter((id) => !state.lady?.testedIds.includes(id)) : [];

function inspect(state: AvalonState, holderId: string, targetId: string, now: number): Step {
  const lady = state.lady as NonNullable<AvalonState['lady']>;
  const finding = {
    questIndex: state.questIndex,
    holderId,
    targetId,
    faction: factionOf(state, targetId),
  };
  return {
    state: {
      ...state,
      phase: 'lady_result',
      phaseDeadline: now + CLOCK_MS.lady_result,
      lady: {
        holderId: targetId,
        testedIds: [...lady.testedIds, targetId],
        findings: [...lady.findings, finding],
      },
    },
    sfx: 'cardFlip',
  };
}

/** The player who has just used the Lady and is now reading the answer. */
const ladyReader = (state: AvalonState) => state.lady?.findings.at(-1)?.holderId;

function settleShot(state: AvalonState): Step {
  const hit = state.roles[state.assassinTargetId as string] === 'merlin';
  return hit
    ? finish(state, 'evil', { zh: '刺客找到了梅林，坏人翻盘。', en: 'The Assassin found Merlin.' })
    : finish(state, 'good', {
        zh: '刺客认错了人，梅林活了下来。',
        en: 'The Assassin picked the wrong player. Merlin lives.',
      });
}

function finish(state: AvalonState, winner: AvalonFaction, winReason: LocalizedText): Step {
  const points: Record<string, number> = {};
  for (const id of state.seatOrder) {
    if (factionOf(state, id) !== winner) continue;
    const role = state.roles[id];
    const decidedIt =
      winner === 'good' ? role === 'merlin' : role === 'assassin' && Boolean(state.assassinTargetId);
    points[id] = decidedIt ? 3 : 2;
  }
  return {
    state: {
      ...state,
      phase: 'game_over',
      phaseDeadline: undefined,
      winner,
      winReason,
      points,
      shuffledCards: undefined,
    },
    voiceClip: winner === 'evil' ? 'evil_wins' : 'good_wins',
    sfx: winner === 'evil' ? 'gavelBang' : 'victoryFanfare',
    scoreDeltas: points,
  };
}

/** What the clock (or the host's skip) does in each phase. */
function endPhase(state: AvalonState, now: number): Step {
  switch (state.phase) {
    case 'role_peek':
      return { ...openProposal(state, now), sfx: 'cardFlip' };
    case 'team_propose':
      return leaderTimeout(state, now);
    case 'team_vote':
      return revealVotes(state, now);
    case 'vote_reveal':
      return settleVote(state, now);
    case 'quest_execute':
      return revealQuest(state, now);
    case 'quest_reveal':
      return announceQuest(state, now);
    case 'quest_result':
      return afterQuest(state, now);
    case 'lady_peek':
      return nextQuest(state, now, {
        kind: 'lady_unused',
        playerId: state.lady?.holderId as string,
      });
    case 'lady_result':
      return nextQuest(state, now);
    case 'assassin_shot':
      return finish(state, 'good', {
        zh: '刺客没有出手，好人赢了。',
        en: 'The Assassin never struck.',
      });
    case 'assassin_reveal':
      return settleShot(state);
    case 'game_over':
      return { state };
  }
}

// ---------------------------------------------------------------- actions

const REFUSE = {
  over: { zh: '这局已经结束了', en: 'This match is over' },
  notPlaying: { zh: '你不在这局里', en: 'You are not in this match' },
  tooLate: { zh: '这一步已经过去了', en: 'That moment has passed' },
  notLeader: { zh: '现在不是你当队长', en: 'You are not the leader right now' },
  badTeam: { zh: '这支队伍选得不对，请重新选', en: 'That team does not work, please pick again' },
  badVote: { zh: '请选赞成或反对', en: 'Please approve or reject' },
  notOnTeam: { zh: '你不在这支队伍里', en: 'You are not on this team' },
  badCard: { zh: '请选一张任务牌', en: 'Please pick a quest card' },
  notHolder: { zh: '湖中仙女不在你手上', en: 'You do not hold the Lady of the Lake' },
  badLady: { zh: '不能查这个人', en: 'You cannot check that player' },
  notAssassin: { zh: '只有刺客能出手', en: 'Only the Assassin can strike' },
  badShot: { zh: '不能选这个人', en: 'You cannot choose that player' },
  unknown: { zh: '没看懂这个操作，请再试一次', en: 'That did not work, please try again' },
} satisfies Record<string, LocalizedText>;

/** A list of different players in this match, or null. */
function parseTeam(state: AvalonState, value: unknown, maxSize: number): string[] | null {
  if (!Array.isArray(value) || value.length > maxSize) return null;
  if (new Set(value).size !== value.length) return null;
  return value.every((id) => state.seatOrder.includes(id)) ? inSeatOrder(state, value) : null;
}

function act(state: AvalonState, actorId: string, action: AvalonAction): GameStepResult<AvalonState> {
  const now = Date.now();
  const refuse = (error: LocalizedText) => ({ state, error });
  if (state.phase === 'game_over') return refuse(REFUSE.over);
  if (!state.seatOrder.includes(actorId)) return refuse(REFUSE.notPlaying);

  switch (action.type) {
    case 'peek_ready': {
      if (state.phase !== 'role_peek' || state.readyIds.includes(actorId)) return { state };
      const next = { ...state, readyIds: [...state.readyIds, actorId] };
      return next.readyIds.length === state.seatOrder.length
        ? endPhase(next, now)
        : { state: next, sfx: 'buttonTap' };
    }

    case 'draft_team':
    case 'propose_team': {
      if (state.phase !== 'team_propose') return refuse(REFUSE.tooLate);
      if (actorId !== leaderOf(state)) return refuse(REFUSE.notLeader);
      const size = teamSizeOf(state);
      const team = parseTeam(state, action.teamIds, size);
      if (!team) return refuse(REFUSE.badTeam);
      if (action.type === 'draft_team') return { state: { ...state, draftTeamIds: team } };
      if (team.length !== size) {
        return refuse({ zh: `这次要正好 ${size} 个人`, en: `This quest needs exactly ${size} players` });
      }
      return openVote(state, team, 'leader', now);
    }

    case 'cast_vote': {
      if (state.phase !== 'team_vote') return refuse(REFUSE.tooLate);
      const { vote } = action;
      if (vote !== 'approve' && vote !== 'reject') return refuse(REFUSE.badVote);
      const previous = state.votes[actorId];
      if (previous === vote) return { state };
      const next = { ...state, votes: { ...state.votes, [actorId]: vote } };
      if (Object.keys(next.votes).length === state.seatOrder.length) return revealVotes(next, now);
      return { state: next, sfx: previous ? undefined : 'buttonTap' };
    }

    case 'submit_quest': {
      if (state.phase !== 'quest_execute') return refuse(REFUSE.tooLate);
      if (!state.teamIds.includes(actorId)) return refuse(REFUSE.notOnTeam);
      const { card } = action;
      if (card !== 'success' && card !== 'fail') return refuse(REFUSE.badCard);
      if (state.questCards[actorId]) return { state };
      // Good players cannot fail a quest. Refusing here would put an error on their screen for the
      // neighbours to read, so the card just counts as a success; the phone says so under the hold.
      const played = isEvilRole(state.roles[actorId]) ? card : 'success';
      const next = { ...state, questCards: { ...state.questCards, [actorId]: played } };
      return Object.keys(next.questCards).length === state.teamIds.length
        ? revealQuest(next, now)
        : { state: next, sfx: 'cardSlide' };
    }

    case 'lady_inspect': {
      if (state.phase !== 'lady_peek') return refuse(REFUSE.tooLate);
      if (actorId !== state.lady?.holderId) return refuse(REFUSE.notHolder);
      if (!ladyTargets(state).includes(action.targetId)) return refuse(REFUSE.badLady);
      return inspect(state, actorId, action.targetId, now);
    }

    case 'lady_done':
      if (state.phase !== 'lady_result' || actorId !== ladyReader(state)) return { state };
      return endPhase(state, now);

    case 'assassinate': {
      if (state.phase !== 'assassin_shot') return refuse(REFUSE.tooLate);
      if (actorId !== assassinOf(state)) return refuse(REFUSE.notAssassin);
      const { targetId } = action;
      const known = visionOf(state, actorId).map((v) => v.playerId);
      if (!state.seatOrder.includes(targetId) || targetId === actorId || known.includes(targetId)) {
        return refuse(REFUSE.badShot);
      }
      return {
        state: {
          ...state,
          phase: 'assassin_reveal',
          phaseDeadline: now + CLOCK_MS.assassin_reveal,
          assassinTargetId: targetId,
        },
        sfx: 'swordClash',
      };
    }

    default:
      return refuse(REFUSE.unknown);
  }
}

// ---------------------------------------------------------------- views

function waitingIds(state: AvalonState): string[] {
  const without = (ids: string[], done: string[]) => ids.filter((id) => !done.includes(id));
  switch (state.phase) {
    case 'role_peek':
      return without(state.seatOrder, state.readyIds);
    case 'team_propose':
      return [leaderOf(state)];
    case 'team_vote':
      return without(state.seatOrder, Object.keys(state.votes));
    case 'quest_execute':
      return without(state.teamIds, Object.keys(state.questCards));
    case 'lady_peek':
      return [state.lady?.holderId as string];
    case 'lady_result':
      return [ladyReader(state) as string];
    case 'assassin_shot':
      return [assassinOf(state)];
    default:
      return [];
  }
}

function toPublic(state: AvalonState): AvalonPublicState {
  const over = state.phase === 'game_over';
  const endgame = over || state.phase === 'assassin_shot' || state.phase === 'assassin_reveal';
  return {
    phase: state.phase,
    phaseDeadline: state.phaseDeadline,
    playerIds: state.seatOrder,
    waitingIds: waitingIds(state),
    roleDeck: dealRoles(state.seatOrder.length, state.options).deck,
    leftOutRoles: state.leftOutRoles,
    questIndex: state.questIndex,
    quests: state.quests,
    leaderId: leaderOf(state),
    nextLeaderIds: [1, 2, 3, 4].map(
      (n) => state.seatOrder[(state.leaderCursor + n) % state.seatOrder.length],
    ),
    rejectTrack: state.rejectTrack,
    draftTeamIds: state.draftTeamIds,
    teamIds: state.teamIds,
    proposedBy: state.proposedBy,
    notice: state.notice,
    voteHistory: state.voteHistory,
    voteResult: state.voteResult,
    questCards: state.shuffledCards,
    lady: state.lady && {
      holderId: state.lady.holderId,
      testedIds: state.lady.testedIds,
      history: state.lady.findings.map(({ questIndex, holderId, targetId }) => ({
        questIndex,
        holderId,
        targetId,
      })),
    },
    assassinId: endgame ? assassinOf(state) : undefined,
    assassinTargetId: state.assassinTargetId,
    winner: state.winner,
    winReason: state.winReason,
    points: state.points,
    secrets: over
      ? {
          roles: state.roles,
          questCards: state.questLog,
          ladyFindings: state.lady?.findings ?? [],
        }
      : undefined,
  };
}

function visionOf(state: AvalonState, playerId: string): AvalonPrivateState['sees'] {
  const role = state.roles[playerId];
  const others = (visible: AvalonRole[], as: AvalonPrivateState['sees'][number]['as']) =>
    state.seatOrder
      .filter((id) => id !== playerId && visible.includes(state.roles[id]))
      .map((id) => ({ playerId: id, as }));
  if (role === 'merlin') return others(['assassin', 'morgana', 'oberon', 'minion'], 'evil');
  if (role === 'percival') return others(['merlin', 'morgana'], 'merlin_or_morgana');
  if (role === 'loyal' || role === 'oberon') return [];
  return others(['assassin', 'morgana', 'mordred', 'minion'], 'ally');
}

function toPrivate(state: AvalonState, playerId: string): AvalonPrivateState {
  return {
    playerId,
    role: state.roles[playerId],
    faction: factionOf(state, playerId),
    sees: visionOf(state, playerId),
    myVote: state.votes[playerId],
    ladyFindings: (state.lady?.findings ?? [])
      .filter((f) => f.holderId === playerId)
      .map(({ targetId, faction, questIndex }) => ({ targetId, faction, questIndex })),
  };
}

// ---------------------------------------------------------------- definition

export const avalonGame: GameDefinition<
  AvalonState,
  AvalonOptions,
  AvalonPublicState,
  AvalonPrivateState,
  AvalonAction
> = {
  id: 'avalon',
  minPlayers: 5,
  maxPlayers: 10,
  defaultOptions: {
    discussionSec: 180,
    includePercivalMorgana: true,
    includeMordred: false,
    includeOberon: false,
    includeLadyOfTheLake: false,
  },

  createInitialState(seats: PlayerSeat[], rawOptions) {
    const options = { ...avalonGame.defaultOptions, ...rawOptions };
    const seatOrder = seats.map((s) => s.id);
    const count = seatOrder.length;
    const { deck, leftOutRoles } = dealRoles(count, options);
    const dealt = shuffle(deck);
    const leaderCursor = randomInt(count);
    const firstHolder = seatOrder[(leaderCursor + count - 1) % count];
    return {
      state: {
        options,
        phase: 'role_peek',
        phaseDeadline: Date.now() + CLOCK_MS.role_peek,
        seatOrder,
        roles: Object.fromEntries(seatOrder.map((id, i) => [id, dealt[i]])),
        leftOutRoles,
        readyIds: [],
        questIndex: 0,
        quests: createQuests(count),
        leaderCursor,
        rejectTrack: 0,
        idleLeaders: 0,
        draftTeamIds: [],
        teamIds: [],
        proposedBy: 'leader',
        votes: {},
        voteHistory: [],
        questCards: {},
        questLog: [],
        lady:
          options.includeLadyOfTheLake && count >= LADY_MIN_PLAYERS
            ? { holderId: firstHolder, testedIds: [firstHolder], findings: [] }
            : undefined,
      },
      voiceClip: 'night_vision',
    };
  },

  applyAction: act,

  onTick(state, now) {
    if (state.phaseDeadline === undefined || now < state.phaseDeadline) return null;
    return endPhase(state, now);
  },

  forceSkipCurrent: (state) => endPhase(state, Date.now()),

  projectPublic: toPublic,
  projectPrivate: toPrivate,

  computeBotAction(state, botId) {
    if (!waitingIds(state).includes(botId)) return null;
    // Only what this seat could read on its own phone and on the TV.
    return decideForSeat(toPublic(state), toPrivate(state, botId));
  },

  botPaceMs(state) {
    switch (state.phase) {
      case 'role_peek':
        return [2_000, 6_000];
      case 'team_propose':
        return state.draftTeamIds.length === 0 ? [7_000, 11_000] : [5_000, 8_000];
      case 'team_vote':
        return [4_000, 11_000];
      case 'quest_execute':
        return [3_500, 8_000];
      case 'assassin_shot':
        return [10_000, 15_000];
      default:
        return [5_000, 8_000];
    }
  },
};
