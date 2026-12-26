import type { LocalizedText } from '../../shared/types/common.js';
import {
  ONENIGHT_MIDDLE,
  ONENIGHT_NOBODY,
  onenightCardsTimeline,
  onenightFulfils,
  onenightIsMiddle,
  onenightReplayTimeline,
  onenightTask,
  onenightTeamOf,
  onenightVotedOut,
  onenightVoteTimeline,
  type OnenightClaim,
  type OnenightNightStep,
  type OnenightOptions,
  type OnenightOut,
  type OnenightPhase,
  type OnenightPlace,
  type OnenightPrivateState,
  type OnenightPublicState,
  type OnenightReason,
  type OnenightResult,
  type OnenightRole,
  type OnenightSight,
  type OnenightStory,
  type OnenightTeam,
} from '../../shared/types/onenight.js';
import { discussionIds, majorityOf } from '../../shared/types/undercover.js';
import type { PlayerSeat } from '../../shared/types.js';
import { chooseOnenightAction } from '../data/onenightBots.js';
import { onenightDeck } from '../data/onenightDecks.js';
import { randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const PEEK_MS = 60_000;
const NIGHT_MS = 45_000;
/** Never over before the announcer has finished. */
const NIGHT_MIN_MS = 9_000;
/** Hides whose choice was the last one. */
const NIGHT_TAIL_MS = [800, 2_200] as const;
const DAWN_MS = 8_000;
const VOTE_MS = 45_000;
/** After the last ballot, so that a slip of the finger can still be put right. */
const VOTE_TAIL_MS = 1_800;
const WINNER_MS = 7_500;

const TEAM_POINTS = 2;
const TANNER_POINTS = 3;
const EARLIER_CLAIMS_KEPT = 3;

/** AI players speak up one after another, in an order that has nothing to do with their cards. */
const FIRST_AI_CLAIM_MS = 7_000;
const NEXT_AI_CLAIM_MS = 6_000;
/** After the last of them, time for second thoughts. */
const SECOND_THOUGHTS_MS = 15_000;

export interface OnenightState {
  options: OnenightOptions;
  phase: OnenightPhase;
  phaseDeadline?: number;
  /** When a night or a vote with nobody left to wait for ends. The public deadline stays. */
  closesAt?: number;
  /** The night does not end before this. */
  earliestDawn: number;
  playerIds: string[];
  deck: OnenightRole[];
  dealt: Record<OnenightPlace, OnenightRole>;
  /** Where the cards lie at the end of the night; as dealt until then. */
  final: Record<OnenightPlace, OnenightRole>;
  readyIds: string[];
  choices: Record<string, OnenightPlace[]>;
  night: OnenightNightStep[];
  claims: Record<string, OnenightClaim>;
  /** How far into the discussion the AI speaks up for a player. */
  speakAfterMs: Record<string, number>;
  votes: Record<string, string>;
  outs: OnenightOut[];
  result: OnenightResult | null;
}

export type OnenightAction =
  | { type: 'ready' }
  | { type: 'night_choice'; places: OnenightPlace[] }
  | { type: 'claim'; story: OnenightStory | null }
  | { type: 'ready_to_vote'; ready: boolean }
  | { type: 'start_vote' }
  | { type: 'cast_vote'; targetId: string };

type Step = GameStep<OnenightState>;
type Result = GameStepResult<OnenightState>;

/** Shown in the open, so it must not say what the player was trying to do. */
const NOT_THIS_CHOICE: LocalizedText = { zh: '不能这样选，换一个吧', en: 'That choice is not possible. Pick another' };
const NOT_A_STORY: LocalizedText = { zh: '这个说法不完整，再选一次', en: 'That claim is not complete. Pick again' };
const NOT_A_TARGET: LocalizedText = { zh: '不能投给这个人', en: 'You cannot vote for this player' };
const HOST_ONLY: LocalizedText = { zh: '只有房主可以', en: 'Only the host can do that' };

function talkMs({ options, playerIds }: OnenightState): number {
  if (options.talkSeconds > 0) return options.talkSeconds * 1_000;
  if (playerIds.length <= 4) return 180_000;
  return playerIds.length <= 6 ? 240_000 : 300_000;
}

// ---------------------------------------------------------------- night

const dealtWolves = (state: OnenightState) => state.playerIds.filter((id) => state.dealt[id] === 'werewolf');

const taskOf = (state: OnenightState, id: string) =>
  onenightTask(state.dealt[id], dealtWolves(state).length === 1);

function startNight(state: OnenightState, now: number): Step {
  return {
    state: {
      ...state,
      phase: 'night',
      readyIds: [],
      earliestDawn: now + NIGHT_MIN_MS,
      phaseDeadline: now + NIGHT_MS,
    },
    voiceClip: 'onenight_night',
    sfx: 'wolfHowl',
  };
}

const isListOf = <T>(value: unknown, isItem: (item: unknown) => item is T, max: number): value is T[] =>
  Array.isArray(value) && value.length <= max && value.every(isItem);

const isPlaceIn =
  (state: OnenightState) =>
  (value: unknown): value is OnenightPlace =>
    typeof value === 'string' && (state.playerIds.includes(value) || onenightIsMiddle(value));

const allDifferent = (places: readonly OnenightPlace[]) => new Set(places).size === places.length;

function chooseAtNight(state: OnenightState, actorId: string, places: unknown, now: number): Result {
  if (state.phase !== 'night') return { state };
  const legal =
    isListOf(places, isPlaceIn(state), 2) &&
    allDifferent(places) &&
    !places.includes(actorId) &&
    onenightFulfils(taskOf(state, actorId), places);
  if (!legal) return { state, error: NOT_THIS_CHOICE };
  const choices = { ...state.choices, [actorId]: [...places] };
  let { closesAt } = state;
  if (closesAt === undefined && state.playerIds.every((id) => id in choices)) {
    const [min, max] = NIGHT_TAIL_MS;
    closesAt = Math.max(now, state.earliestDawn) + min + randomInt(max - min);
  }
  return { state: { ...state, choices, closesAt } };
}

/** Everybody chose at the same time; what happens is settled here, always in the same order. */
function playNight(state: OnenightState): Pick<OnenightState, 'final' | 'night'> {
  const cards = { ...state.dealt };
  const night: OnenightNightStep[] = [];
  const look = (places: OnenightPlace[]): OnenightSight[] => places.map((place) => ({ place, role: cards[place] }));
  const swap = (a: OnenightPlace, b: OnenightPlace) => {
    [cards[a], cards[b]] = [cards[b], cards[a]];
  };
  /** Runs one role's step if a player holds that card. */
  const step = (
    role: OnenightRole,
    act: (id: string, places: OnenightPlace[]) => Partial<OnenightNightStep>,
  ) => {
    const id = state.playerIds.find((p) => state.dealt[p] === role);
    if (!id) return;
    const choice: OnenightPlace[] | undefined = state.choices[id];
    const waitsForChoice = role !== 'minion' && role !== 'insomniac';
    night.push({
      role,
      actorIds: [id],
      seen: [],
      ...(waitsForChoice && choice === undefined && { timedOut: true }),
      ...act(id, choice ?? []),
    });
  };

  const wolves = dealtWolves(state);
  if (wolves.length > 1) night.push({ role: 'werewolf', actorIds: wolves, seen: look(wolves) });
  else step('werewolf', (_, places) => ({ seen: look(places) }));
  step('minion', () => ({ seen: look(wolves) }));
  step('seer', (_, places) => ({ seen: look([...places].sort()) }));
  step('robber', (id, [victim]) => {
    if (!victim) return {};
    swap(id, victim);
    return { swapped: [id, victim], seen: look([id]) };
  });
  step('troublemaker', (_, [a, b]) => {
    if (!a || !b) return {};
    swap(a, b);
    return { swapped: [a, b] };
  });
  step('drunk', (id, [middle]) => {
    if (!middle) return {};
    swap(id, middle);
    return { swapped: [id, middle] };
  });
  step('insomniac', (id) => ({ seen: look([id]) }));
  return { final: cards, night };
}

function breakDawn(state: OnenightState, now: number): Step {
  return {
    state: {
      ...state,
      ...playNight(state),
      phase: 'dawn',
      closesAt: undefined,
      phaseDeadline: now + DAWN_MS,
    },
    voiceClip: 'onenight_dawn',
  };
}

// ---------------------------------------------------------------- discussion

function startDiscussion(state: OnenightState, now: number): Step {
  return { state: { ...state, phase: 'discussion', phaseDeadline: now + talkMs(state) } };
}

/** A clean copy of a claim that makes sense at this table, or null. It need not be true. */
function readStory(state: OnenightState, actorId: string, raw: unknown): OnenightStory | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { role, seen, swapped } = raw as Record<string, unknown>;
  const isPlace = isPlaceIn(state);
  const isRole = (value: unknown): value is OnenightRole => state.deck.includes(value as OnenightRole);
  const isSight = (value: unknown): value is OnenightSight => {
    if (typeof value !== 'object' || value === null) return false;
    const sight = value as Record<string, unknown>;
    return isPlace(sight.place) && isRole(sight.role);
  };
  if (!isRole(role) || !isListOf(seen, isSight, 2)) return null;
  const places = seen.map((s) => s.place);
  const pair = swapped ?? [];
  if (!isListOf(pair, isPlace, 2) || !allDifferent(places) || !allDifferent(pair)) return null;

  const middle = [...places, ...pair].filter(onenightIsMiddle).length;
  const onlyOwnCard = places.every((p) => p === actorId);
  const onlyOthers = [...places, ...pair].every((p) => p !== actorId);
  const isTold = {
    seer: pair.length === 0 && onlyOthers && (middle === 0 ? places.length <= 1 : middle === places.length),
    werewolf: pair.length === 0 && onlyOthers && places.length <= 1,
    minion: pair.length === 0 && onlyOthers && middle === 0,
    robber: onlyOwnCard && middle === 0 && pair.length === places.length * 2 && (pair.length === 0 || pair[0] === actorId),
    troublemaker: places.length === 0 && onlyOthers && middle === 0 && pair.length !== 1,
    drunk: places.length === 0 && (pair.length === 0 || (pair[0] === actorId && middle === 1)),
    insomniac: pair.length === 0 && onlyOwnCard,
  } as Partial<Record<OnenightRole, boolean>>;
  if (!(isTold[role] ?? places.length + pair.length === 0)) return null;
  return {
    role,
    seen: seen.map((s) => ({ place: s.place, role: s.role })),
    ...(pair.length === 2 && { swapped: [pair[0], pair[1]] }),
  };
}

