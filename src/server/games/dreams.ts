import type { LocalizedText } from '../../shared/types/common.js';
import type { Language, PlayerSeat } from '../../shared/types.js';
import {
  DREAMS_HAND_SIZE,
  DREAMS_POINTS,
  cleanDreamsClue,
  dreamsClueProblem,
  dreamsHangTimeline,
  dreamsRevealTimeline,
  type DreamsClue,
  type DreamsOptions,
  type DreamsOutcome,
  type DreamsPhase,
  type DreamsPicture,
  type DreamsPrivateState,
  type DreamsPublicState,
  type DreamsRanking,
  type DreamsRound,
} from '../../shared/types/dreams.js';
import { choosePicture, guessPicture, writeClue } from '../data/dreamsBots.js';
import { dreamsPicturesOnFile } from '../data/dreamsGallery.js';
import { pickOne, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult, MatchContext } from './engine.js';

const PICK_MS = 45_000;
const SECOND_PICTURE_MS = 15_000;
const VOTE_MS = 45_000;
const RESULT_MS = 16_000;
const SKIPPED_MS = 4_500;
/** The first round comes together with learning how the game works. */
const FIRST_ROUND_EXTRA_MS = 20_000;
/** Once only people who dropped out are missing, the table does not wait much longer. */
const OFFLINE_GRACE_MS = 8_000;
/** Without the storyteller the round is lost, so there is more time to come back. */
const OFFLINE_TELLER_GRACE_MS = 20_000;
/** With three players there would be too few pictures on the wall. */
const TWO_PICTURES_UP_TO = 3;

export interface DreamsState {
  options: DreamsOptions;
  language: Language;
  phase: DreamsPhase;
  playerIds: string[];
  /** One lap of storytellers. */
  tellerOrder: string[];
  rounds: number;
  picksEach: number;
  handSize: number;
  round: number;
  deck: string[];
  discard: string[];
  hands: Record<string, string[]>;
  /** The storyteller's picture while the clue is being written. */
  held?: string;
  clue: DreamsClue | null;
  /** Still in the hands while people choose, and on the wall afterwards. */
  picks: Record<string, string[]>;
  /** Pictures that were drawn because time ran out. */
  drawn: string[];
  wall: string[];
  votes: Record<string, string>;
  readyIds: string[];
  scores: Record<string, number>;
  history: DreamsRound[];
  rankings: DreamsRanking[] | null;
  phaseDeadline?: number;
  /** The deadline this phase had before it was cut short for people who dropped out. */
  fullDeadline?: number;
}

export type DreamsAction =
  | { type: 'hold'; round: number; picture: string }
  | { type: 'tell'; round: number; picture: string; text?: string; aloud?: boolean }
  | { type: 'pick'; round: number; picture: string }
  | { type: 'vote'; round: number; picture: string }
  | { type: 'ready'; round: number };

type Step = GameStep<DreamsState>;
type StepResult = GameStepResult<DreamsState>;

const REFUSED = {
  notValid: { zh: '没有收到，请再试一次', en: 'That did not work, please try again' },
  notTeller: { zh: '这一轮不是你出题', en: 'You are not the storyteller this round' },
  teller: { zh: '这一轮你出题，等大家就好', en: 'You are the storyteller, just wait for the others' },
  notYours: { zh: '你手里没有这张画', en: 'That picture is not in your hand' },
  notOnWall: { zh: '墙上没有这张画', en: 'That picture is not on the wall' },
  own: { zh: '不能投自己的画', en: 'You cannot vote for your own picture' },
} satisfies Record<string, LocalizedText>;

const tellerOf = (state: DreamsState) => state.tellerOrder[(state.round - 1) % state.tellerOrder.length];
const othersOf = (state: DreamsState) => state.playerIds.filter((id) => id !== tellerOf(state));
const hasPicked = (state: DreamsState, id: string) => state.picks[id]?.length === state.picksEach;
const hasVoted = (state: DreamsState, id: string) => state.votes[id] !== undefined;
const isLastRound = (state: DreamsState) => state.round === state.rounds;
const extraTime = (state: DreamsState) => (state.round === 1 ? FIRST_ROUND_EXTRA_MS : 0);

/** Every change of phase goes through here, so that no deadline outlives its phase. */
const enter = (
  state: DreamsState,
  phase: DreamsPhase,
  phaseDeadline: number | undefined,
  change: Partial<DreamsState> = {},
): DreamsState => ({ ...state, ...change, phase, phaseDeadline, fullDeadline: undefined });

