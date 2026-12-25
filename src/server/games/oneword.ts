import type { Language, PlayerSeat } from '../../shared/types.js';
import {
  cleanText,
  clueProblem,
  finalVerdict,
  guessMatches,
  guessProblem,
  sameWord,
  showTimeline,
  type OnewordAnswer,
  type OnewordClue,
  type OnewordPhase,
  type OnewordPrivateState,
  type OnewordPublicState,
  type OnewordRound,
} from '../../shared/types/oneword.js';
import { ONEWORD_DEFAULT_CATEGORIES } from '../../shared/options/oneword.js';
import { wordsFor } from '../data/oneword.js';
import { toSimplified } from '../lib/hanzi.js';
import { guessFrom, isSlipOf, thinkOfClue } from '../data/onewordBots.js';
import { pickOne, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult, MatchContext } from './engine.js';

/** The first word comes together with learning how the game works. */
const FIRST_ROUND_FACTOR = 1.5;
const TWO_CLUES_FACTOR = 1.5;
const TWO_CLUES_UP_TO = 3;
/** Once only people who dropped out are missing, the table does not wait much longer. */
const OFFLINE_GRACE_MS = 8_000;
/** The whole round is lost without the guesser, so there is more time to come back. */
const OFFLINE_GUESSER_GRACE_MS = 15_000;
const REVIEW_MS = 14_000;
const REVIEW_MS_PER_CLUE = 1_500;
const ANSWER_MS = 2_600;
const JUDGE_MS = 15_000;
const RESULT_MS = 16_000;

interface OnewordOptions {
  /** Keys of ONEWORD_CATEGORIES: where the words come from. */
  categories: string[];
  rounds: number;
  clueSeconds: number;
  guessSeconds: number;
}

export interface OnewordState {
  options: OnewordOptions;
  language: Language;
  phase: OnewordPhase;
  /** The words of this match, one per round. */
  deck: OnewordAnswer[];
  /** Who guesses in turn: people first, so everybody gets to guess before an AI does. */
  order: string[];
  guesserId: string;
  /** In table order, starting next to the guesser. */
  writerIds: string[];
  written: Record<string, Array<string | null>>;
  clues: OnewordClue[];
  voterIds: string[];
  /** Per writer the clues that mean the same to them. */
  marks: Record<string, number[]>;
  checkedIds: string[];
  guess?: string;
  /** `answer`: the guess counts. Decided when it was made, shown a moment later. */
  accepted?: boolean;
  votes: Record<string, boolean>;
  readyIds: string[];
  /** `result`: who guesses next, unless this was the last round. */
  nextGuesserId?: string;
  history: OnewordRound[];
  score: number;
  phaseDeadline?: number;
  /** The deadline this phase had before it was cut short for people who dropped out. */
  fullDeadline?: number;
}

export type OnewordAction =
  | { type: 'write'; slot: number; text: string }
  | { type: 'mark'; clue: number; on: boolean }
  | { type: 'checked' }
  | { type: 'guess'; text: string }
  | { type: 'pass' }
  | { type: 'vote'; close: boolean }
  | { type: 'ready' };

type Step = GameStep<OnewordState>;
type StepResult = GameStepResult<OnewordState>;

const NOT_NOW = { zh: '这一步已经过去了', en: 'That moment has passed' };
const NOT_FOR_GUESSER = { zh: '这一轮你来猜', en: 'You are guessing this round' };
const NOT_FOR_WRITERS = { zh: '这一轮不是你猜', en: 'It is not your turn to guess' };
const NOT_VALID = { zh: '没有收到，请再试一次', en: 'That did not work, please try again' };
const TWICE = { zh: '你的两条提示不能一样', en: 'Your two clues may not be the same' };

// ------------------------------------------------------------------ people

const isAi = (seat: PlayerSeat) => seat.isBot || Boolean(seat.botTakeover);
const isPresentPerson = (seat: PlayerSeat) => !isAi(seat) && seat.connected;
const isPlaying = (seat: PlayerSeat) => isAi(seat) || seat.connected;

const idsWhere = (seats: PlayerSeat[], test: (seat: PlayerSeat) => boolean) => seats.filter(test).map((s) => s.id);

