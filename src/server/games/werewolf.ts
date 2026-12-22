import type { PlayerSeat } from '../../shared/types.js';
import type { LocalizedText } from '../../shared/types/common.js';
import type {
  WerewolfBallot,
  WerewolfDeath,
  WerewolfLogEntry,
  WerewolfNightRecord,
  WerewolfNightView,
  WerewolfOptions,
  WerewolfPhase,
  WerewolfPrivateState,
  WerewolfPublicState,
  WerewolfRole,
  WerewolfSpeech,
  WerewolfSpeechTopic,
  WerewolfTruth,
  WerewolfVoteRecord,
  WerewolfVoteTopic,
} from '../../shared/types/werewolf.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';
import { chooseBotAction } from './werewolfBots.js';

/**
 * The night is the same for everybody. Each step asks every player, living or dead, for one
 * choice; only the server knows whose choice does something. A step closes a moment after the
 * last choice or at its deadline, never before the announcer has finished, and nothing public
 * changes in between.
 */
const NIGHT_STEP_MS = 35_000;
const NIGHT_STEP_MIN_MS = 9_000;
/** Hides whose choice was the last one. */
const NIGHT_TAIL_MS = [1_000, 3_000] as const;

const PEEK_MS = 60_000;
const PEEK_LAST_CALL_MS = 20_000;
/** The longest dawn line is 9.1 seconds. */
const DAWN_MS = 11_000;
const HUNTER_MS = 30_000;
const SHOT_RESULT_MS = 6_000;
const BADGE_MS = 20_000;
const BADGE_RESULT_MS = 5_000;
const SIGNUP_MS = 18_000;
const EXILE_VOTE_MS = 35_000;
const SHERIFF_VOTE_MS = 25_000;
const VOTE_RESULT_MS = 9_000;
const SHORT_SPEECH_MS = 30_000;

const SHERIFF_MIN_PLAYERS = 6;
const SHERIFF_WEIGHT = 1.5;
const WIN_POINTS = 3;

const ROLE_SETS: Record<number, WerewolfRole[]> = {
  4: ['werewolf', 'seer', 'villager', 'villager'],
  6: ['werewolf', 'werewolf', 'seer', 'witch', 'villager', 'villager'],
  7: ['werewolf', 'werewolf', 'seer', 'witch', 'hunter', 'villager', 'villager'],
  8: ['werewolf', 'werewolf', 'seer', 'witch', 'hunter', 'villager', 'villager', 'villager'],
  9: ['werewolf', 'werewolf', 'werewolf', 'seer', 'witch', 'hunter', 'villager', 'villager', 'villager'],
  10: ['werewolf', 'werewolf', 'werewolf', 'seer', 'witch', 'hunter', 'guard', 'villager', 'villager', 'villager'],
};

/**
 * Where one early death would nearly decide the match, nobody dies on the first night. This and
 * the witch's missing antidote at five keep the wolves at about half of the wins in AI matches.
 */
const CALM_FIRST_NIGHT = [4, 6];
const NO_ANTIDOTE = 5;

function roleSet(players: number, fifthRole: WerewolfOptions['fifthRole']): WerewolfRole[] {
  if (players !== 5) return ROLE_SETS[players];
  const extra = fifthRole === 'random' ? pickOne(['witch', 'guard'] as const) : fifthRole;
  return ['werewolf', 'seer', extra, 'villager', 'villager'];
}

function countRoles(pool: WerewolfRole[]): Record<WerewolfRole, number> {
  const counts = { werewolf: 0, seer: 0, witch: 0, hunter: 0, guard: 0, villager: 0 };
  for (const role of pool) counts[role] += 1;
  return counts;
}

/** What still has to happen before the next night. */
type AgendaStep =
  | { kind: 'hunter'; playerId: string }
  | { kind: 'badge'; playerId: string }
  | { kind: 'signup' }
  | { kind: 'discussion' }
  | { kind: 'speeches'; topic: WerewolfSpeechTopic; queue: string[] }
  | { kind: 'vote'; topic: WerewolfVoteTopic; candidateIds?: string[] };

interface NightChoice {
  targetId: string | null;
  heal: boolean;
}

interface Ballot {
  topic: WerewolfVoteTopic;
  revote: boolean;
  candidateIds: string[];
  voterIds: string[];
  ballots: Record<string, WerewolfBallot>;
}

export interface WerewolfState {
  options: WerewolfOptions;
  phase: WerewolfPhase;
  phaseDeadline?: number;
  seatOrder: string[];
  roles: Record<string, WerewolfRole>;
  rolePool: Record<WerewolfRole, number>;
  /** Always in seat order. */
  aliveIds: string[];
  deaths: WerewolfDeath[];
  dayNumber: number;
  readyIds: string[];
  agenda: AgendaStep[];