function takeClaim(state: OnenightState, actorId: string, raw: unknown): Result {
  if (state.phase !== 'discussion') return { state };
  const story = raw === null ? null : readStory(state, actorId, raw);
  if (raw !== null && !story) return { state, error: NOT_A_STORY };
  const before = state.claims[actorId];
  if (!story && !before?.story) return { state };
  if (JSON.stringify(story) === JSON.stringify(before?.story)) return { state };
  const given = before?.earlier ?? [];
  const dropped = before?.story && before.story.role !== story?.role ? [before.story.role] : [];
  const earlier = [...given, ...dropped].slice(-EARLIER_CLAIMS_KEPT);
  return {
    state: { ...state, claims: { ...state.claims, [actorId]: { story, earlier } } },
    sfx: 'cardSlide',
  };
}

/** More than half want to vote. That can also come about because somebody else has left. */
function isTalkedOut({ playerIds, readyIds }: OnenightState, seats: PlayerSeat[]): boolean {
  const counting = discussionIds(playerIds, seats);
  return counting.filter((id) => readyIds.includes(id)).length >= majorityOf(counting.length);
}

function takeReadyToVote(
  state: OnenightState,
  actorId: string,
  ready: unknown,
  seats: PlayerSeat[],
  now: number,
): Result {
  if (state.phase !== 'discussion' || typeof ready !== 'boolean') return { state };
  if (state.readyIds.includes(actorId) === ready) return { state };
  const readyIds = ready ? [...state.readyIds, actorId] : state.readyIds.filter((id) => id !== actorId);
  const next = { ...state, readyIds };
  return isTalkedOut(next, seats) ? startVote(next, now) : { state: next };
}