const presentWriters = (state: OnewordState, seats: PlayerSeat[]) => {
  const present = idsWhere(seats, isPresentPerson);
  return state.writerIds.filter((id) => present.includes(id));
};

const isMajority = (votes: number, voterIds: string[]) => votes > voterIds.length / 2;

/** Starts at a random person and goes round the table. */
function guessingOrder(seats: PlayerSeat[]): string[] {
  const people = idsWhere(seats, (s) => !s.isBot);
  const bots = idsWhere(seats, (s) => s.isBot);
  const start = people.indexOf(pickOne(people.length > 0 ? people : ['']));
  return [...people.slice(start), ...people.slice(0, Math.max(0, start)), ...bots];
}

/**
 * Whoever has guessed least is next, people before AI players. Someone who dropped out gets their
 * turn once they are back.
 */
function nextGuesser(state: OnewordState, seats: PlayerSeat[]): string {
  const inOrder = (ids: string[]) => state.order.filter((id) => ids.includes(id));
  const turns = (id: string) => state.history.filter((r) => r.guesserId === id).length;
  const able = [...inOrder(idsWhere(seats, isPresentPerson)), ...inOrder(idsWhere(seats, isAi))];
  const queue = able.length > 0 ? able : state.order;
  return queue.reduce((best, id) => (turns(id) < turns(best) ? id : best));
}

// ------------------------------------------------------------------- words

const isSameClue = (a: string, b: string) => sameWord(toSimplified(a), toSimplified(b));
const isRight = (guess: string, word: OnewordAnswer) => guessMatches(toSimplified(guess), word);

// ------------------------------------------------------------------ rounds

/** New words first, then the ones this room has not seen for the longest time. */
function drawWords(
  count: number,
  language: Language,
  categories: readonly string[],
  usedContent: readonly string[],
): OnewordAnswer[] {
  const lastSeen = new Map(usedContent.map((id, at) => [id, at]));
  const seenAt = ({ en }: OnewordAnswer) => lastSeen.get(en) ?? -1;
  return shuffle(wordsFor(language, categories))
    .sort((a, b) => seenAt(a) - seenAt(b))
    .slice(0, count)
    .map(({ zh, en, also, categoryId }) => ({ zh, en, also, categoryId }));
}

/** A match that began before there were categories played the everyday words. */
const categoriesOf = (state: OnewordState) => state.options.categories ?? ONEWORD_DEFAULT_CATEGORIES;

const wordOf = (state: OnewordState): OnewordAnswer => state.deck[state.history.length];

/** Every change of phase goes through here, so that no deadline outlives its phase. */
const enter = (
  state: OnewordState,
  phase: OnewordPhase,
  phaseDeadline: number | undefined,
  change: Partial<OnewordState> = {},
): OnewordState => ({ ...state, ...change, phase, phaseDeadline, fullDeadline: undefined });

function startRound(state: OnewordState, now: number, seats: PlayerSeat[]): Step {
  const guesserId = nextGuesser(state, seats);
  const table = seats.map((s) => s.id);
  const at = table.indexOf(guesserId);
  const writerIds = [...table.slice(at + 1), ...table.slice(0, at)];
  const slots = seats.length <= TWO_CLUES_UP_TO ? 2 : 1;
  const factor = (state.history.length === 0 ? FIRST_ROUND_FACTOR : 1) * (slots === 2 ? TWO_CLUES_FACTOR : 1);
  return {
    state: enter(state, 'write', now + state.options.clueSeconds * 1_000 * factor, {
      guesserId,
      writerIds,
      written: Object.fromEntries(writerIds.map((id) => [id, Array<null>(slots).fill(null)])),
      clues: [],
      voterIds: [],
      marks: {},
      checkedIds: [],
      guess: undefined,
      accepted: undefined,
      votes: {},
      readyIds: [],
      nextGuesserId: undefined,
    }),
    sfx: 'cardSlide',
    usedContent: [wordOf(state).en],
  };
}

const unfinishedWriters = (state: OnewordState) =>
  state.writerIds.filter((id) => state.written[id].includes(null));

