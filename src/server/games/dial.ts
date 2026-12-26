import type { Language, PlayerSeat } from '../../shared/types.js';
import type { LocalizedText } from '../../shared/types/common.js';
import {
  DIAL_EDGE,
  DIAL_TOP_POINTS,
  dialCleanHint,
  dialHintProblem,
  dialMedian,
  dialPoints,
  dialRevealTimeline,
  dialVerdict,
  type DialEnds,
  type DialNeedle,
  type DialOptions,
  type DialPhase,
  type DialPrivateState,
  type DialPublicState,
  type DialRanking,
  type DialRound,
  type DialScoredNeedle,
} from '../../shared/types/dial.js';
import { chooseScale, comeCloser, guessNeedle, knowsHint, thinkOfDialHint } from '../data/dialBots.js';
import { DIAL_SCALES } from '../data/dialScales.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const FIRST_HINT_MS = 90_000;
const HINT_MS = 75_000;
/** The first time, everybody also has to find out how the dial works. */
const FIRST_GUESS_FACTOR = 1.5;
const RESULT_MS = 13_000;
const SKIPPED_MS = 6_000;
/** Once only people who dropped out are missing, the table does not wait much longer. */
const OFFLINE_GRACE_MS = 8_000;
/** Without the hinter the whole round is lost, so there is more time to come back. */
const OFFLINE_HINTER_GRACE_MS = 15_000;
const SCALES_OFFERED = 2;

interface OfferedScale extends DialEnds {
  id: string;
}

export interface DialState {
  options: DialOptions;
  language: Language;
  phase: DialPhase;
  /** From 1. */
  round: number;
  seatOrder: string[];
  /** Who gives the hint, round by round. */
  hinters: string[];
  /** Two scales for every round. */
  deck: OfferedScale[];
  picked: number | null;
  mark: number;
  hint?: { text?: string };
  needles: Record<string, number>;
  lockedIds: string[];
  readyIds: string[];
  scores: Record<string, number>;
  teamScore: number;
  history: DialRound[];
  rankings?: DialRanking[];
  phaseDeadline?: number;
  /** The deadline this phase had before it was cut short for people who dropped out. */
  fullDeadline?: number;
}

/** Every move names its round, so that a late tap cannot count in the next one. */
export type DialAction = { round: number } & (
  | { type: 'pick'; scale: number }
  | { type: 'hint'; text: string }
  | { type: 'aloud' }
  | { type: 'needle'; value: number }
  | { type: 'lock'; value: number }
  | { type: 'unlock' }
  | { type: 'ready' }
);

type Step = GameStep<DialState>;
type StepResult = GameStepResult<DialState>;

const REFUSED = {
  tooLate: { zh: '这一步已经过去了', en: 'That moment has passed' },
  invalid: { zh: '没有收到，请再试一次', en: 'That did not work, please try again' },
  notHinter: { zh: '这一轮不是你出题', en: 'It is not your turn to give a hint' },
  isHinter: { zh: '这一轮你出题，不用转指针', en: 'You gave the hint, the others guess' },
  pickFirst: { zh: '先选一个刻度', en: 'Pick a scale first' },
} satisfies Record<string, LocalizedText>;

const isAi = (seat: PlayerSeat) => seat.isBot || Boolean(seat.botTakeover);

// ------------------------------------------------------------------- setup

/** Eight to twelve rounds at most tables, and everybody gives a hint equally often. */
function turnsEachFor(players: number, option: number): number {
  if (option > 0) return option;
  if (players <= 3) return 3;
  return players <= 6 ? 2 : 1;
}

/** New scales first, then the ones this room has not seen for the longest time. */
function drawScales(count: number, usedContent: readonly string[]): OfferedScale[] {
  const lastSeen = new Map(usedContent.map((id, at) => [id, at]));
  const seenAt = (id: string) => lastSeen.get(id) ?? -1;
  return shuffle(DIAL_SCALES)
    .sort((a, b) => seenAt(a.id) - seenAt(b.id))
    .slice(0, count)
    .map(({ id, left, right }) => ({ id, left, right }));
}

/** Round the table, starting with a random person. */
function hintingOrder(seats: PlayerSeat[]): string[] {
  const people = seats.filter((s) => !s.isBot);
  const start = seats.indexOf(pickOne(people.length > 0 ? people : seats));
  return [...seats.slice(start), ...seats.slice(0, start)].map((s) => s.id);
}