// ---------------------------------------------------------------- vote

function startVote(state: OnenightState, now: number): Step {
  return {
    state: { ...state, phase: 'vote', phaseDeadline: now + VOTE_MS },
    voiceClip: 'onenight_vote',
    sfx: 'gavelBang',
  };
}

function takeVote(state: OnenightState, actorId: string, targetId: unknown, now: number): Result {
  if (state.phase !== 'vote') return { state };
  const isTarget =
    typeof targetId === 'string' &&
    targetId !== actorId &&
    (targetId === ONENIGHT_NOBODY || state.playerIds.includes(targetId));
  if (!isTarget) return { state, error: NOT_A_TARGET };
  const votes = { ...state.votes, [actorId]: targetId };
  const everybody = state.playerIds.every((id) => id in votes);
  return { state: { ...state, votes, closesAt: everybody ? (state.closesAt ?? now + VOTE_TAIL_MS) : undefined } };
}

/** The players who were voted out, and whoever a hunter among them voted for. */
function findOuts({ playerIds, votes, final }: OnenightState): OnenightOut[] {
  const outs: OnenightOut[] = onenightVotedOut(playerIds, votes).map((playerId) => ({
    playerId,
    role: final[playerId],
  }));
  const hunter = outs.find((o) => o.role === 'hunter')?.playerId;
  const shot = hunter && votes[hunter];
  if (shot && shot !== ONENIGHT_NOBODY && !outs.some((o) => o.playerId === shot)) {
    outs.push({ playerId: shot, role: final[shot], shotBy: hunter });
  }
  return outs;
}