function collectClues(state: OnewordState, now: number, seats: PlayerSeat[]): Step {
  const slots = state.written[state.writerIds[0]].map((_, slot) => slot);
  const written = slots.flatMap((slot) =>
    state.writerIds.flatMap((playerId) => {
      const text = state.written[playerId][slot];
      return text === null ? [] : [{ playerId, text }];
    }),
  );
  const clues = written.map((clue) => ({
    ...clue,
    cancelled: written.some((other) => other !== clue && isSameClue(other.text, clue.text)),
  }));
  const next = { ...state, clues };
  const voterIds = presentWriters(state, seats);
  const nothingToCompare = clues.length < 2 || clues.every((clue) => clue.cancelled);
  if (nothingToCompare || voterIds.length === 0) return showClues(next, now, seats);
  return { state: enter(next, 'review', now + REVIEW_MS + clues.length * REVIEW_MS_PER_CLUE, { voterIds }) };
}

/** Two clues are the same when a majority has marked both of them. */
function cancelMarked(state: OnewordState): OnewordClue[] {
  const markers = (...clues: number[]) =>
    state.voterIds.filter((id) => clues.every((clue) => state.marks[id]?.includes(clue))).length;
  return state.clues.map((clue, i) => ({
    ...clue,
    cancelled:
      clue.cancelled || state.clues.some((_, j) => j !== i && isMajority(markers(i, j), state.voterIds)),
  }));
}

function showClues(state: OnewordState, now: number, seats: PlayerSeat[]): Step {
  if (state.clues.length === 0) return settle(state, now, seats, { outcome: 'no_clues' });
  return {
    state: enter(state, 'show', now + showTimeline(state.clues.length).totalMs),
    voiceClip: 'oneword_clues',
  };
}

function afterShow(state: OnewordState, now: number, seats: PlayerSeat[]): Step {
  if (state.clues.every((clue) => clue.cancelled)) return settle(state, now, seats, { outcome: 'no_clues' });
  return { state: enter(state, 'guess', now + state.options.guessSeconds * 1_000) };
}

function takeGuess(state: OnewordState, text: string, now: number, seats: PlayerSeat[]): Step {
  const guess = cleanText(text);
  const word = wordOf(state);
  const matches = isRight(guess, word);
  const voterIds = presentWriters(state, seats);
  if (!matches && voterIds.length > 0) {
    return { state: enter(state, 'judge', now + JUDGE_MS, { guess, voterIds }), sfx: 'revealDrum' };
  }
  const accepted = matches || isSlipOf(guess, word);
  return { state: enter(state, 'answer', now + ANSWER_MS, { guess, accepted }), sfx: 'revealDrum' };
}

function settleGuess(state: OnewordState, now: number, seats: PlayerSeat[], correct: boolean): Step {
  const closeEnough = correct && !isRight(state.guess!, wordOf(state));
  return settle(state, now, seats, {
    outcome: correct ? 'correct' : 'wrong',
    guess: state.guess,
    ...(closeEnough && { closeEnough }),
  });
}

function settle(
  state: OnewordState,
  now: number,
  seats: PlayerSeat[],
  ending: Pick<OnewordRound, 'outcome' | 'guess' | 'closeEnough' | 'timedOut'>,
): Step {
  const { outcome } = ending;
  const { zh, en } = wordOf(state);
  // A wrong guess costs a point, but the team never falls below zero.
  const points = outcome === 'correct' ? 1 : outcome === 'wrong' && state.score > 0 ? -1 : 0;
  const round: OnewordRound = { ...ending, guesserId: state.guesserId, answer: { zh, en }, clues: state.clues, points };
  const next = enter(state, 'result', now + RESULT_MS, {
    history: [...state.history, round],
    score: state.score + points,
  });
  const isLast = next.history.length === next.deck.length;
  return {
    state: { ...next, nextGuesserId: isLast ? undefined : nextGuesser(next, seats) },
    sfx: outcome === 'correct' ? 'cashRegister' : outcome === 'wrong' ? 'gavelBang' : 'cardFlip',
    voiceClip: outcome === 'correct' || outcome === 'wrong' ? `oneword_${outcome}` : undefined,
  };
}

function afterResult(state: OnewordState, now: number, seats: PlayerSeat[]): Step {
  if (state.history.length < state.deck.length) return startRound(state, now, seats);
  const { partyPoints } = finalVerdict(state.score, state.deck.length);
  return {
    state: enter(state, 'game_over', undefined),
    sfx: 'victoryFanfare',
    scoreDeltas: Object.fromEntries(state.order.map((id) => [id, partyPoints])),
  };
}