// ------------------------------------------------------------------- rounds

const hinterOf = (state: DialState) => state.hinters[state.round - 1];
const offeredIn = ({ deck, round }: DialState) => deck.slice((round - 1) * SCALES_OFFERED, round * SCALES_OFFERED);

/** Everybody else, in table order, starting next to the hinter. */
function guessersOf(state: DialState): string[] {
  const at = state.seatOrder.indexOf(hinterOf(state));
  return [...state.seatOrder.slice(at + 1), ...state.seatOrder.slice(0, at)];
}

const needlesOf = (state: DialState): DialNeedle[] =>
  guessersOf(state).flatMap((playerId) =>
    Object.hasOwn(state.needles, playerId) ? [{ playerId, value: state.needles[playerId] }] : [],
  );

/** Every change of phase goes through here, so that no deadline outlives its phase. */
const enter = (
  state: DialState,
  phase: DialPhase,
  phaseDeadline: number | undefined,
  change: Partial<DialState> = {},
): DialState => ({ ...state, ...change, phase, phaseDeadline, fullDeadline: undefined });

function startRound(state: DialState, now: number): Step {
  const round = state.round + 1;
  return {
    state: enter(state, 'hint', now + (round === 1 ? FIRST_HINT_MS : HINT_MS), {
      round,
      picked: null,
      mark: DIAL_EDGE + randomInt(100 - 2 * DIAL_EDGE + 1),
      hint: undefined,
      needles: {},
      lockedIds: [],
      readyIds: [],
    }),
    sfx: 'cardSlide',
  };
}

function giveHint(state: DialState, hint: { text?: string }, now: number): Step {
  const guessMs = state.options.guessSeconds * 1_000 * (state.round === 1 ? FIRST_GUESS_FACTOR : 1);
  return {
    state: enter(state, 'guess', now + guessMs, { hint }),
    sfx: 'cardFlip',
    usedContent: [offeredIn(state)[state.picked!].id],
  };
}

function scoreNeedles(needles: DialNeedle[], mark: number): DialScoredNeedle[] {
  const distance = ({ value }: DialNeedle) => Math.abs(value - mark);
  const nearest = Math.min(...needles.map(distance));
  return needles.map((needle) => {
    const points = dialPoints(needle.value, mark);
    return { ...needle, points, closest: points > 0 && distance(needle) === nearest };
  });
}

/** What the hinter gets. An AI player that did not get the joke costs nothing, unless nobody else guesses. */
function averagePoints(needles: DialScoredNeedle[], seats: PlayerSeat[]): number {
  const byPeople = needles.filter(({ playerId }) => seats.some((seat) => seat.id === playerId && !isAi(seat)));
  const counted = byPeople.length > 0 ? byPeople : needles;
  if (counted.length === 0) return 0;
  return Math.ceil(counted.reduce((sum, needle) => sum + needle.points, 0) / counted.length);
}

function playedRound(state: DialState, seats: PlayerSeat[]): DialRound {
  const needles = scoreNeedles(needlesOf(state), state.mark);
  const middle = dialMedian(needles.map((needle) => needle.value));
  return {
    hinterId: hinterOf(state),
    scale: { left: offeredIn(state)[state.picked!].left, right: offeredIn(state)[state.picked!].right },
    mark: state.mark,
    hint: state.hint?.text,
    needles,
    hinterPoints: state.options.mode === 'solo' ? averagePoints(needles, seats) : 0,
    ...(state.options.mode === 'together' &&
      middle !== undefined && { tableNeedle: { value: middle, points: dialPoints(middle, state.mark) } }),
  };
}

function openCover(state: DialState, now: number, seats: PlayerSeat[]): Step {
  const round = playedRound(state, seats);
  return {
    state: enter(state, 'reveal', now + dialRevealTimeline(round.needles.length).totalMs, {
      history: [...state.history, round],
    }),
    voiceClip: 'dial_reveal',
  };
}

/** The hinter's time ran out. Nobody gains or loses anything. */
function skipRound(state: DialState, now: number): Step {
  const { left, right } = offeredIn(state)[state.picked ?? 0];
  const round: DialRound = {
    hinterId: hinterOf(state),
    scale: { left, right },
    mark: state.mark,
    skipped: true,
    needles: [],
    hinterPoints: 0,
  };
  return { state: enter(state, 'result', now + SKIPPED_MS, { history: [...state.history, round] }), sfx: 'cardFlip' };
}