  /** Choices in the current night step, by player. */
  choices: Record<string, NightChoice>;
  stepEarliestEnd: number;
  /** Private: when the step really ends. The public deadline does not move. */
  stepClosesAt?: number;
  tonight: WerewolfNightRecord;
  nights: WerewolfNightRecord[];
  /** Players who chose nothing all last night; the table does not wait for them again. */
  asleepIds: string[];
  tappedTonight: string[];
  suspects: Record<string, string>;
  guesses: Record<string, { hits: number; guesses: number }>;

  hasAntidote: boolean;
  hasPoison: boolean;
  lastGuardedId: string | null;

  sheriffId: string | null;
  signups: Record<string, boolean>;
  speech?: WerewolfSpeech;
  vote?: Ballot;
  hunterId?: string;
  badgeFromId?: string;
  log: WerewolfLogEntry[];
  /** The dead who asked to see everything. */
  truthIds: string[];
  winner?: 'villagers' | 'werewolves';
  points?: Record<string, number>;
}

export type WerewolfAction =
  | { type: 'ready' }
  | { type: 'night_choice'; targetId: string | null; heal?: boolean }
  | { type: 'see_truth' }
  | { type: 'sheriff_signup'; run: boolean }
  | { type: 'cast_vote'; targetId: WerewolfBallot }
  | { type: 'end_speech' }
  | { type: 'hunter_shoot'; targetId: string | null }
  | { type: 'pass_badge'; targetId: string | null };

type Step = GameStep<WerewolfState>;
type Result = GameStepResult<WerewolfState>;

/** Night refusals all read the same: the message is shown in the open. */
const NOT_THIS_ONE: LocalizedText = { zh: '不能选这个，换一个吧', en: 'That choice is not possible. Pick another' };
const NOT_A_TARGET: LocalizedText = { zh: '不能选这个人', en: 'You cannot choose this player' };
const NOT_VOTING: LocalizedText = { zh: '这一轮你不投票', en: 'You do not vote in this round' };

const isNight = (phase: WerewolfPhase) => phase === 'night_act' || phase === 'night_witch';
const hasCalmFirstNight = (state: WerewolfState) => CALM_FIRST_NIGHT.includes(state.seatOrder.length);
const isCalmNight = (state: WerewolfState) => state.dayNumber === 1 && hasCalmFirstNight(state);
const isAlive = (state: WerewolfState, id: string) => state.aliveIds.includes(id);
const isWolf = (state: WerewolfState, id: string) => state.roles[id] === 'werewolf';

/** Whether a person is holding this seat right now. AI players do not make speeches. */
function isPerson(seats: PlayerSeat[], id: string): boolean {
  const seat = seats.find((s) => s.id === id);
  return Boolean(seat && !seat.isBot && !seat.botTakeover);
}

const emptyNight = (night: number): WerewolfNightRecord => ({
  night,
  attackedId: null,
  guardedId: null,
  healed: false,
  poisonedId: null,
  check: null,
});

// ---------------------------------------------------------------- night

function startNight(state: WerewolfState, now: number): Step {
  const night = state.dayNumber + 1;
  return {
    state: enterNightStep(
      { ...state, dayNumber: night, tonight: emptyNight(night), tappedTonight: [], suspects: {} },
      'night_act',
      now,
    ),
    voiceClip: 'wolf_night',
    sfx: 'wolfHowl',
  };
}

function enterNightStep(
  state: WerewolfState,
  phase: 'night_act' | 'night_witch',
  now: number,
): WerewolfState {
  return {
    ...state,
    phase,
    choices: {},
    stepEarliestEnd: now + NIGHT_STEP_MIN_MS,
    stepClosesAt: undefined,
    phaseDeadline: now + NIGHT_STEP_MS,
  };
}

/** The living player whose choice counts in this step, if `id` is one. */
function nightRole(state: WerewolfState, id: string): WerewolfRole | null {
  if (!isAlive(state, id)) return null;
  const role = state.roles[id];
  if (state.phase === 'night_witch') return role === 'witch' ? role : null;
  return role === 'guard' || role === 'werewolf' || role === 'seer' ? role : null;
}