/** What happens when the clock runs out, or the host moves things along. */
function advance(state: OnewordState, now: number, seats: PlayerSeat[]): Step {
  switch (state.phase) {
    case 'write':
      return collectClues(state, now, seats);
    case 'review':
      return showClues({ ...state, clues: cancelMarked(state) }, now, seats);
    case 'show':
      return afterShow(state, now, seats);
    case 'guess':
      return settle(state, now, seats, { outcome: 'passed', timedOut: true });
    case 'answer':
      return settleGuess(state, now, seats, state.accepted === true);
    case 'judge': {
      // Whoever has not said anything abstains.
      const votes = Object.values(state.votes);
      return settleGuess(state, now, seats, isMajority(votes.filter(Boolean).length, Object.keys(state.votes)));
    }
    case 'result':
      return afterResult(state, now, seats);
    case 'game_over':
      return { state };
  }
}

// ----------------------------------------------------------------- actions

function write(state: OnewordState, playerId: string, slot: unknown, text: unknown, seats: PlayerSeat[]): StepResult {
  const own = state.written[playerId];
  if (typeof slot !== 'number' || !(slot in own) || typeof text !== 'string') return { state, error: NOT_VALID };
  const problem = clueProblem(toSimplified(text), wordOf(state));
  if (problem) return { state, error: problem };
  const clue = cleanText(text);
  if (own[slot] === clue) return { state };
  if (own.some((other, i) => i !== slot && other !== null && isSameClue(other, clue))) return { state, error: TWICE };

  const isNew = own[slot] === null;
  const next = {
    ...state,
    written: { ...state.written, [playerId]: own.map((old, i) => (i === slot ? clue : old)) },
  };
  if (unfinishedWriters(next).length === 0) return collectClues(next, Date.now(), seats);
  return { state: next, sfx: isNew ? 'cardSlide' : undefined };
}

/** A writer who was away when the vote began may still take part. */
const withVoter = (state: OnewordState, playerId: string): OnewordState =>
  state.voterIds.includes(playerId) ? state : { ...state, voterIds: [...state.voterIds, playerId] };

function mark(state: OnewordState, playerId: string, clue: unknown, on: unknown): StepResult {
  if (typeof clue !== 'number' || !Object.hasOwn(state.clues, clue) || typeof on !== 'boolean') {
    return { state, error: NOT_VALID };
  }
  const rest = (state.marks[playerId] ?? []).filter((i) => i !== clue);
  return {
    state: {
      ...withVoter(state, playerId),
      marks: { ...state.marks, [playerId]: on ? [...rest, clue] : rest },
      checkedIds: state.checkedIds.filter((id) => id !== playerId),
    },
  };
}

function checked(state: OnewordState, playerId: string, seats: PlayerSeat[]): StepResult {
  if (state.checkedIds.includes(playerId)) return { state };
  const next = { ...withVoter(state, playerId), checkedIds: [...state.checkedIds, playerId] };
  return next.voterIds.every((id) => next.checkedIds.includes(id)) ? advance(next, Date.now(), seats) : { state: next };
}

function vote(state: OnewordState, playerId: string, close: unknown, seats: PlayerSeat[]): StepResult {
  if (typeof close !== 'boolean') return { state, error: NOT_VALID };
  const next = { ...withVoter(state, playerId), votes: { ...state.votes, [playerId]: close } };
  const said = (value: boolean) => Object.values(next.votes).filter((v) => v === value).length;
  const decided =
    isMajority(said(true), next.voterIds) ||
    isMajority(said(false), next.voterIds) ||
    said(true) + said(false) === next.voterIds.length;
  return decided ? advance(next, Date.now(), seats) : { state: next };
}

function ready(state: OnewordState, playerId: string, seats: PlayerSeat[]): StepResult {
  if (state.phase !== 'result' || state.readyIds.includes(playerId)) return { state };
  const next = { ...state, readyIds: [...state.readyIds, playerId] };
  const waitingFor = idsWhere(seats, isPresentPerson).filter((id) => !next.readyIds.includes(id));
  return waitingFor.length === 0 ? advance(next, Date.now(), seats) : { state: next };
}

