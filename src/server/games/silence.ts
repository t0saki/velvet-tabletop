import {
  SILENCE_BREATH_MS,
  SILENCE_HIGHEST_CARD,
  SILENCE_STALL_MS,
  rewardFor,
  silenceTimeline,
  topOf,
  type SilenceCard,
  type SilenceCloseCall,
  type SilenceDifficulty,
  type SilenceHastiest,
  type SilenceLongWait,
  type SilenceOptions,
  type SilencePair,
  type SilencePhase,
  type SilencePrivateState,
  type SilencePublicState,
  type SilenceResult,
  type SilenceSlip,
  type SilenceVote,
} from '../../shared/types/silence.js';
import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import {
  NOTICE_MS,
  RESTING_PACE_MS,
  feelsRight,
  isSurelyNext,
  wantsStar,
  type SilenceKnowledge,
  type SilenceWait,
} from '../data/silenceBots.js';
import { randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const FOCUS_MS = 30_000;
/** Who has let this many levels in a row start without touching the phone is played for. */
const AWAY_AFTER = 2;
const VOTE_MS = 10_000;
const LEVEL_DONE_MS = 4_000;
/**
 * Two cards within a blink: when the lower one follows this quickly, both go down in order.
 * A little more than one beat of the room's clock, which is how finely AI players can act.
 */
const BLINK_MS = 300;
/** People hardly play slower or faster than this, whatever a single card may suggest. */
const PACE_RANGE_MS = [250, 1_200] as const;

const LEVELS_BY_PLAYERS: Record<number, number> = { 2: 12, 3: 10, 4: 8, 5: 8, 6: 7, 7: 6, 8: 6 };
const MOST_CANDLES = 5;
const START: Record<SilenceDifficulty, { extraCandles: number; stars: number }> = {
  easy: { extraCandles: 2, stars: 2 },
  normal: { extraCandles: 0, stars: 1 },
  hard: { extraCandles: -1, stars: 0 },
};

export interface SilenceState {
  phase: SilencePhase;
  seatOrder: string[];
  level: number;
  levels: number;
  candles: number;
  stars: number;
  /** Lowest card first. */
  hands: Record<string, number[]>;
  holdingIds: string[];
  /** How many levels started without this player, since their last sign of life. */
  missed: Record<string, number>;
  stretch: number;
  /** Lowest first. */
  pile: SilenceCard[];
  /** Laid aside in this level after a slip or a shooting star. */
  aside: SilenceCard[];
  wait: SilenceWait;
  waitBefore: SilenceWait | null;
  /** A card lies on top of lower ones, and its neighbours still have a blink to set it right. */
  tooHighSince: number | null;
  pair: SilencePair | null;
  slip: SilenceSlip | null;
  vote: SilenceVote | null;
  mayAskForStar: boolean;
  /** The last level in which somebody turned the star down. */
  refusedInLevel: number;
  starCards: SilenceCard[];
  /** How fast the people at this table play, in ms per number. */
  pace: number;
  /** Makes the AI players feel time differently in every match. */
  mood: number;
  closeCall: SilenceCloseCall | null;
  longestWait: SilenceLongWait | null;
  /** How often each player's card came too early. */
  slipsBy: Record<string, number>;
  result: SilenceResult | null;
  phaseDeadline?: number;
}

export type SilenceAction =
  | { type: 'hold'; level: number; on: boolean }
  | { type: 'play'; stretch: number; card: number }
  | { type: 'ask_star'; stretch: number }
  | { type: 'answer_star'; stretch: number; agree: boolean };

type Step = GameStep<SilenceState>;
type StepResult = GameStepResult<SilenceState>;

const REFUSED = {
  invalid: { zh: '没有收到，请再试一次', en: 'That did not work, please try again' },
  notLowest: { zh: '只能出你最小的一张', en: 'You can only play your lowest card' },
  noStar: { zh: '流星已经用完了', en: 'There is no shooting star left' },
  noCards: { zh: '手里还有牌的人才能决定', en: 'Only players who still hold cards decide this' },
  notNow: { zh: '再出一张牌才能提议', en: 'Another card has to be played first' },
} satisfies Record<string, LocalizedText>;

// ------------------------------------------------------------------ helpers

const byCard = (a: SilenceCard, b: SilenceCard) => a.card - b.card;
const holdersOf = (state: SilenceState) => state.seatOrder.filter((id) => state.hands[id].length > 0);
const isPlayedByPerson = (id: string, seats: PlayerSeat[]) =>
  seats.some((s) => s.id === id && !s.isBot && !s.botTakeover && s.connected);

const isAway = ({ missed }: SilenceState, id: string) => (missed[id] ?? 0) >= AWAY_AFTER;

/** Any touch shows that somebody is there. */
function signOfLife(state: SilenceState, id: string): SilenceState {
  if (!state.missed[id]) return state;
  const { [id]: _, ...missed } = state.missed;
  return { ...state, missed };
}

const heldCards = (state: SilenceState): SilenceCard[] =>
  state.seatOrder.flatMap((playerId) => state.hands[playerId].map((card) => ({ card, playerId }))).sort(byCard);

const heldBelow = (state: SilenceState, card: number) => heldCards(state).filter((held) => held.card < card);

function without(hands: SilenceState['hands'], cards: SilenceCard[]): SilenceState['hands'] {
  const out = new Set(cards.map(({ card }) => card));
  return Object.fromEntries(Object.entries(hands).map(([id, hand]) => [id, hand.filter((card) => !out.has(card))]));
}

function layAside(state: SilenceState, cards: SilenceCard[]): SilenceState {
  return { ...state, hands: without(state.hands, cards), aside: [...state.aside, ...cards] };
}

// ------------------------------------------------------------------ the course of a level

function startLevel(state: SilenceState, level: number, now: number): Step {
  const deck = shuffle(Array.from({ length: SILENCE_HIGHEST_CARD }, (_, i) => i + 1));
  return {
    state: {
      ...state,
      phase: 'focus',
      level,
      hands: Object.fromEntries(
        state.seatOrder.map((id, i) => [id, deck.slice(i * level, (i + 1) * level).sort((a, b) => a - b)]),
      ),
      holdingIds: [],
      pile: [],
      aside: [],
      pair: null,
      slip: null,
      vote: null,
      mayAskForStar: true,
      starCards: [],
      phaseDeadline: now + FOCUS_MS,
    },
    sfx: 'cardSlide',
    ...(level === state.levels && level > 1 && { voiceClip: 'silence_last_level' }),
  };
}

/** Not everybody holds, but the others have waited long enough. */
function startWithout(state: SilenceState, now: number): Step {
  const late = state.seatOrder.filter((id) => !state.holdingIds.includes(id));
  const missed = { ...state.missed, ...Object.fromEntries(late.map((id) => [id, (state.missed[id] ?? 0) + 1])) };
  return breathe({ ...state, missed }, now);
}

const breathe = (state: SilenceState, now: number): Step => ({
  state: { ...state, phase: 'breath', phaseDeadline: now + SILENCE_BREATH_MS },
});

function startPlay(state: SilenceState, now: number): Step {
  return {
    state: {
      ...state,
      phase: 'play',
      stretch: state.stretch + 1,
      wait: { top: topOf(state.pile), since: now, beat: state.wait.beat + 1 },
      waitBefore: null,
      tooHighSince: null,
      pair: null,
      slip: null,
      vote: null,
      starCards: [],
      phaseDeadline: now + SILENCE_STALL_MS,
    },
    sfx: 'tick',
  };
}

/** After an interruption: play on, unless nobody holds a card any more. */
const goOn = (state: SilenceState, now: number): Step =>
  holdersOf(state).length > 0 ? startPlay(state, now) : finishLevel(state, now);

const finishLevel = (state: SilenceState, now: number): Step => ({
  state: { ...state, phase: 'level_done', slip: null, starCards: [], phaseDeadline: now + LEVEL_DONE_MS },
  sfx: 'chipClink',
});

function afterLevel(state: SilenceState, now: number): Step {
  if (state.level >= state.levels) return finishMatch(state, true);
  const reward = rewardFor(state.level, state.levels);
  const richer = {
    ...state,
    stars: state.stars + (reward === 'star' ? 1 : 0),
    candles: state.candles + (reward === 'candle' ? 1 : 0),
  };
  return startLevel(richer, state.level + 1, now);
}

/** Something to tease about, so not when it was a single card or half the table. */
function hastiestOf({ slipsBy }: SilenceState): SilenceHastiest | null {
  const times = Math.max(0, ...Object.values(slipsBy));
  const playerIds = Object.keys(slipsBy).filter((id) => slipsBy[id] === times);
  return times >= 2 && playerIds.length <= 2 ? { playerIds, times } : null;
}

function finishMatch(state: SilenceState, won: boolean): Step {
  const levelsDone = won ? state.levels : state.level - 1;
  const points = won ? 3 : levelsDone * 2 >= state.levels ? 2 : 1;
  return {
    state: {
      ...state,
      phase: 'game_over',
      result: { won, levelsDone, points, handsLeft: state.hands, hastiest: hastiestOf(state) },
      phaseDeadline: undefined,
    },
    ...(won && { sfx: 'victoryFanfare' }),
    voiceClip: won ? 'silence_won' : 'silence_lost',
    scoreDeltas: Object.fromEntries(state.seatOrder.map((id) => [id, points])),
  };
}

// ------------------------------------------------------------------ cards going down

/** How fast this person counts, as far as one card can tell. Long waits tell more than short ones. */
function learnPace(state: SilenceState, card: number, now: number): number {
  const numbers = card - state.wait.top;
  const seen = (now - state.wait.since - NOTICE_MS) / numbers;
  const next = state.pace + (seen - state.pace) * Math.min(0.5, numbers / 30);
  return Math.max(PACE_RANGE_MS[0], Math.min(PACE_RANGE_MS[1], next));
}

/** The card somebody else played just before, unless there was an interruption in between. */
function playedBefore({ pile, waitBefore }: SilenceState, next: SilenceCard): SilenceCard | undefined {
  const last = waitBefore ? pile.at(-1) : undefined;
  return last?.playerId === next.playerId ? undefined : last;
}

/** Nobody can hold anything between two neighbouring numbers, so such a pair is right for certain. */
function pairByNumbers(state: SilenceState, high: SilenceCard): SilencePair | null {
  const low = playedBefore(state, high);
  return low && high.card - low.card === 1 ? { by: 'numbers', low, high } : null;
}

/** What the end screen tells about: the narrowest gap between two people and the longest silence. */
function remember(state: SilenceState, played: SilenceCard, now: number, seats: PlayerSeat[]) {
  const { level, wait, closeCall, longestWait } = state;
  const ms = now - wait.since;
  const low = playedBefore(state, played);
  const isTold = low && [low, played].some(({ playerId }) => isPlayedByPerson(playerId, seats));
  const gap = (call: SilenceCloseCall) => call.high.card - call.low.card;
  const pair = isTold ? { level, low, high: played, ms } : null;
  const isCloser =
    pair && (!closeCall || gap(pair) < gap(closeCall) || (gap(pair) === gap(closeCall) && ms < closeCall.ms));
  return {
    closeCall: isCloser ? pair : closeCall,
    longestWait: ms > (longestWait?.ms ?? 0) ? { level, broken: played, ms } : longestWait,
  };
}

function land(state: SilenceState, played: SilenceCard, now: number, seats: PlayerSeat[]): Step {
  const isOnTop = played.card > topOf(state.pile);
  // Whoever knows that it is their turn does not wait, and that says nothing about their pace.
  const isCounting =
    isPlayedByPerson(played.playerId, seats) && !isSurelyNext(knowledgeOf(state, played.playerId));
  const after: SilenceState = {
    ...state,
    hands: without(state.hands, [played]),
    pile: [...state.pile, played].sort(byCard),
    mayAskForStar: true,
    phaseDeadline: now + SILENCE_STALL_MS,
    ...(isOnTop
      ? {
          wait: { top: played.card, since: now, beat: state.wait.beat + 1 },
          waitBefore: state.wait,
          pair: pairByNumbers(state, played),
          pace: isCounting ? learnPace(state, played.card, now) : state.pace,
        }
      : { wait: { ...state.wait, since: now }, pair: { by: 'taps', low: played, high: state.pile.at(-1)! } }),
  };
  const sfx = 'cardFlip';
  // Nobody can see yet that this card is too high; the next beat of the clock will tell.
  if (heldBelow(after, topOf(after.pile)).length > 0) return { state: { ...after, tooHighSince: now }, sfx };
  const settled = { ...after, tooHighSince: null, ...(isOnTop && remember(state, played, now, seats)) };
  return holdersOf(settled).length > 0 ? { state: settled, sfx } : finishLevel(settled, now);
}

function slip(state: SilenceState, details: SilenceSlip, now: number, seats: PlayerSeat[]): Step {
  const { cause, lower } = details;
  // An AI player that ran ahead of a person has been counting too fast.
  const overtaken = isPlayedByPerson(cause.playerId, seats)
    ? undefined
    : lower.find(({ playerId }) => isPlayedByPerson(playerId, seats));
  const passed = state.waitBefore;
  const slower =
    overtaken && passed && overtaken.card > passed.top
      ? (1.15 * (state.wait.since - passed.since - NOTICE_MS)) / (overtaken.card - passed.top)
      : 0;
  return {
    state: {
      ...layAside(state, lower),
      phase: 'slip',
      candles: state.candles - 1,
      slip: details,
      tooHighSince: null,
      pace: Math.min(PACE_RANGE_MS[1], Math.max(state.pace, slower)),
      phaseDeadline: now + silenceTimeline(lower.length).totalMs,
    },
    sfx: 'gavelBang',
  };
}

function tooEarly(state: SilenceState, now: number, seats: PlayerSeat[]): Step {
  const cause = state.pile.at(-1)!;
  const slipsBy = { ...state.slipsBy, [cause.playerId]: (state.slipsBy[cause.playerId] ?? 0) + 1 };
  return slip({ ...state, slipsBy }, { cause, stalled: false, lower: heldBelow(state, cause.card) }, now, seats);
}

function lowestGoesDown(state: SilenceState): { cause: SilenceCard; state: SilenceState } {
  const cause = heldCards(state)[0];
  const hands = without(state.hands, [cause]);
  return { cause, state: { ...state, hands, pile: [...state.pile, cause], mayAskForStar: true } };
}

function tooQuiet(state: SilenceState, now: number, seats: PlayerSeat[]): Step {
  const { cause, state: after } = lowestGoesDown(state);
  return slip(after, { cause, stalled: true, lower: [] }, now, seats);
}

const afterSlip = (state: SilenceState, now: number): Step =>
  state.candles > 0 ? goOn(state, now) : finishMatch(state, false);

// ------------------------------------------------------------------ the shooting star

function useStar(state: SilenceState, now: number): Step {
  const starCards = holdersOf(state)
    .map((playerId) => ({ playerId, card: state.hands[playerId][0] }))
    .sort(byCard);
  return {
    state: {
      ...layAside(state, starCards),
      phase: 'star',
      stars: state.stars - 1,
      starCards,
      phaseDeadline: now + silenceTimeline(starCards.length).totalMs,
    },
    sfx: 'revealDrum',
  };
}

function noStar(state: SilenceState, refusedId: string | null, now: number): Step {
  if (!state.vote) return { state };
  return breathe(
    { ...state, vote: { ...state.vote, refusedId }, mayAskForStar: false, refusedInLevel: state.level },
    now,
  );
}

function agreed(state: SilenceState, playerId: string, now: number): Step {
  if (!state.vote) return { state };
  const agreedIds = [...state.vote.agreedIds, playerId];
  const next = { ...state, vote: { ...state.vote, agreedIds } };
  return holdersOf(state).every((id) => agreedIds.includes(id)) ? useStar(next, now) : { state: next };
}

// ------------------------------------------------------------------ what a phone sends

function hold(state: SilenceState, actorId: string, action: SilenceAction & { type: 'hold' }, now: number): StepResult {
  if (typeof action.on !== 'boolean' || !Number.isInteger(action.level)) return { state, error: REFUSED.invalid };
  if (state.phase !== 'focus' || action.level !== state.level) return { state };
  if (state.holdingIds.includes(actorId) === action.on) return { state };
  const holdingIds = action.on ? [...state.holdingIds, actorId] : state.holdingIds.filter((id) => id !== actorId);
  const next = { ...state, holdingIds };
  return holdingIds.length < state.seatOrder.length ? { state: next } : { ...breathe(next, now), sfx: 'chipClink' };
}

function play(
  state: SilenceState,
  actorId: string,
  { card }: SilenceAction & { type: 'play' },
  now: number,
  seats: PlayerSeat[],
): StepResult {
  if (!Number.isInteger(card)) return { state, error: REFUSED.invalid };
  const hand = state.hands[actorId];
  if (card !== hand[0]) {
    // A card that is no longer in the hand is the second tap on one that has already gone down.
    return hand.includes(card) ? { state, error: REFUSED.notLowest } : { state };
  }
  if (state.tooHighSince !== null) {
    if (now - state.tooHighSince >= BLINK_MS) return tooEarly(state, now, seats);
    if (card > topOf(state.pile)) return { state };
  }
  return land(state, { card, playerId: actorId }, now, seats);
}

function askForStar(state: SilenceState, actorId: string, now: number): StepResult {
  if (state.tooHighSince !== null) return { state };
  if (state.stars === 0) return { state, error: REFUSED.noStar };
  if (state.hands[actorId].length === 0) return { state, error: REFUSED.noCards };
  if (!state.mayAskForStar) return { state, error: REFUSED.notNow };
  const vote = { proposerId: actorId, agreedIds: [], refusedId: null };
  const { state: next } = agreed({ ...state, phase: 'vote', vote, phaseDeadline: now + VOTE_MS }, actorId, now);
  return { state: next, sfx: 'emojiPop' };
}

function answerStar(state: SilenceState, actorId: string, agree: unknown, now: number): StepResult {
  if (typeof agree !== 'boolean') return { state, error: REFUSED.invalid };
  if (state.hands[actorId].length === 0) return { state, error: REFUSED.noCards };
  if (!agree) return noStar(state, actorId, now);
  return state.vote?.agreedIds.includes(actorId) ? { state } : agreed(state, actorId, now);
}

function act(state: SilenceState, actorId: string, action: SilenceAction, seats: PlayerSeat[]): StepResult {
  const now = Date.now();
  if (action.type === 'hold') return hold(state, actorId, action, now);
  if (!['play', 'ask_star', 'answer_star'].includes(action.type)) return { state };
  if (!Number.isInteger(action.stretch)) return { state, error: REFUSED.invalid };
  // Tapped before this phone knew what had happened in the meantime.
  if (action.stretch !== state.stretch) return { state };
  if (action.type === 'answer_star') {
    return state.phase === 'vote' ? answerStar(state, actorId, action.agree, now) : { state };
  }
  if (state.phase !== 'play') return { state };
  return action.type === 'play' ? play(state, actorId, action, now, seats) : askForStar(state, actorId, now);
}

/** What happens when a phase has lasted long enough. */
function advance(state: SilenceState, now: number, seats: PlayerSeat[]): Step {
  switch (state.phase) {
    case 'focus':
      return startWithout(state, now);
    case 'breath':
      return startPlay(state, now);
    case 'play':
      return state.tooHighSince !== null ? tooEarly(state, now, seats) : tooQuiet(state, now, seats);
    case 'slip':
      return afterSlip(state, now);
    case 'vote':
      return noStar(state, null, now);
    case 'star':
      return goOn(state, now);
    case 'level_done':
      return afterLevel(state, now);
    case 'game_over':
      return { state };
  }
}

// ------------------------------------------------------------------ what AI players see

function knowledgeOf(state: SilenceState, seatId: string): SilenceKnowledge {
  const shown: Record<string, number> = {};
  const out = [...state.pile, ...state.aside];
  for (const { playerId, card } of out) shown[playerId] = Math.max(shown[playerId] ?? 0, card);
  return {
    seatId,
    hand: state.hands[seatId],
    table: projectPublic(state),
    wait: state.wait,
    waitBefore: state.waitBefore,
    shown,
    gone: out.map(({ card }) => card),
    starRefused: state.refusedInLevel === state.level,
    pace: state.pace,
    mood: state.mood,
  };
}

function projectPublic(state: SilenceState): SilencePublicState {
  // Kept back until the end: they only change with a card that was right, which nobody can know yet.
  const isOver = state.phase === 'game_over';
  return {
    phase: state.phase,
    seatOrder: state.seatOrder,
    level: state.level,
    levels: state.levels,
    candles: state.candles,
    stars: state.stars,
    handCounts: Object.fromEntries(state.seatOrder.map((id) => [id, state.hands[id].length])),
    holdingIds: state.holdingIds,
    awayIds: state.seatOrder.filter((id) => isAway(state, id)),
    stretch: state.stretch,
    pile: state.pile,
    pair: state.pair,
    slip: state.slip,
    vote: state.vote,
    mayAskForStar: state.mayAskForStar,
    starCards: state.starCards,
    reward: state.phase === 'level_done' ? rewardFor(state.level, state.levels) : null,
    quietSince: state.wait.since,
    closeCall: isOver ? state.closeCall : null,
    longestWait: isOver ? state.longestWait : null,
    result: state.result,
    phaseDeadline: state.phaseDeadline,
  };
}

export const silenceGame: GameDefinition<
  SilenceState,
  SilenceOptions,
  SilencePublicState,
  SilencePrivateState,
  SilenceAction
> = {
  id: 'silence',
  minPlayers: 2,
  maxPlayers: 8,
  defaultOptions: { difficulty: 'normal' },

  createInitialState(seats, rawOptions) {
    const { extraCandles, stars } = START[rawOptions.difficulty ?? this.defaultOptions.difficulty];
    const now = Date.now();
    const table: SilenceState = {
      phase: 'focus',
      seatOrder: seats.map((s) => s.id),
      level: 1,
      levels: LEVELS_BY_PLAYERS[seats.length] ?? LEVELS_BY_PLAYERS[8],
      candles: Math.max(1, Math.min(MOST_CANDLES, seats.length) + extraCandles),
      stars,
      hands: {},
      holdingIds: [],
      missed: {},
      stretch: 0,
      pile: [],
      aside: [],
      wait: { top: 0, since: now, beat: 0 },
      waitBefore: null,
      tooHighSince: null,
      pair: null,
      slip: null,
      vote: null,
      mayAskForStar: true,
      refusedInLevel: 0,
      starCards: [],
      pace: RESTING_PACE_MS,
      mood: randomInt(1_000_000),
      closeCall: null,
      longestWait: null,
      slipsBy: {},
      result: null,
    };
    return { ...startLevel(table, 1, now), voiceClip: 'silence_start' };
  },

  applyAction(state, actorId, action, seats) {
    if (!state.seatOrder.includes(actorId)) return { state };
    const result = act(signOfLife(state, actorId), actorId, action, seats);
    return result.error ? { state, error: result.error } : result;
  },

  onTick(state, now, seats) {
    if (state.tooHighSince !== null && now - state.tooHighSince >= BLINK_MS) return tooEarly(state, now, seats);
    if (state.phaseDeadline && now >= state.phaseDeadline) return advance(state, now, seats);
    // Nobody can wait for a phone that has dropped out or lies untouched: AI plays for it.
    for (const { id, isBot, botTakeover, connected } of seats) {
      if (isBot || botTakeover || (connected && !isAway(state, id))) continue;
      const action = this.computeBotAction(state, id, seats);
      if (action) return act(state, id, action, seats);
    }
    return null;
  },

  /** The host moves things along. A card that nobody plays then goes down free of charge. */
  forceSkipCurrent(state, seats) {
    const now = Date.now();
    if (state.phase !== 'play' || state.tooHighSince !== null) return advance(state, now, seats);
    return { ...goOn(lowestGoesDown(state).state, now), sfx: 'cardFlip' };
  },

  shiftDeadlines(state, deltaMs) {
    const later = (time: number) => time + deltaMs;
    const { phase, phaseDeadline, tooHighSince, wait, waitBefore } = state;
    // Nobody can pick up a silence in the middle, so the table takes a breath together first.
    if (deltaMs > 0 && tooHighSince === null && (phase === 'play' || phase === 'breath')) {
      return breathe(state, Date.now()).state;
    }
    return {
      ...state,
      phaseDeadline: phaseDeadline && later(phaseDeadline),
      tooHighSince: tooHighSince && later(tooHighSince),
      wait: { ...wait, since: later(wait.since) },
      waitBefore: waitBefore && { ...waitBefore, since: later(waitBefore.since) },
    };
  },

  projectPublic,

  projectPrivate(state, playerId) {
    return { playerId, hand: state.hands[playerId] };
  },

  computeBotAction(state, botId) {
    const now = Date.now();
    if (state.phase === 'focus') {
      return state.holdingIds.includes(botId) ? null : { type: 'hold', level: state.level, on: true };
    }
    const { stretch } = state;
    if (state.phase === 'vote') {
      const isAsked = state.hands[botId].length > 0 && !state.vote?.agreedIds.includes(botId);
      return isAsked ? { type: 'answer_star', stretch, agree: true } : null;
    }
    if (state.phase !== 'play' || state.hands[botId].length === 0) return null;
    const know = knowledgeOf(state, botId);
    if (feelsRight(know, now)) return { type: 'play', stretch, card: state.hands[botId][0] };
    return wantsStar(know, now) ? { type: 'ask_star', stretch } : null;
  },

  /** While cards are played the AI players keep time themselves and must be free to act on any beat. */
  botPaceMs({ phase }) {
    if (phase === 'play') return [0, 0];
    return phase === 'vote' ? [1_500, 3_500] : [900, 3_000];
  },
};