function chooseAtNight(
  state: WerewolfState,
  actorId: string,
  action: { targetId: unknown; heal?: unknown },
  now: number,
): Result {
  const { targetId } = action;
  const heal = action.heal === true;
  if (targetId !== null && (typeof targetId !== 'string' || !isAlive(state, targetId))) {
    return { state, error: NOT_THIS_ONE };
  }
  const role = nightRole(state, actorId);
  let next = state;

  if (role === 'guard' && targetId !== null && targetId === state.lastGuardedId) {
    return { state, error: NOT_THIS_ONE };
  }
  if (role === 'werewolf' && targetId === actorId) {
    // A pack may give up one of its own; the last wolf would only throw the match away.
    const wolvesLeft = state.aliveIds.filter((id) => isWolf(state, id)).length;
    if (wolvesLeft === 1) return { state, error: NOT_THIS_ONE };
  }
  if (role === 'seer') {
    // The answer is shown at once, so the first choice stands.
    if (state.tonight.check) return { state };
    if (targetId === actorId) return { state, error: NOT_THIS_ONE };
    if (targetId !== null) {
      const check = { targetId, isWolf: isWolf(state, targetId) };
      next = { ...next, tonight: { ...next.tonight, check } };
    }
  }
  if (role === 'witch') {
    if (targetId === actorId) return { state, error: NOT_THIS_ONE };
    if (heal && (!state.hasAntidote || !state.tonight.attackedId)) return { state, error: NOT_THIS_ONE };
    const canPoison = state.hasPoison && !isCalmNight(state);
    if (!heal && targetId !== null && !canPoison) return { state, error: NOT_THIS_ONE };
  }
  if (!role && targetId !== null) {
    next = { ...next, suspects: { ...next.suspects, [actorId]: targetId } };
  }

  const choices = {
    ...next.choices,
    [actorId]: { targetId: role === 'witch' && heal ? null : targetId, heal: role === 'witch' && heal },
  };
  const tappedTonight = next.tappedTonight.includes(actorId)
    ? next.tappedTonight
    : [...next.tappedTonight, actorId];
  const everybodyChose = next.seatOrder.every((id) => id in choices || next.asleepIds.includes(id));
  let { stepClosesAt } = next;
  if (everybodyChose && stepClosesAt === undefined) {
    const [min, max] = NIGHT_TAIL_MS;
    stepClosesAt = Math.max(now, next.stepEarliestEnd) + min + randomInt(max - min);
  }
  return { state: { ...next, choices, tappedTonight, stepClosesAt } };
}

/**
 * The most picked target. People outrank AI wolves, an even split is settled by lot, and a
 * pack that chose nobody, or nothing at all, kills nobody.
 */
function packTarget(state: WerewolfState, seats: PlayerSeat[]): string | null {
  const pack = state.aliveIds.filter((id) => isWolf(state, id) && id in state.choices);
  const people = pack.filter((id) => isPerson(seats, id));
  const deciding = people.length > 0 ? people : pack;
  if (deciding.length === 0) return null;
  const picks = deciding.map((id) => state.choices[id].targetId);
  const votesFor = (target: string | null) => picks.filter((p) => p === target).length;
  const most = Math.max(...picks.map(votesFor));
  return pickOne([...new Set(picks)].filter((p) => votesFor(p) === most));
}

function closeNightStep(state: WerewolfState, now: number, seats: PlayerSeat[]): Step {
  if (state.phase === 'night_act') {
    const guard = state.aliveIds.find((id) => state.roles[id] === 'guard');
    const next: WerewolfState = {
      ...state,
      tonight: {
        ...state.tonight,
        guardedId: guard ? (state.choices[guard]?.targetId ?? null) : null,
        attackedId: isCalmNight(state) ? null : packTarget(state, seats),
      },
    };
    if (state.rolePool.witch === 0) return breakDawn(next, now);
    return { state: enterNightStep(next, 'night_witch', now), voiceClip: 'wolf_night_witch' };
  }

  const witch = state.aliveIds.find((id) => state.roles[id] === 'witch');
  const choice = witch ? state.choices[witch] : undefined;
  const healed = choice?.heal ?? false;
  const poisonedId = choice?.targetId ?? null;
  return breakDawn(
    {
      ...state,
      hasAntidote: state.hasAntidote && !healed,
      hasPoison: state.hasPoison && !poisonedId,
      tonight: { ...state.tonight, healed, poisonedId },
    },
    now,
  );
}

function nightDeaths(state: WerewolfState): WerewolfDeath[] {
  const { attackedId, guardedId, healed, poisonedId } = state.tonight;
  const guarded = attackedId !== null && attackedId === guardedId;
  const saved = guarded && healed ? !state.options.sameGuardHealDies : guarded || healed;
  return state.aliveIds.flatMap((playerId): WerewolfDeath[] => {
    const day = state.dayNumber;
    // Poison comes first: a hunter who was both attacked and poisoned must not shoot.
    if (playerId === poisonedId) return [{ playerId, day, cause: 'poison' }];
    if (playerId === attackedId && !saved) return [{ playerId, day, cause: 'night' }];
    return [];
  });
}