function withPoints(scores: Record<string, number>, round: DialRound): Record<string, number> {
  const next = { ...scores, [round.hinterId]: scores[round.hinterId] + round.hinterPoints };
  for (const { playerId, points, closest } of round.needles) next[playerId] += points + (closest ? 1 : 0);
  return next;
}

function showResult(state: DialState, now: number): Step {
  const round = state.history.at(-1)!;
  const counting = round.tableNeedle ? [round.tableNeedle] : round.needles;
  const best = Math.max(0, ...counting.map((needle) => needle.points));
  const isSolo = state.options.mode === 'solo';
  return {
    state: enter(state, 'result', now + RESULT_MS, {
      scores: isSolo ? withPoints(state.scores, round) : state.scores,
      teamScore: state.teamScore + (round.tableNeedle?.points ?? 0),
    }),
    sfx: best === DIAL_TOP_POINTS ? 'cashRegister' : best > 0 ? 'chipClink' : 'gavelBang',
    voiceClip: best === DIAL_TOP_POINTS ? 'dial_bullseye' : best === 0 ? 'dial_nobody' : undefined,
  };
}

// --------------------------------------------------------------------- end

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function partyPoints(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : [2, 1];
  return podium[place - 1] ?? 0;
}

function rank(state: DialState): DialRanking[] {
  const { scores, seatOrder } = state;
  return seatOrder
    .map((playerId) => {
      const score = scores[playerId];
      const place = 1 + seatOrder.filter((other) => scores[other] > score).length;
      return { playerId, place, score, points: score > 0 ? partyPoints(place, seatOrder.length) : 0 };
    })
    .sort((a, b) => a.place - b.place);
}

const verdictOf = (state: DialState) =>
  dialVerdict(state.teamScore, state.history.filter((round) => !round.skipped).length);

function finishMatch(state: DialState): Step {
  const isSolo = state.options.mode === 'solo';
  const rankings = isSolo ? rank(state) : undefined;
  const earned = rankings ?? state.seatOrder.map((playerId) => ({ playerId, points: verdictOf(state).partyPoints }));
  return {
    state: enter(state, 'game_over', undefined, { rankings }),
    sfx: 'victoryFanfare',
    voiceClip: 'dial_end',
    scoreDeltas: Object.fromEntries(earned.filter((e) => e.points > 0).map((e) => [e.playerId, e.points])),
  };
}

/** What happens when the clock runs out, or the host moves things along. */
function advance(state: DialState, now: number, seats: PlayerSeat[]): Step {
  switch (state.phase) {
    case 'hint':
      return skipRound(state, now);
    case 'guess':
      return openCover(state, now, seats);
    case 'reveal':
      return showResult(state, now);
    case 'result':
      return state.round < state.hinters.length ? startRound(state, now) : finishMatch(state);
    case 'game_over':
      return { state };
  }
}

// ----------------------------------------------------------------- actions

function hinterMove(
  state: DialState,
  playerId: string,
  action: Extract<DialAction, { type: 'pick' | 'hint' | 'aloud' }>,
): StepResult {
  if (playerId !== hinterOf(state)) return { state, error: REFUSED.notHinter };
  if (state.phase !== 'hint') return state.hint ? { state } : { state, error: REFUSED.tooLate };
  if (action.type === 'pick') {
    if (!Number.isInteger(action.scale) || !offeredIn(state)[action.scale]) return { state, error: REFUSED.invalid };
    return { state: { ...state, picked: action.scale }, sfx: action.scale === state.picked ? undefined : 'cardSlide' };
  }
  if (state.picked === null) return { state, error: REFUSED.pickFirst };
  if (action.type === 'aloud') return giveHint(state, {}, Date.now());
  if (typeof action.text !== 'string') return { state, error: REFUSED.invalid };
  const problem = dialHintProblem(action.text, offeredIn(state)[state.picked]);
  return problem ? { state, error: problem } : giveHint(state, { text: dialCleanHint(action.text) }, Date.now());
}

const isOnDial = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;