const PHASE_OF: Record<Exclude<OnewordAction['type'], 'ready'>, OnewordPhase> = {
  write: 'write',
  mark: 'review',
  checked: 'review',
  guess: 'guess',
  pass: 'guess',
  vote: 'judge',
};

function applyAction(state: OnewordState, playerId: string, action: OnewordAction, seats: PlayerSeat[]): StepResult {
  if (!state.order.includes(playerId)) return { state, error: NOT_NOW };
  if (action.type === 'ready') return ready(state, playerId, seats);
  if (!Object.hasOwn(PHASE_OF, action.type)) return { state, error: NOT_VALID };
  if (state.phase !== PHASE_OF[action.type]) return { state, error: NOT_NOW };

  const isGuesser = playerId === state.guesserId;
  const isGuesserMove = action.type === 'guess' || action.type === 'pass';
  if (isGuesser !== isGuesserMove) return { state, error: isGuesser ? NOT_FOR_GUESSER : NOT_FOR_WRITERS };

  switch (action.type) {
    case 'write':
      return write(state, playerId, action.slot, action.text, seats);
    case 'mark':
      return mark(state, playerId, action.clue, action.on);
    case 'checked':
      return checked(state, playerId, seats);
    case 'vote':
      return vote(state, playerId, action.close, seats);
    case 'pass':
      return settle(state, Date.now(), seats, { outcome: 'passed' });
    case 'guess': {
      if (typeof action.text !== 'string') return { state, error: NOT_VALID };
      const problem = guessProblem(action.text);
      return problem ? { state, error: problem } : takeGuess(state, action.text, Date.now(), seats);
    }
  }
}

/** Whose move the table is waiting for. */
function missingIds(state: OnewordState, seats: PlayerSeat[]): string[] {
  switch (state.phase) {
    case 'write':
      return unfinishedWriters(state);
    case 'review':
      return state.voterIds.filter((id) => !state.checkedIds.includes(id));
    case 'guess':
      return [state.guesserId];
    case 'judge':
      return state.voterIds.filter((id) => !Object.hasOwn(state.votes, id));
    case 'result':
      return idsWhere(seats, (seat) => !isAi(seat) && !state.readyIds.includes(seat.id));
    default:
      return [];
  }
}

/** Shortens the phase while only people who dropped out are missing; whoever returns gets the time back. */
function adjustForOffline(state: OnewordState, now: number, seats: PlayerSeat[]): Step | null {
  const playing = idsWhere(seats, isPlaying);
  const missing = missingIds(state, seats);
  const onlyOffline = missing.length > 0 && !missing.some((id) => playing.includes(id));
  if (!onlyOffline) {
    return state.fullDeadline === undefined
      ? null
      : { state: { ...state, phaseDeadline: state.fullDeadline, fullDeadline: undefined } };
  }
  const soon = now + (state.phase === 'guess' ? OFFLINE_GUESSER_GRACE_MS : OFFLINE_GRACE_MS);
  if (state.fullDeadline !== undefined || state.phaseDeadline! <= soon) return null;
  return { state: { ...state, phaseDeadline: soon, fullDeadline: state.phaseDeadline } };
}

// ---------------------------------------------------------------------- AI

function computeBotAction(state: OnewordState, botId: string): OnewordAction | null {
  switch (state.phase) {
    case 'write': {
      const own = state.written[botId];
      const slot = own?.indexOf(null) ?? -1;
      if (slot < 0) return null;
      const others = own.filter((text) => text !== null);
      return { type: 'write', slot, text: thinkOfClue(wordOf(state), state.language, state.writerIds.length, others) };
    }
    case 'review':
      return state.voterIds.includes(botId) && !state.checkedIds.includes(botId) ? { type: 'checked' } : null;
    case 'guess': {
      if (botId !== state.guesserId) return null;
      const visible = state.clues.filter((clue) => !clue.cancelled).map((clue) => clue.text);
      const played = state.history.map((round) => round.answer);
      const text = guessFrom(visible, state.language, played, categoriesOf(state));
      return text ? { type: 'guess', text } : { type: 'pass' };
    }
    case 'judge':
      return state.voterIds.includes(botId) && !Object.hasOwn(state.votes, botId)
        ? { type: 'vote', close: isSlipOf(state.guess!, wordOf(state)) }
        : null;
    default:
      return null;
  }
}