// ----------------------------------------------------------------- setting up

/** Everybody tells equally often, and a match has seven to twelve rounds. */
function lapsFor(players: number, option: number): number {
  if (option > 0) return option;
  if (players <= 4) return 3;
  return players <= 6 ? 2 : 1;
}

/** Smaller hands when there are few pictures, or the same ones would come straight back from the wall. */
const handSizeFor = (pictures: number, players: number) =>
  Math.min(DREAMS_HAND_SIZE, Math.floor(pictures / players) - 1);

/** New pictures first, then those from earlier matches, the latest of them last. */
function freshDeck(pictures: string[], usedContent: readonly string[]): string[] {
  const used = new Set(usedContent);
  const recent = new Set(usedContent.slice(-pictures.length / 2));
  const staleness = (id: string) => (recent.has(id) ? 2 : used.has(id) ? 1 : 0);
  return shuffle(pictures).sort((a, b) => staleness(a) - staleness(b));
}

/** Round the table, starting with a random person. */
function tellersFrom(seats: PlayerSeat[]): string[] {
  const people = seats.filter((s) => !s.isBot);
  const start = seats.indexOf(pickOne(people.length > 0 ? people : seats));
  return [...seats.slice(start), ...seats.slice(0, start)].map((s) => s.id);
}

// --------------------------------------------------------------------- rounds

function startRound(state: DreamsState, now: number): Step {
  const missingFor = (id: string) => state.handSize - (state.hands[id]?.length ?? 0);
  const needed = state.playerIds.reduce((sum, id) => sum + missingFor(id), 0);
  const reshuffles = state.deck.length < needed;
  // What hung on the wall a moment ago comes back last.
  const deck = reshuffles ? [...state.deck, ...shuffle(state.discard), ...state.wall] : [...state.deck];
  const dealt = deck.splice(0, needed);
  const waiting = [...dealt];
  const hands = Object.fromEntries(
    state.playerIds.map((id) => [id, [...(state.hands[id] ?? []), ...waiting.splice(0, missingFor(id))]]),
  );
  const next = { ...state, round: state.round + 1 };
  return {
    state: enter(next, 'clue', now + state.options.clueSeconds * 1_000 + extraTime(next), {
      deck,
      discard: reshuffles ? [] : [...state.discard, ...state.wall],
      hands,
      held: undefined,
      clue: null,
      picks: {},
      drawn: [],
      wall: [],
      votes: {},
      readyIds: [],
    }),
    sfx: 'cardSlide',
    usedContent: dealt,
  };
}

function giveClue(state: DreamsState, picture: string, clue: DreamsClue, now: number): Step {
  const time = PICK_MS + (state.picksEach - 1) * SECOND_PICTURE_MS + extraTime(state);
  return {
    state: enter(state, 'pick', now + time, { clue, held: picture, picks: { [tellerOf(state)]: [picture] } }),
    sfx: 'cardFlip',
  };
}

function skipRound(state: DreamsState, now: number): Step {
  const round: DreamsRound = { tellerId: tellerOf(state), outcome: 'skipped', pictures: [], points: {} };
  return { state: enter(state, 'skipped', now + SKIPPED_MS, { history: [...state.history, round] }) };
}

/** Takes the chosen pictures out of the hands; whoever has not chosen gives a random one. */
function hangPictures(state: DreamsState, now: number): Step {
  const drawn: string[] = [];
  const picks = { ...state.picks };
  for (const id of othersOf(state)) {
    const chosen = picks[id] ?? [];
    const rest = shuffle(state.hands[id].filter((picture) => !chosen.includes(picture)));
    const extra = rest.slice(0, state.picksEach - chosen.length);
    drawn.push(...extra);
    picks[id] = [...chosen, ...extra];
  }
  const wall = shuffle(Object.values(picks).flat());
  const hands = Object.fromEntries(
    Object.entries(state.hands).map(([id, hand]) => [id, hand.filter((picture) => !wall.includes(picture))]),
  );
  return {
    state: enter(state, 'show', now + dreamsHangTimeline(wall.length).totalMs, { picks, drawn, wall, hands }),
    voiceClip: 'dreams_show',
  };
}

