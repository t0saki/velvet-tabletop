import {
  LIFTS_COUNT,
  LIFTS_HAND,
  LIFTS_LIMIT,
  LIFTS_MAX_DEALS,
  LIFTS_PAY_AT_MS,
  LIFTS_PICK_MS,
  liftsAfter,
  liftsCheapest,
  liftsFines,
  liftsRoomFor,
  liftsStandings,
  liftsTarget,
  liftsTopCard,
  liftsTotal,
  liftsTurningUp,
  liftsTurnOf,
  type LiftsOptions,
  type LiftsPhase,
  type LiftsPlayed,
  type LiftsPrivateState,
  type LiftsPublicState,
  type LiftsRanking,
  type LiftsRide,
  type LiftsStep,
} from '../../shared/types/lifts.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { chooseLiftsCard, safestLiftsCard, type LiftsKnowledge } from '../data/liftsBots.js';
import { shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

/** People see ten new cards at the start of a deal. */
const FIRST_LOOK_MS = 10_000;
const DEAL_OVER_MS = 20_000;
/** What an expensive step takes after the player has paid. */
const PAID_MS = 850;
/** After the last card has stepped in. */
const SETTLE_MS = 900;

export interface LiftsState {
  options: LiftsOptions;
  phase: LiftsPhase;
  round: number;
  seatOrder: string[];
  topCard: number;
  liftRoom: number;
  hands: Record<string, number[]>;
  /** Secret until everybody has chosen. */
  choices: Record<string, number>;
  lifts: number[][];
  played: LiftsPlayed[];
  steps: LiftsStep[];
  boardingMs: number;
  seen: number[];
  fines: Array<Record<string, number>>;
  continuedIds: string[];
  worstRide: LiftsRide | null;
  rankings: LiftsRanking[] | null;
  phaseDeadline?: number;
}

export type LiftsAction =
  | { type: 'choose'; round: number; card: number }
  | { type: 'empty'; round: number; lift: number }
  | { type: 'continue'; round: number };

const REFUSED = {
  notInHand: { zh: '你手里没有这张牌', en: 'You do not hold that card' },
  noSuchLift: { zh: '没有这部电梯', en: 'There is no such lift' },
  notYourLift: { zh: '这次不是你来清空电梯', en: 'It is not you who empties a lift now' },
  notPlaying: { zh: '你不在这一局里', en: 'You are not in this match' },
  badMove: { zh: '这一步现在不能走', en: 'That move is not possible now' },
} satisfies Record<string, LocalizedText>;

const byCard = (a: number, b: number) => a - b;

function startDeal(state: LiftsState, now: number): GameStep<LiftsState> {
  const deck = shuffle(Array.from({ length: state.topCard }, (_, i) => i + 1));
  const lifts = deck.splice(0, LIFTS_COUNT).sort(byCard);
  const next = startTurn(
    {
      ...state,
      hands: Object.fromEntries(
        state.seatOrder.map((id) => [id, deck.splice(0, LIFTS_HAND).sort(byCard)]),
      ),
      lifts: lifts.map((card) => [card]),
      seen: lifts,
      fines: [...state.fines, Object.fromEntries(state.seatOrder.map((id) => [id, 0]))],
    },
    now,
  ).state;
  return {
    state: { ...next, phaseDeadline: next.phaseDeadline! + FIRST_LOOK_MS },
    sfx: 'cardSlide',
  };
}

function startTurn(state: LiftsState, now: number): GameStep<LiftsState> {
  const next: LiftsState = {
    ...state,
    phase: 'choose',
    round: state.round + 1,
    choices: {},
    played: [],
    steps: [],
    boardingMs: 0,
    continuedIds: [],
    phaseDeadline: now + state.options.turnSeconds * 1_000,
  };
  // Nobody has a choice with a single card left.
  if (liftsTurnOf(next.round) < LIFTS_HAND) return { state: next };
  return { ...turnUp(next, Object.fromEntries(next.seatOrder.map((id) => [id, next.hands[id][0]])), now), voiceClip: 'lifts_last' };
}

const knowledgeOf = (state: LiftsState, playerId: string): LiftsKnowledge => ({
  lifts: state.lifts,
  hand: state.hands[playerId],
  seen: state.seen,
  topCard: state.topCard,
  liftRoom: state.liftRoom,
  opponents: state.seatOrder.length - 1,
});

/** Everybody's card is face up from now on. */
function turnUp(state: LiftsState, choices: Record<string, number>, now: number): GameStep<LiftsState> {
  const played = state.seatOrder
    .map((playerId): LiftsPlayed => {
      const card = choices[playerId];
      if (card !== undefined) return { playerId, card };
      return { playerId, card: safestLiftsCard(knowledgeOf(state, playerId)), timedOut: true };
    })
    .sort((a, b) => a.card - b.card);
  const cards = played.map((p) => p.card);
  const shown: LiftsState = {
    ...state,
    choices: {},
    played,
    seen: [...state.seen, ...cards],
    hands: Object.fromEntries(
      Object.entries(state.hands).map(([id, hand]) => [id, hand.filter((c) => !cards.includes(c))]),
    ),
  };
  if (liftsTarget(state.lifts, cards[0]) === null) {
    return { state: { ...shown, phase: 'pick_lift', phaseDeadline: now + LIFTS_PICK_MS }, sfx: 'revealDrum' };
  }
  return { ...board(shown, null, liftsTurningUp(played.length).totalMs, now), sfx: 'revealDrum' };
}

/** Big tables have more cards to place, so each of them moves a little faster. */
const stepMs = (players: number) => Math.round(Math.min(1_050, Math.max(700, 5_000 / players)));

/**
 * Works out where every card goes, and when. `emptied` is the lift chosen for the lowest card if
 * that fits nowhere; every later card is higher than it and so always finds a lift.
 */
function board(
  state: LiftsState,
  emptied: { lift: number; timedOut?: boolean } | null,
  leadMs: number,
  now: number,
): GameStep<LiftsState> {
  const steps: LiftsStep[] = [];
  let atMs = leadMs;
  state.played.forEach(({ playerId, card }, i) => {
    const lifts = liftsAfter(state.lifts, steps);
    const lowest = i === 0 && emptied;
    const lift = lowest ? emptied.lift : liftsTarget(lifts, card)!;
    const kind = lowest ? 'empty' : lifts[lift].length < state.liftRoom ? 'join' : 'overload';
    steps.push({
      playerId,
      card,
      lift,
      kind,
      paid: kind === 'join' ? [] : lifts[lift],
      atMs,
      ...(lowest && emptied.timedOut && { timedOut: true }),
    });
    atMs += kind === 'join' ? stepMs(state.played.length) : LIFTS_PAY_AT_MS + PAID_MS;
  });
  const boardingMs = atMs + SETTLE_MS;
  return { state: { ...state, phase: 'boarding', steps, boardingMs, phaseDeadline: now + boardingMs } };
}

function worstOf(state: LiftsState): LiftsRide | null {
  return state.steps.reduce<LiftsRide | null>(
    (worst, { playerId, card, paid }) =>
      liftsFines(paid) > liftsFines(worst?.paid ?? []) ? { playerId, card, paid } : worst,
    state.worstRide,
  );
}

function afterBoarding(state: LiftsState, now: number): GameStep<LiftsState> {
  const deal = { ...state.fines[state.fines.length - 1] };
  for (const { playerId, paid } of state.steps) deal[playerId] += liftsFines(paid);
  const next: LiftsState = {
    ...state,
    lifts: liftsAfter(state.lifts, state.steps),
    fines: [...state.fines.slice(0, -1), deal],
    worstRide: worstOf(state),
  };
  if (liftsTurnOf(state.round) < LIFTS_HAND) return startTurn(next, now);
  if (isLastDeal(next)) return finishMatch(next);
  return {
    state: { ...next, phase: 'deal_over', phaseDeadline: now + DEAL_OVER_MS },
    sfx: 'gavelBang',
    voiceClip: 'lifts_deal_over',
  };
}

function isLastDeal(state: LiftsState): boolean {
  const { deals } = state.options;
  if (deals > 0) return state.fines.length >= deals;
  const full = state.seatOrder.some((id) => liftsTotal(state.fines, id) >= LIFTS_LIMIT);
  return full || state.fines.length >= LIFTS_MAX_DEALS;
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function pointsFor(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : players >= 3 ? [2, 1] : [1];
  return podium[place - 1] ?? 0;
}

function finishMatch(state: LiftsState): GameStep<LiftsState> {
  const order = liftsStandings(state.seatOrder, state.fines);
  const totals = order.map((id) => liftsTotal(state.fines, id));
  const rankings = order.map((playerId, i): LiftsRanking => {
    const place = totals.indexOf(totals[i]) + 1;
    return { playerId, place, fines: totals[i], points: pointsFor(place, order.length) };
  });
  return {
    state: { ...state, phase: 'game_over', played: [], steps: [], rankings, phaseDeadline: undefined },
    sfx: 'victoryFanfare',
    voiceClip: 'lifts_end',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

function advance(state: LiftsState, now: number): GameStep<LiftsState> {
  switch (state.phase) {
    case 'choose':
      return turnUp(state, state.choices, now);
    case 'pick_lift':
      return board(state, { lift: liftsCheapest(state.lifts), timedOut: true }, 0, now);
    case 'boarding':
      return afterBoarding(state, now);
    case 'deal_over':
      return startDeal(state, now);
    case 'game_over':
      return { state };
  }
}

function choose(state: LiftsState, actorId: string, card: number, now: number): GameStepResult<LiftsState> {
  if (state.phase !== 'choose') return { state };
  if (!state.hands[actorId].includes(card)) return { state, error: REFUSED.notInHand };
  if (state.choices[actorId] === card) return { state };
  const choices = { ...state.choices, [actorId]: card };
  const everybody = state.seatOrder.every((id) => choices[id] !== undefined);
  return everybody ? turnUp(state, choices, now) : { state: { ...state, choices } };
}

function emptyLift(state: LiftsState, actorId: string, lift: number, now: number): GameStepResult<LiftsState> {
  if (state.phase !== 'pick_lift') return { state };
  if (actorId !== state.played[0].playerId) return { state, error: REFUSED.notYourLift };
  if (!Number.isInteger(lift) || !state.lifts[lift]) return { state, error: REFUSED.noSuchLift };
  return board(state, { lift }, 0, now);
}

function continueMatch(state: LiftsState, actorId: string, now: number): GameStepResult<LiftsState> {
  if (state.phase !== 'deal_over' || state.continuedIds.includes(actorId)) return { state };
  const continuedIds = [...state.continuedIds, actorId];
  return continuedIds.length < state.seatOrder.length
    ? { state: { ...state, continuedIds } }
    : startDeal(state, now);
}

export const liftsGame: GameDefinition<LiftsState, LiftsOptions, LiftsPublicState, LiftsPrivateState, LiftsAction> = {
  id: 'lifts',
  minPlayers: 2,
  maxPlayers: 10,
  defaultOptions: { deals: 2, turnSeconds: 25, smallDeck: true },

  createInitialState(seats, rawOptions) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const table: LiftsState = {
      options,
      phase: 'choose',
      round: 0,
      seatOrder: seats.map((s) => s.id),
      topCard: liftsTopCard(seats.length, options.smallDeck),
      liftRoom: liftsRoomFor(seats.length),
      hands: {},
      choices: {},
      lifts: [],
      played: [],
      steps: [],
      boardingMs: 0,
      seen: [],
      fines: [],
      continuedIds: [],
      worstRide: null,
      rankings: null,
    };
    return { ...startDeal(table, Date.now()), voiceClip: 'lifts_start' };
  },

  applyAction(state, actorId, action) {
    if (!state.seatOrder.includes(actorId)) return { state, error: REFUSED.notPlaying };
    const { round } = action;
    if (typeof round === 'number' && round < state.round) return { state };
    if (round !== state.round) return { state, error: REFUSED.badMove };
    const now = Date.now();
    switch (action.type) {
      case 'choose':
        return choose(state, actorId, action.card, now);
      case 'empty':
        return emptyLift(state, actorId, action.lift, now);
      case 'continue':
        return continueMatch(state, actorId, now);
      default:
        return { state };
    }
  },

  onTick(state, now) {
    if (!state.phaseDeadline || now < state.phaseDeadline) return null;
    return advance(state, now);
  },

  forceSkipCurrent(state) {
    return advance(state, Date.now());
  },

  projectPublic(state) {
    return {
      phase: state.phase,
      round: state.round,
      deals: state.options.deals,
      seatOrder: state.seatOrder,
      topCard: state.topCard,
      liftRoom: state.liftRoom,
      lifts: state.lifts,
      chosenIds: state.seatOrder.filter((id) => state.choices[id] !== undefined),
      played: state.played,
      steps: state.steps,
      boardingMs: state.boardingMs,
      seen: state.seen,
      fines: state.fines,
      pendingIds:
        state.phase === 'deal_over' ? state.seatOrder.filter((id) => !state.continuedIds.includes(id)) : [],
      worstRide: state.worstRide,
      rankings: state.rankings,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    return { playerId, hand: state.hands[playerId] ?? [], choice: state.choices[playerId] ?? null };
  },

  botPaceMs(state) {
    if (state.phase === 'choose') return [1_500, 6_000];
    if (state.phase === 'pick_lift') return [3_800, 5_500];
    return [2_500, 5_000];
  },

  computeBotAction(state, botId) {
    const { round } = state;
    switch (state.phase) {
      case 'choose':
        if (state.choices[botId] !== undefined || !state.hands[botId]) return null;
        return { type: 'choose', round, card: chooseLiftsCard(knowledgeOf(state, botId), botId) };
      case 'pick_lift':
        if (state.played[0].playerId !== botId) return null;
        return { type: 'empty', round, lift: liftsCheapest(state.lifts) };
      case 'deal_over':
        return state.continuedIds.includes(botId) ? null : { type: 'continue', round };
      default:
        return null;
    }
  },
};