function botPaceMs({ phase }: OnewordState): readonly [number, number] {
  if (phase === 'write') return [3_000, 13_000];
  if (phase === 'guess') return [5_000, 9_000];
  return [2_000, 4_000];
}

// ------------------------------------------------------------- projections

const WITH_CARDS: readonly OnewordPhase[] = ['show', 'guess', 'answer', 'judge'];

function projectPublic(state: OnewordState): OnewordPublicState {
  const roundOver = state.phase === 'result' || state.phase === 'game_over';
  const over = state.phase === 'game_over';
  return {
    phase: state.phase,
    round: state.history.length + (roundOver ? 0 : 1),
    rounds: state.deck.length,
    score: state.score,
    guesserId: state.guesserId,
    nextGuesserId: state.nextGuesserId,
    writers: state.writerIds.map((playerId) => ({
      playerId,
      written: state.written[playerId].filter((text) => text !== null).length,
    })),
    cluesPerWriter: state.written[state.writerIds[0]].length,
    table: WITH_CARDS.includes(state.phase)
      ? state.clues.map(({ playerId, text, cancelled }) => (cancelled ? { playerId } : { playerId, text }))
      : [],
    voterIds: state.voterIds,
    votedIds: state.phase === 'judge' ? Object.keys(state.votes) : state.checkedIds,
    guess: state.guess,
    readyIds: state.readyIds,
    history: state.history,
    partyPoints: over ? finalVerdict(state.score, state.deck.length).partyPoints : undefined,
    phaseDeadline: state.phaseDeadline,
  };
}

function projectPrivate(state: OnewordState, playerId: string): OnewordPrivateState {
  const roundOver = state.phase === 'result' || state.phase === 'game_over';
  if (playerId === state.guesserId || roundOver) return { playerId };
  const markedBy = (clue: number) => state.writerIds.filter((id) => state.marks[id]?.includes(clue));
  const { categoryId, ...word } = wordOf(state);
  return {
    playerId,
    // With one category everybody knows where the word is from; in a mix 栈 needs saying.
    word: categoriesOf(state).length > 1 ? { ...word, categoryId } : word,
    mine: state.written[playerId],
    clues: state.phase === 'write' ? undefined : state.clues.map((clue, i) => ({ ...clue, markedBy: markedBy(i) })),
    myVote: state.votes[playerId],
  };
}

export const onewordGame: GameDefinition<
  OnewordState,
  OnewordOptions,
  OnewordPublicState,
  OnewordPrivateState,
  OnewordAction
> = {
  id: 'oneword',
  minPlayers: 3,
  maxPlayers: 10,
  defaultOptions: { categories: ONEWORD_DEFAULT_CATEGORIES, rounds: 10, clueSeconds: 45, guessSeconds: 60 },

  createInitialState(seats, options, context?: MatchContext) {
    const language = context?.language ?? 'zh';
    const blank: OnewordState = {
      options,
      language,
      phase: 'write',
      deck: drawWords(options.rounds, language, options.categories, context?.usedContent ?? []),
      order: guessingOrder(seats),
      guesserId: '',
      writerIds: [],
      written: {},
      clues: [],
      voterIds: [],
      marks: {},
      checkedIds: [],
      votes: {},
      readyIds: [],
      history: [],
      score: 0,
    };
    return { ...startRound(blank, Date.now(), seats), voiceClip: 'oneword_start' };
  },
  applyAction,
  projectPublic,
  projectPrivate,
  computeBotAction,
  botPaceMs,
  onTick(state, now, seats) {
    if (state.phaseDeadline === undefined) return null;
    if (now >= state.phaseDeadline) return advance(state, now, seats);
    return adjustForOffline(state, now, seats);
  },
  forceSkipCurrent: (state, seats) => advance(state, Date.now(), seats),
  shiftDeadlines: (state, deltaMs) => ({
    ...state,
    phaseDeadline: state.phaseDeadline && state.phaseDeadline + deltaMs,
    fullDeadline: state.fullDeadline && state.fullDeadline + deltaMs,
  }),
};