function judge(state: DreamsState): DreamsRound {
  const tellerId = tellerOf(state);
  const ownerOf = (picture: string) => state.playerIds.find((id) => state.picks[id].includes(picture))!;
  const pictures: DreamsPicture[] = state.wall.map((id) => ({
    id,
    ownerId: ownerOf(id),
    voterIds: othersOf(state).filter((voter) => state.votes[voter] === id),
    ...(state.drawn.includes(id) && { drawn: true }),
  }));
  const voters = othersOf(state).filter((id) => hasVoted(state, id));
  const finders = pictures.find((p) => p.ownerId === tellerId)!.voterIds;
  const outcome: DreamsOutcome =
    finders.length === 0 ? 'none' : finders.length === voters.length ? 'all' : 'some';

  const points = Object.fromEntries(state.playerIds.map((id) => [id, 0]));
  if (outcome === 'some') {
    for (const id of [tellerId, ...finders]) points[id] += DREAMS_POINTS.found;
  } else {
    for (const id of voters) points[id] += DREAMS_POINTS.spoiled;
  }
  for (const { ownerId, voterIds } of pictures) {
    if (ownerId !== tellerId) points[ownerId] += voterIds.length * DREAMS_POINTS.fooled;
  }
  return { tellerId, outcome, clue: state.clue!, pictures, points };
}

function revealWall(state: DreamsState, now: number): Step {
  const round = judge(state);
  const votes = Object.keys(state.votes).length;
  const { totalMs } = dreamsRevealTimeline(votes, state.wall.length - 1);
  return {
    state: enter(state, 'reveal', now + totalMs, { history: [...state.history, round] }),
    sfx: 'revealDrum',
    voiceClip: 'dreams_reveal',
  };
}