function needleMove(
  state: DialState,
  playerId: string,
  action: Extract<DialAction, { type: 'needle' | 'lock' | 'unlock' }>,
  seats: PlayerSeat[],
): StepResult {
  if (state.phase !== 'guess') return { state };
  if (playerId === hinterOf(state)) return { state, error: REFUSED.isHinter };
  const isLocked = state.lockedIds.includes(playerId);
  if (action.type === 'unlock') {
    return { state: isLocked ? { ...state, lockedIds: state.lockedIds.filter((id) => id !== playerId) } : state };
  }
  if (!isOnDial(action.value)) return { state, error: REFUSED.invalid };
  if (isLocked) return { state };
  const next = { ...state, needles: { ...state.needles, [playerId]: action.value } };
  if (action.type === 'needle') return { state: next };
  next.lockedIds = [...state.lockedIds, playerId];
  if (next.lockedIds.length < guessersOf(state).length) return { state: next, sfx: 'tick' };
  return openCover(next, Date.now(), seats);
}

/** Somebody who is here has not sent the result away yet. */
const isStillRead = ({ readyIds }: DialState, seats: PlayerSeat[]) =>
  seats.some((seat) => !isAi(seat) && seat.connected && !readyIds.includes(seat.id));

function ready(state: DialState, playerId: string, seats: PlayerSeat[]): StepResult {
  if (state.phase !== 'result' || state.readyIds.includes(playerId)) return { state };
  const next = { ...state, readyIds: [...state.readyIds, playerId] };
  return isStillRead(next, seats) ? { state: next } : advance(next, Date.now(), seats);
}

function applyAction(state: DialState, playerId: string, action: DialAction, seats: PlayerSeat[]): StepResult {
  if (!state.seatOrder.includes(playerId) || !Number.isInteger(action.round) || action.round > state.round) {
    return { state, error: REFUSED.invalid };
  }
  switch (action.type) {
    case 'pick':
    case 'hint':
    case 'aloud':
      if (action.round < state.round) return { state, error: REFUSED.tooLate };
      return hinterMove(state, playerId, action);
    case 'needle':
    case 'lock':
    case 'unlock':
      return action.round < state.round ? { state } : needleMove(state, playerId, action, seats);
    case 'ready':
      return action.round < state.round ? { state } : ready(state, playerId, seats);
    default:
      return { state, error: REFUSED.invalid };
  }
}

// ---------------------------------------------------------- people who left

/** Whose move the table is waiting for. */
function missingIds(state: DialState): string[] {
  if (state.phase === 'hint') return [hinterOf(state)];
  if (state.phase === 'guess') return guessersOf(state).filter((id) => !state.lockedIds.includes(id));
  return [];
}

/** Shortens the phase while only people who dropped out are missing; whoever returns gets the time back. */
function adjustForOffline(state: DialState, now: number, seats: PlayerSeat[]): Step | null {
  const missing = missingIds(state);
  const onlyOffline =
    missing.length > 0 && missing.every((id) => seats.some((seat) => seat.id === id && !isAi(seat) && !seat.connected));
  if (!onlyOffline) {
    return state.fullDeadline === undefined
      ? null
      : { state: { ...state, phaseDeadline: state.fullDeadline, fullDeadline: undefined } };
  }
  const soon = now + (state.phase === 'hint' ? OFFLINE_HINTER_GRACE_MS : OFFLINE_GRACE_MS);
  if (state.fullDeadline !== undefined || state.phaseDeadline! <= soon) return null;
  return { state: { ...state, phaseDeadline: soon, fullDeadline: state.phaseDeadline } };
}

// ---------------------------------------------------------------------- AI

function computeBotAction(state: DialState, botId: string, seats: PlayerSeat[]): DialAction | null {
  const { round, phase, picked } = state;
  if (phase === 'hint' && botId === hinterOf(state)) {
    const offered = offeredIn(state).map((scale) => scale.id);
    if (picked === null) return { type: 'pick', round, scale: chooseScale(offered, state.mark) };
    const text = thinkOfDialHint(offered[picked], state.mark, state.language);
    return text === null ? { type: 'aloud', round } : { type: 'hint', round, text };
  }
  if (phase !== 'guess' || botId === hinterOf(state) || state.lockedIds.includes(botId)) return null;
  const own = state.needles[botId];
  const isShared = state.options.mode === 'together';
  const scaleId = offeredIn(state)[picked!].id;
  if (own === undefined) return { type: isShared ? 'needle' : 'lock', round, value: guessNeedle(scaleId, state.hint?.text) };
  if (!isShared) return { type: 'lock', round, value: own };
  // The table talks it over; an AI player waits for what the people settle on.
  const isTalking = seats.some((seat) => !isAi(seat) && seat.connected && missingIds(state).includes(seat.id));
  if (isTalking) return null;
  const others = needlesOf(state).filter((needle) => needle.playerId !== botId).map((needle) => needle.value);
  return { type: 'lock', round, value: comeCloser(own, others, knowsHint(scaleId, state.hint?.text)) };
}