/** With no werewolf at the table, a minion takes their place. */
function judge({ playerIds, final }: OnenightState, outs: OnenightOut[]): Pick<OnenightResult, 'reason' | 'winners'> {
  const atTable = (role: OnenightRole) => playerIds.some((id) => final[id] === role);
  const isOut = (role: OnenightRole) => outs.some((o) => o.role === role);
  const tannerToo: OnenightTeam[] = isOut('tanner') ? ['tanner'] : [];
  const village = (reason: OnenightReason) => ({ reason, winners: ['village' as const, ...tannerToo] });

  if (isOut('werewolf')) return village('wolf_out');
  if (!atTable('werewolf')) {
    if (outs.length === 0) return village('nobody_out');
    if (isOut('minion')) return village('minion_out');
  }
  if (isOut('tanner')) return { reason: 'tanner_out', winners: ['tanner'] };
  if (atTable('werewolf')) return { reason: 'wolves_hidden', winners: ['wolves'] };
  if (atTable('minion')) return { reason: 'minion_hidden', winners: ['wolves'] };
  return { reason: 'innocent_out', winners: [] };
}

function settle(state: OnenightState): OnenightState {
  const outs = findOuts(state);
  const { reason, winners } = judge(state, outs);
  const hasWon = (id: string) => {
    const team = onenightTeamOf(state.final[id]);
    if (!winners.includes(team)) return false;
    return team !== 'tanner' || outs.some((o) => o.playerId === id);
  };
  const winnerIds = state.playerIds.filter(hasWon);
  const pointsOf = (id: string) => (state.final[id] === 'tanner' ? TANNER_POINTS : TEAM_POINTS);
  return {
    ...state,
    outs,
    result: {
      reason,
      winners,
      winnerIds,
      points: Object.fromEntries(winnerIds.map((id) => [id, pointsOf(id)])),
      wolfIds: state.playerIds.filter((id) => state.final[id] === 'werewolf'),
    },
  };
}