function countGuesses(state: WerewolfState): WerewolfState['guesses'] {
  const guesses = { ...state.guesses };
  for (const [id, suspect] of Object.entries(state.suspects)) {
    if (isWolf(state, id) || state.truthIds.includes(id)) continue;
    const { hits, guesses: total } = guesses[id] ?? { hits: 0, guesses: 0 };
    guesses[id] = { hits: hits + (isWolf(state, suspect) ? 1 : 0), guesses: total + 1 };
  }
  return guesses;
}

function breakDawn(state: WerewolfState, now: number): Step {
  const deaths = nightDeaths(state);
  const dead = deaths.map((d) => d.playerId);
  const hunter = deaths.find((d) => d.cause === 'night' && state.roles[d.playerId] === 'hunter');
  const firstDay = state.dayNumber === 1;
  const electSheriff =
    firstDay && state.options.enableSheriff && state.seatOrder.length >= SHERIFF_MIN_PLAYERS;

  const agenda: AgendaStep[] = [];
  if (hunter) agenda.push({ kind: 'hunter', playerId: hunter.playerId });
  if (state.sheriffId && dead.includes(state.sheriffId)) {
    agenda.push({ kind: 'badge', playerId: state.sheriffId });
  }
  if (firstDay && dead.length > 0) {
    agenda.push({ kind: 'speeches', topic: 'last_words', queue: dead });
  }
  if (electSheriff) agenda.push({ kind: 'signup' });
  agenda.push({ kind: 'discussion' }, { kind: 'vote', topic: 'exile' });

  return {
    state: {
      ...state,
      phase: 'dawn',
      phaseDeadline: now + DAWN_MS,
      stepClosesAt: undefined,
      aliveIds: state.aliveIds.filter((id) => !dead.includes(id)),
      deaths: [...state.deaths, ...deaths],
      nights: [...state.nights, state.tonight],
      lastGuardedId: state.tonight.guardedId,
      asleepIds: state.seatOrder.filter((id) => !state.tappedTonight.includes(id)),
      guesses: countGuesses(state),
      log: [...state.log, { kind: 'night', day: state.dayNumber, deaths: dead }],
      agenda,
    },
    voiceClip: dead.length > 0 ? 'dawn_death' : 'dawn_peace',
  };
}

// ---------------------------------------------------------------- between day steps

function winnerOf(state: WerewolfState): WerewolfState['winner'] {
  const wolves = state.aliveIds.filter((id) => isWolf(state, id)).length;
  if (wolves === 0) return 'villagers';
  return wolves >= state.aliveIds.length - wolves ? 'werewolves' : undefined;
}

function endMatch(state: WerewolfState, winner: 'villagers' | 'werewolves'): Step {
  const winners = state.seatOrder.filter((id) => isWolf(state, id) === (winner === 'werewolves'));
  const points = Object.fromEntries(winners.map((id) => [id, WIN_POINTS]));
  return {
    state: { ...state, phase: 'game_over', phaseDeadline: undefined, agenda: [], winner, points },
    voiceClip: winner === 'werewolves' ? 'wolves_win' : 'villagers_win',
    sfx: 'victoryFanfare',
    scoreDeltas: points,
  };
}

/** Go to the next thing on the agenda, or to the next night when the day is done. */
function proceed(before: WerewolfState, now: number, seats: PlayerSeat[]): Step {
  const [step, ...agenda] = before.agenda;
  const state: WerewolfState = {
    ...before,
    agenda,
    hunterId: undefined,
    badgeFromId: undefined,
    speech: undefined,
    vote: undefined,
  };
  const winner = winnerOf(state);
  // A hunter's last shot can still turn a lost match, but not a won one.
  if (winner && !(winner === 'werewolves' && step?.kind === 'hunter')) return endMatch(state, winner);
  if (!step) return startNight(state, now);

  switch (step.kind) {
    case 'hunter':
      return {
        state: { ...state, phase: 'hunter', hunterId: step.playerId, phaseDeadline: now + HUNTER_MS },
        voiceClip: 'hunter_shot',
      };
    case 'badge':
      return {
        state: { ...state, phase: 'badge', badgeFromId: step.playerId, phaseDeadline: now + BADGE_MS },
      };
    case 'signup':
      return {
        state: { ...state, phase: 'sheriff_signup', signups: {}, phaseDeadline: now + SIGNUP_MS },
      };
    case 'discussion':
      return startDiscussion(state, now, seats);
    case 'speeches':
      return startSpeeches(state, step.topic, step.queue, now, seats);
    case 'vote':
      return startVote(state, step, now);
  }
}