function countPoints(state: DreamsState, now: number): Step {
  const { points, outcome } = state.history.at(-1)!;
  const scores = Object.fromEntries(state.playerIds.map((id) => [id, state.scores[id] + points[id]]));
  return {
    state: enter(state, 'result', now + RESULT_MS, { scores }),
    sfx: outcome === 'some' ? 'cashRegister' : 'gavelBang',
  };
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function partyPoints(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : [2, 1];
  return podium[place - 1] ?? 0;
}

function finishMatch(state: DreamsState): Step {
  const ranked = [...state.playerIds].sort((a, b) => state.scores[b] - state.scores[a]);
  const rankings = ranked.map((playerId) => {
    const score = state.scores[playerId];
    const place = ranked.findIndex((id) => state.scores[id] === score) + 1;
    return { playerId, place, score, points: partyPoints(place, ranked.length) };
  });
  return {
    state: enter(state, 'game_over', undefined, { rankings }),
    sfx: 'victoryFanfare',
    voiceClip: 'dreams_end',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

const nextRound = (state: DreamsState, now: number) => (isLastRound(state) ? finishMatch(state) : startRound(state, now));

/** A picture without a clue still gets one; without a picture the round is skipped. */
function endClueTime(state: DreamsState, now: number): Step {
  if (!state.held) return skipRound(state, now);
  return giveClue(state, state.held, { text: writeClue(state.held, state.language, saidClues(state)), written: 'for_them' }, now);
}

const saidClues = (state: DreamsState) => state.history.flatMap((round) => round.clue?.text ?? []);

/** What happens when the clock runs out, or the host moves things along. */
function advance(state: DreamsState, now: number): Step {
  switch (state.phase) {
    case 'clue':
      return endClueTime(state, now);
    case 'pick':
      return hangPictures(state, now);
    case 'show':
      return { state: enter(state, 'vote', now + VOTE_MS + extraTime(state)) };
    case 'vote':
      return revealWall(state, now);
    case 'reveal':
      return countPoints(state, now);
    case 'result':
    case 'skipped':
      return nextRound(state, now);
    case 'game_over':
      return { state };
  }
}

// -------------------------------------------------------------------- actions

function tell(state: DreamsState, action: Extract<DreamsAction, { type: 'tell' }>): StepResult {
  if (action.aloud === true) return giveClue(state, action.picture, {}, Date.now());
  if (typeof action.text !== 'string') return { state, error: REFUSED.notValid };
  const problem = dreamsClueProblem(action.text);
  if (problem) return { state, error: problem };
  return giveClue(state, action.picture, { text: cleanDreamsClue(action.text) }, Date.now());
}

/** One picture too many pushes out the one chosen first, so a choice can always be changed. */
function pick(state: DreamsState, playerId: string, picture: string): StepResult {
  const chosen = state.picks[playerId] ?? [];
  if (chosen.includes(picture)) return { state };
  const next = {
    ...state,
    picks: { ...state.picks, [playerId]: [...chosen, picture].slice(-state.picksEach) },
  };
  if (othersOf(next).every((id) => hasPicked(next, id))) return hangPictures(next, Date.now());
  return { state: next, sfx: hasPicked(state, playerId) ? undefined : 'cardSlide' };
}

function vote(state: DreamsState, playerId: string, picture: string): StepResult {
  if (!state.wall.includes(picture)) return { state, error: REFUSED.notOnWall };
  if (state.picks[playerId].includes(picture)) return { state, error: REFUSED.own };
  if (state.votes[playerId] === picture) return { state };
  const next = { ...state, votes: { ...state.votes, [playerId]: picture } };
  if (othersOf(next).every((id) => hasVoted(next, id))) return revealWall(next, Date.now());
  return { state: next, sfx: hasVoted(state, playerId) ? undefined : 'chipClink' };
}

function ready(state: DreamsState, playerId: string, seats: PlayerSeat[]): StepResult {
  if (state.readyIds.includes(playerId)) return { state };
  const next = { ...state, readyIds: [...state.readyIds, playerId] };
  const waiting = seats.some((s) => isPresentPerson(s) && !next.readyIds.includes(s.id));
  return waiting ? { state: next } : nextRound(next, Date.now());
}

const PHASE_OF: Record<DreamsAction['type'], DreamsPhase> = {
  hold: 'clue',
  tell: 'clue',
  pick: 'pick',
  vote: 'vote',
  ready: 'result',
};

function applyAction(state: DreamsState, playerId: string, action: DreamsAction, seats: PlayerSeat[]): StepResult {
  if (!Object.hasOwn(PHASE_OF, action.type) || !state.playerIds.includes(playerId)) {
    return { state, error: REFUSED.notValid };
  }
  if (!Number.isInteger(action.round) || action.round > state.round) return { state, error: REFUSED.notValid };
  // The second half of a double tap, or a tap that came too late.
  if (action.round < state.round || state.phase !== PHASE_OF[action.type]) return { state };
  if (action.type === 'ready') return ready(state, playerId, seats);

  const isTeller = playerId === tellerOf(state);
  const forTeller = action.type === 'hold' || action.type === 'tell';
  if (isTeller !== forTeller) return { state, error: isTeller ? REFUSED.teller : REFUSED.notTeller };
  if (action.type === 'vote') return vote(state, playerId, action.picture);
  if (!state.hands[playerId].includes(action.picture)) return { state, error: REFUSED.notYours };
  switch (action.type) {
    case 'hold':
      return { state: state.held === action.picture ? state : { ...state, held: action.picture } };
    case 'tell':
      return tell(state, action);
    case 'pick':
      return pick(state, playerId, action.picture);
  }
}

// ---------------------------------------------------------------------- clock

const isAi = (seat: PlayerSeat) => seat.isBot || Boolean(seat.botTakeover);
const isPresentPerson = (seat: PlayerSeat) => !isAi(seat) && seat.connected;

/** Whose move the table is waiting for. */
function missingIds(state: DreamsState, seats: PlayerSeat[]): string[] {
  switch (state.phase) {
    case 'clue':
      return [tellerOf(state)];
    case 'pick':
      return othersOf(state).filter((id) => !hasPicked(state, id));
    case 'vote':
      return othersOf(state).filter((id) => !hasVoted(state, id));
    case 'result':
      return seats.filter((s) => !isAi(s) && !state.readyIds.includes(s.id)).map((s) => s.id);
    default:
      return [];
  }
}

/** Shortens the phase while only people who dropped out are missing; whoever returns gets the time back. */
function adjustForOffline(state: DreamsState, now: number, seats: PlayerSeat[]): Step | null {
  const missing = missingIds(state, seats);
  const isOffline = (id: string) => seats.some((s) => s.id === id && !isAi(s) && !s.connected);
  if (missing.length === 0 || !missing.every(isOffline)) {
    return state.fullDeadline === undefined
      ? null
      : { state: { ...state, phaseDeadline: state.fullDeadline, fullDeadline: undefined } };
  }
  const soon = now + (state.phase === 'clue' ? OFFLINE_TELLER_GRACE_MS : OFFLINE_GRACE_MS);
  if (state.fullDeadline !== undefined || state.phaseDeadline! <= soon) return null;
  return { state: { ...state, phaseDeadline: soon, fullDeadline: state.phaseDeadline } };
}

// ------------------------------------------------------------------------- AI

/** Sees what this seat sees: its hand, the clue, the wall, and which of the pictures are its own. */
function computeBotAction(state: DreamsState, botId: string): DreamsAction | null {
  const { round, phase, clue } = state;
  const isTeller = botId === tellerOf(state);
  if (phase === 'clue' && isTeller) {
    const picture = state.held ?? pickOne(state.hands[botId]);
    return { type: 'tell', round, picture, text: writeClue(picture, state.language, saidClues(state)) };
  }
  if (phase === 'pick' && !isTeller && !hasPicked(state, botId)) {
    const free = state.hands[botId].filter((picture) => !state.picks[botId]?.includes(picture));
    return { type: 'pick', round, picture: choosePicture(clue!.text, free) };
  }
  if (phase === 'vote' && !isTeller && !hasVoted(state, botId)) {
    const others = state.wall.filter((picture) => !state.picks[botId].includes(picture));
    return { type: 'vote', round, picture: guessPicture(clue!.text, others) };
  }
  return null;
}

function botPaceMs({ phase }: DreamsState): readonly [number, number] {
  return phase === 'clue' ? [7_000, 12_000] : [5_000, 15_000];
}

// ---------------------------------------------------------------- projections

function doneIds(state: DreamsState): string[] {
  switch (state.phase) {
    case 'pick':
      return othersOf(state).filter((id) => hasPicked(state, id));
    case 'vote':
      return othersOf(state).filter((id) => hasVoted(state, id));
    case 'result':
      return state.readyIds;
    default:
      return [];
  }
}

function projectPublic(state: DreamsState): DreamsPublicState {
  return {
    phase: state.phase,
    round: state.round,
    rounds: state.rounds,
    playerIds: state.playerIds,
    tellerId: tellerOf(state),
    nextTellerId: isLastRound(state) ? undefined : state.tellerOrder[state.round % state.tellerOrder.length],
    picksEach: state.picksEach,
    clue: state.clue,
    wall: state.wall,
    doneIds: doneIds(state),
    scores: state.scores,
    history: state.history,
    rankings: state.rankings,
    phaseDeadline: state.phaseDeadline,
  };
}

function projectPrivate(state: DreamsState, playerId: string): DreamsPrivateState {
  return {
    playerId,
    hand: state.hands[playerId] ?? [],
    held: state.phase === 'clue' && playerId === tellerOf(state) ? state.held : undefined,
    mine: state.picks[playerId] ?? [],
    vote: state.votes[playerId],
  };
}

export const dreamsGame: GameDefinition<
  DreamsState,
  DreamsOptions,
  DreamsPublicState,
  DreamsPrivateState,
  DreamsAction
> = {
  id: 'dreams',
  minPlayers: 3,
  maxPlayers: 8,
  defaultOptions: { laps: 0, clueSeconds: 75 },

  createInitialState(seats, options, context?: MatchContext) {
    const playerIds = seats.map((s) => s.id);
    const pictures = dreamsPicturesOnFile();
    const blank: DreamsState = {
      options,
      language: context?.language ?? 'zh',
      phase: 'clue',
      playerIds,
      tellerOrder: tellersFrom(seats),
      rounds: playerIds.length * lapsFor(playerIds.length, options.laps),
      picksEach: playerIds.length <= TWO_PICTURES_UP_TO ? 2 : 1,
      handSize: handSizeFor(pictures.length, playerIds.length),
      round: 0,
      deck: freshDeck(pictures, context?.usedContent ?? []),
      discard: [],
      hands: {},
      clue: null,
      picks: {},
      drawn: [],
      wall: [],
      votes: {},
      readyIds: [],
      scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
      history: [],
      rankings: null,
    };
    return { ...startRound(blank, Date.now()), voiceClip: 'dreams_start' };
  },
  applyAction,
  projectPublic,
  projectPrivate,
  computeBotAction,
  botPaceMs,
  onTick(state, now, seats) {
    if (state.phaseDeadline === undefined) return null;
    return now >= state.phaseDeadline ? advance(state, now) : adjustForOffline(state, now, seats);
  },
  forceSkipCurrent: (state) => advance(state, Date.now()),
  shiftDeadlines: (state, deltaMs) => ({
    ...state,
    phaseDeadline: state.phaseDeadline && state.phaseDeadline + deltaMs,
    fullDeadline: state.fullDeadline && state.fullDeadline + deltaMs,
  }),
};