function openVotes(state: OnenightState, now: number): Step {
  return {
    state: {
      ...settle(state),
      phase: 'vote_reveal',
      closesAt: undefined,
      phaseDeadline: now + onenightVoteTimeline(state.playerIds.length).totalMs,
    },
    sfx: 'revealDrum',
  };
}

function turnCards(state: OnenightState, now: number): Step {
  if (state.outs.length === 0) return announceWinner(state, now);
  const { totalMs } = onenightCardsTimeline(state.outs.length);
  return { state: { ...state, phase: 'cards', phaseDeadline: now + totalMs }, sfx: 'revealDrum' };
}

function announceWinner(state: OnenightState, now: number): Step {
  const winners = state.result?.winners ?? [];
  const voiceClip = winners.includes('village')
    ? 'onenight_village'
    : winners.includes('wolves')
      ? 'onenight_wolves'
      : undefined;
  return {
    state: { ...state, phase: 'winner', phaseDeadline: now + WINNER_MS },
    sfx: winners.length > 0 ? 'victoryFanfare' : 'gavelBang',
    ...(voiceClip && { voiceClip }),
  };
}

function startReplay(state: OnenightState, now: number): Step {
  const { totalMs } = onenightReplayTimeline(state.night.length);
  return { state: { ...state, phase: 'replay', phaseDeadline: now + totalMs } };
}

function finishMatch(state: OnenightState): Step {
  return {
    state: { ...state, phase: 'game_over', phaseDeadline: undefined },
    scoreDeltas: state.result?.points ?? {},
  };
}

function advance(state: OnenightState, now: number): Step {
  switch (state.phase) {
    case 'role_peek':
      return startNight(state, now);
    case 'night':
      return breakDawn(state, now);
    case 'dawn':
      return startDiscussion(state, now);
    case 'discussion':
      return startVote(state, now);
    case 'vote':
      return openVotes(state, now);
    case 'vote_reveal':
      return turnCards(state, now);
    case 'cards':
      return announceWinner(state, now);
    case 'winner':
      return startReplay(state, now);
    case 'replay':
      return finishMatch(state);
    case 'game_over':
      return { state };
  }
}

function hunchIds({ playerIds, choices, dealt }: OnenightState): string[] {
  const asked = playerIds.filter((id) => ['insomniac', 'tanner', 'hunter', 'villager'].includes(dealt[id]));
  return asked.filter((id) => dealt[choices[id]?.[0]] === 'werewolf');
}

const REVEALED_FROM: readonly OnenightPhase[] = ['vote_reveal', 'cards', 'winner', 'replay', 'game_over'];
/** Whether the match has reached this part of the reveal. */
const hasReached = (state: OnenightState, phase: OnenightPhase) =>
  REVEALED_FROM.indexOf(state.phase) >= REVEALED_FROM.indexOf(phase);

export const onenightGame: GameDefinition<
  OnenightState,
  OnenightOptions,
  OnenightPublicState,
  OnenightPrivateState,
  OnenightAction