function startDiscussion(state: WerewolfState, now: number, seats: PlayerSeat[]): Step {
  const reverse = randomInt(2) === 1;
  const ring = reverse ? state.aliveIds.toReversed() : state.aliveIds;
  // The sheriff has the last word; otherwise nobody gains from where they sit.
  const start = state.sheriffId ? ring.indexOf(state.sheriffId) + 1 : randomInt(ring.length);
  const queue = [...ring.slice(start), ...ring.slice(0, start)].filter((id) => isPerson(seats, id));
  const step = startSpeeches(state, 'discussion', queue, now, seats);
  if (step.state.phase !== 'speech' || !step.state.speech) return step;
  const order = { firstId: step.state.speech.speakerId, reverse };
  return {
    ...step,
    state: { ...step.state, speech: { ...step.state.speech, order } },
    voiceClip: 'day_speech',
  };
}

function startSpeeches(
  state: WerewolfState,
  topic: WerewolfSpeechTopic,
  everyone: string[],
  now: number,
  seats: PlayerSeat[],
): Step {
  const [speakerId, ...queue] = everyone.filter((id) => isPerson(seats, id));
  if (!speakerId) return proceed(state, now, seats);
  return {
    state: {
      ...state,
      phase: 'speech',
      speech: { topic, speakerId, queue },
      phaseDeadline: now + speechMs(state, topic),
    },
  };
}

function speechMs(state: WerewolfState, topic: WerewolfSpeechTopic): number {
  const full = state.options.speechSeconds * 1_000;
  return topic === 'discussion' ? full : Math.min(full, SHORT_SPEECH_MS);
}

function nextSpeaker(state: WerewolfState, now: number, seats: PlayerSeat[]): Step {
  if (!state.speech || state.speech.queue.length === 0) return proceed(state, now, seats);
  const [speakerId, ...queue] = state.speech.queue;
  return {
    state: {
      ...state,
      speech: { ...state.speech, speakerId, queue },
      phaseDeadline: now + speechMs(state, state.speech.topic),
    },
  };
}

// ---------------------------------------------------------------- votes

function startVote(
  state: WerewolfState,
  step: { topic: WerewolfVoteTopic; candidateIds?: string[] },
  now: number,
): Step {
  const candidateIds = step.candidateIds ?? state.aliveIds;
  const exile = step.topic === 'exile';
  const others = state.aliveIds.filter((id) => !candidateIds.includes(id));
  const vote: Ballot = {
    topic: step.topic,
    revote: state.log.some(
      (e) => e.kind === 'vote' && e.day === state.dayNumber && e.record.topic === step.topic,
    ),
    candidateIds,
    voterIds: exile || others.length === 0 ? state.aliveIds : others,
    ballots: {},
  };
  return {
    state: {
      ...state,
      phase: 'vote',
      vote,
      phaseDeadline: now + (exile ? EXILE_VOTE_MS : SHERIFF_VOTE_MS),
    },
    ...(exile ? { voiceClip: 'vote_exile' } : {}),
  };
}

function leadersOf(state: WerewolfState, vote: Ballot): string[] {
  const score = (candidate: string) =>
    vote.voterIds
      .filter((id) => vote.ballots[id] === candidate)
      .reduce((sum, id) => sum + (vote.topic === 'exile' && id === state.sheriffId ? SHERIFF_WEIGHT : 1), 0);
  const most = Math.max(...vote.candidateIds.map(score));
  return most === 0 ? [] : vote.candidateIds.filter((id) => score(id) === most);
}

function closeVote(state: WerewolfState, now: number): Step {
  const { vote } = state;
  if (!vote) return { state };
  const leaders = leadersOf(state, vote);
  const chosenId = leaders.length === 1 ? leaders[0] : null;
  const record: WerewolfVoteRecord = {
    topic: vote.topic,
    day: state.dayNumber,
    revote: vote.revote,
    ballots: vote.ballots,
    missing: vote.voterIds.filter((id) => !(id in vote.ballots)),
    sheriffId: vote.topic === 'exile' ? state.sheriffId : null,
    outcome: chosenId ? 'chosen' : leaders.length > 1 ? 'tie' : 'none',
    chosenId,
    tiedIds: chosenId ? [] : leaders,
  };
  const closed: WerewolfState = {
    ...state,
    phase: 'vote_result',
    phaseDeadline: now + VOTE_RESULT_MS,
    log: [...state.log, { kind: 'vote', day: state.dayNumber, record }],
  };

  if (record.outcome === 'tie' && !vote.revote) {
    const again: AgendaStep = { kind: 'vote', topic: vote.topic, candidateIds: leaders };
    const speeches: AgendaStep = { kind: 'speeches', topic: 'tie', queue: leaders };
    const agenda = vote.topic === 'exile' ? [speeches, again] : [again];
    return { state: { ...closed, agenda: [...agenda, ...state.agenda] }, sfx: 'gavelBang' };
  }
  if (!chosenId) return { state: closed, sfx: 'gavelBang' };
  if (vote.topic === 'sheriff') {
    return { state: { ...closed, sheriffId: chosenId }, sfx: 'gavelBang' };
  }

  const agenda: AgendaStep[] = [];
  if (state.roles[chosenId] === 'hunter') agenda.push({ kind: 'hunter', playerId: chosenId });
  if (state.sheriffId === chosenId) agenda.push({ kind: 'badge', playerId: chosenId });
  agenda.push({ kind: 'speeches', topic: 'last_words', queue: [chosenId] });
  return {
    state: { ...kill(closed, chosenId, 'exile'), agenda: [...agenda, ...state.agenda] },
    sfx: 'gavelBang',
  };
}