function botPaceMs({ phase, picked, options }: DialState): readonly [number, number] {
  if (phase === 'hint') return picked === null ? [2_500, 5_000] : [4_000, 8_000];
  if (phase === 'guess') return options.mode === 'together' ? [5_000, 11_000] : [6_000, 17_000];
  return [2_000, 4_000];
}

// ------------------------------------------------------------- projections

function projectPublic(state: DialState): DialPublicState {
  const { phase, round } = state;
  const isGuessing = phase === 'guess';
  const isShared = state.options.mode === 'together';
  return {
    phase,
    mode: state.options.mode,
    round,
    rounds: state.hinters.length,
    seatOrder: state.seatOrder,
    hinterId: hinterOf(state),
    nextHinterId: phase === 'result' ? state.hinters[round] : undefined,
    offered: offeredIn(state).map(({ left, right }) => ({ left, right })),
    picked: state.picked,
    hint: state.hint,
    lockedIds: state.lockedIds,
    liveNeedles: isGuessing && isShared ? needlesOf(state) : [],
    readyIds: state.readyIds,
    scores: state.scores,
    teamScore: state.teamScore,
    history: state.history,
    rankings: state.rankings,
    verdict: phase === 'game_over' && isShared ? verdictOf(state) : undefined,
    phaseDeadline: state.phaseDeadline,
  };
}

function projectPrivate(state: DialState, playerId: string): DialPrivateState {
  const isGuessing = state.phase === 'guess';
  if (playerId !== hinterOf(state)) return { playerId, needle: isGuessing ? state.needles[playerId] : undefined };
  return {
    playerId,
    mark: isGuessing || state.phase === 'hint' ? state.mark : undefined,
    watched: isGuessing ? needlesOf(state) : undefined,
  };
}

export const dialGame: GameDefinition<DialState, DialOptions, DialPublicState, DialPrivateState, DialAction> = {
  id: 'dial',
  minPlayers: 3,
  maxPlayers: 10,
  defaultOptions: { mode: 'solo', turnsEach: 0, guessSeconds: 45 },

  createInitialState(seats, rawOptions, context) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const order = hintingOrder(seats);
    const hinters = Array.from({ length: turnsEachFor(seats.length, options.turnsEach) }, () => order).flat();
    const blank: DialState = {
      options,
      language: context?.language ?? 'zh',
      phase: 'hint',
      round: 0,
      seatOrder: seats.map((s) => s.id),
      hinters,
      deck: drawScales(hinters.length * SCALES_OFFERED, context?.usedContent ?? []),
      picked: null,
      mark: 50,
      needles: {},
      lockedIds: [],
      readyIds: [],
      scores: Object.fromEntries(seats.map((s) => [s.id, 0])),
      teamScore: 0,
      history: [],
    };
    return { ...startRound(blank, Date.now()), voiceClip: 'dial_start' };
  },
  applyAction,
  projectPublic,
  projectPrivate,
  computeBotAction,
  botPaceMs,
  onTick(state, now, seats) {
    if (state.phaseDeadline === undefined) return null;
    const isSentAway = state.phase === 'result' && state.readyIds.length > 0 && !isStillRead(state, seats);
    return isSentAway || now >= state.phaseDeadline ? advance(state, now, seats) : adjustForOffline(state, now, seats);
  },
  forceSkipCurrent: (state, seats) => advance(state, Date.now(), seats),
  shiftDeadlines: (state, deltaMs) => ({
    ...state,
    phaseDeadline: state.phaseDeadline && state.phaseDeadline + deltaMs,
    fullDeadline: state.fullDeadline && state.fullDeadline + deltaMs,
  }),
};