> = {
  id: 'onenight',
  minPlayers: 3,
  maxPlayers: 10,
  defaultOptions: { roleSet: 'standard', talkSeconds: 0 },

  createInitialState(seats, rawOptions) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const playerIds = seats.map((s) => s.id);
    const deck = onenightDeck(options.roleSet, playerIds.length);
    const cards = shuffle(deck);
    const dealt = Object.fromEntries([...playerIds, ...ONENIGHT_MIDDLE].map((place, i) => [place, cards[i]]));
    const speakers = shuffle(playerIds);
    return {
      state: {
        options,
        phase: 'role_peek',
        phaseDeadline: Date.now() + PEEK_MS,
        earliestDawn: 0,
        playerIds,
        deck,
        dealt,
        final: dealt,
        readyIds: [],
        choices: {},
        night: [],
        claims: {},
        speakAfterMs: Object.fromEntries(
          speakers.map((id, i) => [id, FIRST_AI_CLAIM_MS + i * NEXT_AI_CLAIM_MS + randomInt(3_000)]),
        ),
        votes: {},
        outs: [],
        result: null,
      },
    };
  },

  applyAction(state, actorId, action, seats) {
    if (!state.playerIds.includes(actorId)) return { state };
    const now = Date.now();
    switch (action.type) {
      case 'ready': {
        if (state.phase !== 'role_peek' || state.readyIds.includes(actorId)) return { state };
        const next = { ...state, readyIds: [...state.readyIds, actorId] };
        return next.readyIds.length < state.playerIds.length ? { state: next } : startNight(next, now);
      }
      case 'night_choice':
        return chooseAtNight(state, actorId, action.places, now);
      case 'claim':
        return takeClaim(state, actorId, action.story);
      case 'ready_to_vote':
        return takeReadyToVote(state, actorId, action.ready, seats, now);
      case 'start_vote':
        if (state.phase !== 'discussion') return { state };
        if (!seats.some((s) => s.id === actorId && s.isHost)) return { state, error: HOST_ONLY };
        return startVote(state, now);
      case 'cast_vote':
        return takeVote(state, actorId, action.targetId, now);
      default:
        return { state };
    }
  },

  onTick(state, now, seats) {
    const end = Math.min(state.phaseDeadline ?? Infinity, state.closesAt ?? Infinity);
    const isDone = state.phase === 'discussion' && isTalkedOut(state, seats);
    return isDone || now >= end ? advance(state, now) : null;
  },

  forceSkipCurrent(state) {
    return advance(state, Date.now());
  },

  shiftDeadlines(state, deltaMs) {
    const shift = (at: number | undefined) => at && at + deltaMs;
    return {
      ...state,
      earliestDawn: state.earliestDawn + deltaMs,
      closesAt: shift(state.closesAt),
      phaseDeadline: shift(state.phaseDeadline),
    };
  },

  projectPublic(state) {
    return {
      phase: state.phase,
      phaseDeadline: state.phaseDeadline,
      playerIds: state.playerIds,
      deck: state.deck,
      readyIds: state.readyIds,
      claims: state.claims,
      votedIds: state.playerIds.filter((id) => id in state.votes),
      votes: hasReached(state, 'vote_reveal') ? state.votes : null,
      outs: hasReached(state, 'cards') ? state.outs : null,
      result: hasReached(state, 'winner') ? state.result : null,
      truth: hasReached(state, 'replay')
        ? { dealt: state.dealt, final: state.final, night: state.night, hunchIds: hunchIds(state) }
        : null,
    };
  },

  projectPrivate(state, playerId) {
    const role = state.dealt[playerId];
    const others = dealtWolves(state).filter((id) => id !== playerId);
    const story = state.night.find((s) => s.actorIds.includes(playerId)) ?? null;
    return {
      playerId,
      role,
      ...(onenightTeamOf(role) === 'wolves' && { wolfIds: others }),
      choice: state.phase === 'night' ? state.choices[playerId] : undefined,
      story,
      vote: state.votes[playerId],
    };
  },

  computeBotAction(state, botId, seats) {
    if (!state.playerIds.includes(botId)) return null;
    const talkedMs = state.phase === 'discussion' ? Date.now() - (state.phaseDeadline ?? 0) + talkMs(state) : 0;
    return chooseOnenightAction(this.projectPublic(state), this.projectPrivate(state, botId), {
      msSinceTurn: talkedMs - state.speakAfterMs[botId],
      everybodyHasSpoken: talkedMs > Math.max(...Object.values(state.speakAfterMs)) + SECOND_THOUGHTS_MS,
      asksForVote: discussionIds(state.playerIds, seats).includes(botId),
    });
  },

  botPaceMs(state) {
    switch (state.phase) {
      case 'role_peek':
        return [1_500, 6_000];
      case 'night':
        return [4_000, 12_000];
      case 'vote':
        return [3_000, 9_000];
      default:
        return [900, 1_500];
    }
  },
};