function kill(state: WerewolfState, playerId: string, cause: 'exile' | 'shot'): WerewolfState {
  return {
    ...state,
    aliveIds: state.aliveIds.filter((id) => id !== playerId),
    deaths: [...state.deaths, { playerId, cause, day: state.dayNumber }],
  };
}

function closeSignup(state: WerewolfState, now: number): Step {
  const candidates = state.aliveIds.filter((id) => state.signups[id]);
  if (candidates.length > 1) {
    const agenda: AgendaStep[] = [
      { kind: 'speeches', topic: 'campaign', queue: candidates },
      { kind: 'vote', topic: 'sheriff', candidateIds: candidates },
    ];
    return { state: { ...state, agenda: [...agenda, ...state.agenda] } };
  }
  const playerId = candidates[0] ?? null;
  return {
    state: {
      ...state,
      phase: 'badge_result',
      phaseDeadline: now + BADGE_RESULT_MS,
      sheriffId: playerId,
      log: [
        ...state.log,
        { kind: 'sheriff', day: state.dayNumber, playerId, unopposed: playerId !== null },
      ],
    },
  };
}

function finishSignup(state: WerewolfState, now: number, seats: PlayerSeat[]): Step {
  const step = closeSignup(state, now);
  return step.state.phase === 'sheriff_signup' ? proceed(step.state, now, seats) : step;
}

// ---------------------------------------------------------------- hunter and badge

function shoot(state: WerewolfState, targetId: string | null, now: number, timedOut = false): Step {
  const hunterId = state.hunterId ?? '';
  const shot = targetId ? kill(state, targetId, 'shot') : state;
  const agenda: AgendaStep[] =
    targetId && targetId === state.sheriffId ? [{ kind: 'badge', playerId: targetId }] : [];
  return {
    state: {
      ...shot,
      phase: 'shot_result',
      phaseDeadline: now + SHOT_RESULT_MS,
      agenda: [...agenda, ...state.agenda],
      log: [...state.log, { kind: 'shot', day: state.dayNumber, hunterId, targetId, timedOut }],
    },
    sfx: 'gavelBang',
  };
}

function passBadge(state: WerewolfState, toId: string | null, now: number, timedOut = false): Step {
  const fromId = state.badgeFromId ?? '';
  return {
    state: {
      ...state,
      phase: 'badge_result',
      phaseDeadline: now + BADGE_RESULT_MS,
      sheriffId: toId,
      log: [...state.log, { kind: 'badge', day: state.dayNumber, fromId, toId, timedOut }],
    },
  };
}

// ---------------------------------------------------------------- what people may see

/** Someone who still has to speak, shoot or hand over the badge must not know everything yet. */
function hasDuty(state: WerewolfState, id: string): boolean {
  if (state.hunterId === id || state.badgeFromId === id) return true;
  if (state.speech?.speakerId === id || state.speech?.queue.includes(id)) return true;
  return state.agenda.some(
    (s) =>
      ((s.kind === 'hunter' || s.kind === 'badge') && s.playerId === id) ||
      (s.kind === 'speeches' && s.queue.includes(id)),
  );
}

const canSeeTruth = (state: WerewolfState, id: string) =>
  state.phase !== 'game_over' && Object.hasOwn(state.roles, id) && !isAlive(state, id) && !hasDuty(state, id);

const truthOf = (state: WerewolfState): WerewolfTruth => ({ roles: state.roles, nights: state.nights });

function sharpestEye(state: WerewolfState): WerewolfPublicState['sharpestEye'] {
  const [best] = Object.entries(state.guesses)
    .filter(([, g]) => g.hits > 0)
    .sort(([, a], [, b]) => b.hits - a.hits || a.guesses - b.guesses);
  return best && { playerId: best[0], ...best[1] };
}

function nightViewOf(state: WerewolfState, id: string): WerewolfNightView {
  const choice = state.choices[id];
  const role = nightRole(state, id);
  const view: WerewolfNightView = {
    done: Boolean(choice),
    targetId: choice?.targetId ?? null,
    heal: choice?.heal ?? false,
  };
  if (role === 'werewolf') {
    view.packPicks = Object.fromEntries(
      Object.entries(state.choices)
        .filter(([wolf]) => isAlive(state, wolf) && isWolf(state, wolf))
        .map(([wolf, c]) => [wolf, c.targetId]),
    );
  }
  if (role === 'witch' && state.hasAntidote) view.attackedId = state.tonight.attackedId;
  if (role === 'seer' && state.tonight.check) view.result = state.tonight.check;
  return view;
}

function nightHistoryOf(state: WerewolfState): WerewolfNightRecord[] {
  return isNight(state.phase) ? [...state.nights, state.tonight] : state.nights;
}

// ---------------------------------------------------------------- the game

export const werewolfGame: GameDefinition<
  WerewolfState,
  WerewolfOptions,
  WerewolfPublicState,
  WerewolfPrivateState,
  WerewolfAction
> = {
  id: 'werewolf',
  minPlayers: 4,
  maxPlayers: 10,
  defaultOptions: {
    speechSeconds: 45,
    enableSheriff: false,
    sameGuardHealDies: true,
    fifthRole: 'random',
  },

  createInitialState(seats, options) {
    const seatOrder = seats.map((s) => s.id);
    const pool = shuffle(roleSet(seatOrder.length, options.fifthRole));
    return {
      state: {
        options,
        phase: 'role_peek',
        phaseDeadline: Date.now() + PEEK_MS,
        seatOrder,
        roles: Object.fromEntries(seatOrder.map((id, i) => [id, pool[i]])),
        rolePool: countRoles(pool),
        aliveIds: seatOrder,
        deaths: [],
        dayNumber: 0,
        readyIds: [],
        agenda: [],
        choices: {},
        stepEarliestEnd: 0,
        tonight: emptyNight(0),
        nights: [],
        asleepIds: [],
        tappedTonight: [],
        suspects: {},
        guesses: {},
        hasAntidote: seatOrder.length !== NO_ANTIDOTE,
        hasPoison: true,
        lastGuardedId: null,
        sheriffId: null,
        signups: {},
        log: [],
        truthIds: [],
      },
    };
  },

  applyAction(state, actorId, action, seats) {
    const now = Date.now();
    if (!Object.hasOwn(state.roles, actorId)) return { state };
    const livingTarget = (id: unknown): id is string => typeof id === 'string' && isAlive(state, id);

    switch (action.type) {
      case 'ready': {
        if (state.phase !== 'role_peek' || state.readyIds.includes(actorId)) return { state };
        const readyIds = [...state.readyIds, actorId];
        const missing = state.seatOrder.length - readyIds.length;
        if (missing === 0) return startNight({ ...state, readyIds }, now);
        const lastCall = missing <= Math.max(1, Math.floor(state.seatOrder.length / 4));
        const phaseDeadline = lastCall
          ? Math.min(state.phaseDeadline ?? Infinity, now + PEEK_LAST_CALL_MS)
          : state.phaseDeadline;
        return { state: { ...state, readyIds, phaseDeadline } };
      }

      case 'night_choice':
        return isNight(state.phase) ? chooseAtNight(state, actorId, action, now) : { state };

      case 'see_truth':
        if (!canSeeTruth(state, actorId) || state.truthIds.includes(actorId)) return { state };
        return { state: { ...state, truthIds: [...state.truthIds, actorId] } };

      case 'sheriff_signup': {
        if (state.phase !== 'sheriff_signup' || !isAlive(state, actorId)) return { state };
        if (typeof action.run !== 'boolean') return { state, error: NOT_THIS_ONE };
        const signups = { ...state.signups, [actorId]: action.run };
        const next = { ...state, signups };
        const complete = state.aliveIds.every((id) => id in signups);
        return complete ? finishSignup(next, now, seats) : { state: next };
      }

      case 'cast_vote': {
        const { vote } = state;
        if (state.phase !== 'vote' || !vote) return { state };
        if (!vote.voterIds.includes(actorId)) return { state, error: NOT_VOTING };
        const { targetId } = action;
        if (targetId !== 'abstain' && !vote.candidateIds.includes(targetId)) {
          return { state, error: NOT_A_TARGET };
        }
        if (targetId === actorId && vote.topic === 'exile') return { state, error: NOT_A_TARGET };
        const ballots = { ...vote.ballots, [actorId]: targetId };
        const next = { ...state, vote: { ...vote, ballots } };
        return vote.voterIds.every((id) => id in ballots) ? closeVote(next, now) : { state: next };
      }

      case 'end_speech':
        return state.phase === 'speech' && state.speech?.speakerId === actorId
          ? nextSpeaker(state, now, seats)
          : { state };

      case 'hunter_shoot':
        if (state.phase !== 'hunter' || state.hunterId !== actorId) return { state };
        if (action.targetId !== null && !livingTarget(action.targetId)) {
          return { state, error: NOT_A_TARGET };
        }
        return shoot(state, action.targetId, now);

      case 'pass_badge':
        if (state.phase !== 'badge' || state.badgeFromId !== actorId) return { state };
        if (action.targetId !== null && !livingTarget(action.targetId)) {
          return { state, error: NOT_A_TARGET };
        }
        return passBadge(state, action.targetId, now);

      default:
        return { state };
    }
  },

  onTick(state, now, seats) {
    if (state.phaseDeadline === undefined) return null;
    const due = Math.min(state.phaseDeadline, state.stepClosesAt ?? Infinity);
    if (now < due) return null;
    switch (state.phase) {
      case 'role_peek':
        return startNight(state, now);
      case 'night_act':
      case 'night_witch':
        return closeNightStep(state, now, seats);
      case 'sheriff_signup':
        return finishSignup(state, now, seats);
      case 'speech':
        return nextSpeaker(state, now, seats);
      case 'vote':
        return closeVote(state, now);
      case 'hunter':
        return shoot(state, null, now, true);
      case 'badge':
        return passBadge(state, null, now, true);
      default:
        return proceed(state, now, seats);
    }
  },

  forceSkipCurrent(state, seats) {
    const now = Date.now();
    return this.onTick?.({ ...state, phaseDeadline: state.phaseDeadline && now }, now, seats) ?? { state };
  },

  shiftDeadlines(state, deltaMs) {
    const later = (at: number | undefined) => (at === undefined ? undefined : at + deltaMs);
    return {
      ...state,
      phaseDeadline: later(state.phaseDeadline),
      stepClosesAt: later(state.stepClosesAt),
      stepEarliestEnd: state.stepEarliestEnd + deltaMs,
    };
  },

  botPaceMs(state) {
    switch (state.phase) {
      case 'night_act':
      case 'night_witch':
      case 'vote':
        return [2_000, 6_000];
      case 'hunter':
      case 'badge':
        return [3_500, 5_500];
      default:
        return [900, 2_500];
    }
  },

  projectPublic(state) {
    const over = state.phase === 'game_over';
    const { vote } = state;
    return {
      phase: state.phase,
      phaseDeadline: state.phaseDeadline,
      dayNumber: state.dayNumber,
      aliveIds: state.aliveIds,
      deaths: over
        ? state.deaths
        : state.deaths.map((d) => (d.cause === 'poison' ? { ...d, cause: 'night' as const } : d)),
      rolePool: state.rolePool,
      calmFirstNight: hasCalmFirstNight(state),
      witchHasNoAntidote: state.rolePool.witch > 0 && state.seatOrder.length === NO_ANTIDOTE,
      readyIds: state.readyIds,
      sheriffId: state.sheriffId,
      answeredIds: Object.keys(state.signups),
      speech: state.speech,
      vote: vote && {
        topic: vote.topic,
        revote: vote.revote,
        candidateIds: vote.candidateIds,
        voterIds: vote.voterIds,
        votedIds: Object.keys(vote.ballots),
      },
      hunterId: state.hunterId,
      badgeFromId: state.badgeFromId,
      log: state.log,
      winner: state.winner,
      points: state.points,
      truth: over ? truthOf(state) : undefined,
      sharpestEye: over ? sharpestEye(state) : undefined,
    };
  },

  projectPrivate(state, playerId) {
    const role = state.roles[playerId];
    const nights = nightHistoryOf(state);
    const isSeer = role === 'seer';
    const isWitch = role === 'witch';
    return {
      playerId,
      role,
      alive: isAlive(state, playerId),
      packIds: role === 'werewolf' ? state.seatOrder.filter((id) => isWolf(state, id)) : undefined,
      night: isNight(state.phase) ? nightViewOf(state, playerId) : undefined,
      seerChecks: isSeer
        ? nights.flatMap((n) => (n.check ? [{ ...n.check, night: n.night }] : []))
        : undefined,
      potions: isWitch
        ? {
            antidote: state.hasAntidote,
            poison: state.hasPoison,
            healedId: nights.find((n) => n.healed)?.attackedId ?? null,
            poisonedId: nights.find((n) => n.poisonedId)?.poisonedId ?? null,
          }
        : undefined,
      lastGuardedId: role === 'guard' ? state.lastGuardedId : undefined,
      myBallot: state.vote?.ballots[playerId],
      mySignup: state.signups[playerId],
      canSeeTruth: canSeeTruth(state, playerId),
      truth: state.truthIds.includes(playerId) ? truthOf(state) : undefined,
    };
  },

  /** AI players decide from the same two views a person would have, and nothing else. */
  computeBotAction(state, botId, seats) {
    if (!Object.hasOwn(state.roles, botId)) return null;
    return chooseBotAction(this.projectPublic(state), this.projectPrivate(state, botId), (id) =>
      isPerson(seats, id),
    );
  },
};
