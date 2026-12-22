import {
  DIE_FACES,
  countMatches,
  minCountFor,
  openingCountFor,
  revealTimeline,
  smallestBid,
  type DiceBid,
  type DieFace,
  type LiarsdiceOptions,
  type LiarsdicePhase,
  type LiarsdicePrivateState,
  type LiarsdicePublicState,
  type LiarsdiceRanking,
  type LiarsdiceReveal,
  type LiarsdiceVerdict,
  type PlacedBid,
} from '../../shared/types/liarsdice.js';
import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import { chooseDiceMove, publicChance } from '../data/liarsdiceBots.js';
import { randomInt } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const FIRST_SHAKE_MS = 12_000;
const SHAKE_MS = 8_000;
const VERDICT_MS = 5_000;
/**
 * From this many players on, being off by two or more costs two dice. Never more than two:
 * nobody should be sent off in the first round and watch the rest of the evening.
 */
const DOUBLE_LOSS_FROM = 5;
/** Whoever loses from this round on is out, so that a match ends within a quarter of an hour. */
const suddenDeathFrom = (players: number) => (players >= 8 ? 5 : 10);
/** A timeout raises as long as the raise is at least this likely, judged from public facts only. */
const TIMEOUT_RAISE_CHANCE = 0.5;

export interface LiarsdiceState {
  options: LiarsdiceOptions;
  phase: LiarsdicePhase;
  round: number;
  seatOrder: string[];
  doubleLoss: boolean;
  suddenDeathFrom: number;
  dice: Record<string, DieFace[]>;
  diceLeft: Record<string, number>;
  /** First one out comes first. */
  eliminatedIds: string[];
  shakenIds: string[];
  currentPlayerId: string | null;
  turn: number;
  bids: PlacedBid[];
  onesWild: boolean;
  reveal: LiarsdiceReveal | null;
  verdict: LiarsdiceVerdict | null;
  rankings: LiarsdiceRanking[] | null;
  phaseDeadline?: number;
}

export type LiarsdiceAction =
  | { type: 'shake' }
  | { type: 'bid'; turn: number; count: number; face: DieFace }
  | { type: 'call'; turn: number };

const REFUSED = {
  notYourTurn: { zh: '还没轮到你', en: 'It is not your turn' },
  noSuchBid: { zh: '没有这样的叫法', en: 'That is not a possible bid' },
  tooLow: { zh: '要比上一次叫得更大', en: 'Your bid must beat the last one' },
  tooMany: { zh: '全场没有这么多骰子', en: 'There are not that many dice on the table' },
  nothingToCall: { zh: '还没有人叫数', en: 'Nobody has bid yet' },
} satisfies Record<string, LocalizedText>;

const livingIds = (state: LiarsdiceState) => state.seatOrder.filter((id) => state.diceLeft[id] > 0);

const totalDice = (state: LiarsdiceState) =>
  state.seatOrder.reduce((sum, id) => sum + state.diceLeft[id], 0);

const tableOf = (state: LiarsdiceState) => {
  const total = totalDice(state);
  return {
    bids: state.bids,
    diceLeft: state.diceLeft,
    totalDice: total,
    openingCount: openingCountFor(total),
    onesWild: state.onesWild,
  };
};

const rollDie = (): DieFace => DIE_FACES[randomInt(DIE_FACES.length)];

function dicePerPlayerFor(players: number, option: number): number {
  if (option > 0) return option;
  if (players <= 4) return 5;
  return players <= 6 ? 4 : 3;
}

/** `id` itself, or the next player round the table who still has dice. */
function livingFrom(state: LiarsdiceState, id: string): string {
  const at = state.seatOrder.indexOf(id);
  const order = [...state.seatOrder.slice(at), ...state.seatOrder.slice(0, at)];
  return order.find((p) => state.diceLeft[p] > 0) ?? id;
}

const livingAfter = (state: LiarsdiceState, id: string) => {
  const next = state.seatOrder[(state.seatOrder.indexOf(id) + 1) % state.seatOrder.length];
  return livingFrom(state, next);
};

function startRound(state: LiarsdiceState, starterId: string, now: number): GameStep<LiarsdiceState> {
  const round = state.round + 1;
  return {
    state: {
      ...state,
      phase: 'shake',
      round,
      dice: Object.fromEntries(
        state.seatOrder.map((id) => [id, Array.from({ length: state.diceLeft[id] }, rollDie)]),
      ),
      shakenIds: [],
      currentPlayerId: starterId,
      bids: [],
      onesWild: state.options.wildOnes,
      reveal: null,
      verdict: null,
      phaseDeadline: now + (round === 1 ? FIRST_SHAKE_MS : SHAKE_MS),
    },
    sfx: 'diceRoll',
  };
}

function startBidding(state: LiarsdiceState, now: number): GameStep<LiarsdiceState> {
  return {
    state: {
      ...state,
      phase: 'bidding',
      shakenIds: livingIds(state),
      turn: state.turn + 1,
      phaseDeadline: now + state.options.turnSeconds * 1_000,
    },
  };
}

function placeBid(state: LiarsdiceState, bid: PlacedBid, now: number): GameStep<LiarsdiceState> {
  const turnsOffWild = state.onesWild && bid.face === 1;
  return {
    state: {
      ...state,
      bids: [...state.bids, bid],
      onesWild: state.onesWild && !turnsOffWild,
      currentPlayerId: livingAfter(state, bid.playerId),
      turn: state.turn + 1,
      phaseDeadline: now + state.options.turnSeconds * 1_000,
    },
    sfx: 'chipClink',
  };
}

function liftCups(
  state: LiarsdiceState,
  callerId: string,
  now: number,
  timedOut?: boolean,
): GameStep<LiarsdiceState> {
  const bid = state.bids[state.bids.length - 1];
  const living = livingIds(state);
  const afterBidder = living.indexOf(bid.playerId) + 1;
  const order = [...living.slice(afterBidder), ...living.slice(0, afterBidder)];
  const matches = order.reduce(
    (sum, id) => sum + countMatches(state.dice[id], bid.face, state.onesWild),
    0,
  );
  return {
    state: {
      ...state,
      phase: 'reveal',
      currentPlayerId: null,
      reveal: {
        callerId,
        ...(timedOut && { timedOut }),
        bid,
        order,
        dice: Object.fromEntries(order.map((id) => [id, state.dice[id]])),
        matches,
      },
      phaseDeadline: now + revealTimeline(order.length).totalMs,
    },
    sfx: 'revealDrum',
    voiceClip: 'dice_call',
  };
}

function giveVerdict(state: LiarsdiceState, now: number): GameStep<LiarsdiceState> {
  const { reveal } = state;
  if (!reveal) return { state };
  const surplus = reveal.matches - reveal.bid.count;
  const loserId = surplus >= 0 ? reveal.callerId : reveal.bid.playerId;
  const had = state.diceLeft[loserId];
  const cost = state.doubleLoss && Math.abs(surplus) >= 2 ? 2 : 1;
  const lost = state.round >= state.suddenDeathFrom ? had : Math.min(had, cost);
  const eliminated = lost === had;
  return {
    state: {
      ...state,
      phase: 'verdict',
      diceLeft: { ...state.diceLeft, [loserId]: had - lost },
      eliminatedIds: eliminated ? [...state.eliminatedIds, loserId] : state.eliminatedIds,
      verdict: { loserId, lost, eliminated },
      phaseDeadline: now + VERDICT_MS,
    },
    sfx: 'gavelBang',
  };
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function pointsFor(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : players >= 3 ? [2, 1] : [1];
  return podium[place - 1] ?? 0;
}

function finishMatch(state: LiarsdiceState): GameStep<LiarsdiceState> {
  const order = [...livingIds(state), ...[...state.eliminatedIds].reverse()];
  const rankings = order.map((playerId, i) => ({
    playerId,
    place: i + 1,
    points: pointsFor(i + 1, order.length),
  }));
  return {
    state: {
      ...state,
      phase: 'game_over',
      currentPlayerId: null,
      rankings,
      phaseDeadline: undefined,
    },
    sfx: 'victoryFanfare',
    voiceClip: 'dice_winner',
    scoreDeltas: Object.fromEntries(
      rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points]),
    ),
  };
}

function afterVerdict(state: LiarsdiceState, now: number): GameStep<LiarsdiceState> {
  if (livingIds(state).length <= 1 || !state.verdict) return finishMatch(state);
  return startRound(state, livingFrom(state, state.verdict.loserId), now);
}

/** Judged without looking at the player's dice, or the table could read something from it. */
function playForAbsent(state: LiarsdiceState, now: number): GameStep<LiarsdiceState> {
  const playerId = state.currentPlayerId;
  if (!playerId) return { state };
  const table = tableOf(state);
  const bid = smallestBid(state.bids.at(-1), table);
  const plausible =
    bid !== null && publicChance(bid, table.totalDice, state.onesWild) >= TIMEOUT_RAISE_CHANCE;
  if (bid && (plausible || state.bids.length === 0)) {
    return placeBid(state, { ...bid, playerId, timedOut: true }, now);
  }
  return liftCups(state, playerId, now, true);
}

function advance(state: LiarsdiceState, now: number): GameStep<LiarsdiceState> {
  switch (state.phase) {
    case 'shake':
      return startBidding(state, now);
    case 'bidding':
      return playForAbsent(state, now);
    case 'reveal':
      return giveVerdict(state, now);
    case 'verdict':
      return afterVerdict(state, now);
    case 'game_over':
      return { state };
  }
}

function refusal(state: LiarsdiceState, bid: DiceBid): LocalizedText | null {
  const { totalDice: total, openingCount } = tableOf(state);
  if (!Number.isInteger(bid.count) || !DIE_FACES.includes(bid.face)) return REFUSED.noSuchBid;
  if (bid.count > total) return REFUSED.tooMany;
  if (bid.count >= minCountFor(bid.face, state.bids.at(-1), openingCount)) return null;
  if (state.bids.length > 0) return REFUSED.tooLow;
  return { zh: `第一次至少叫 ${openingCount} 个`, en: `The first bid is at least ${openingCount}` };
}

function takeTurn(
  state: LiarsdiceState,
  actorId: string,
  action: Exclude<LiarsdiceAction, { type: 'shake' }>,
  now: number,
): GameStepResult<LiarsdiceState> {
  if (state.phase !== 'bidding') return { state };
  if (typeof action.turn === 'number' && action.turn < state.turn) return { state };
  if (actorId !== state.currentPlayerId) return { state, error: REFUSED.notYourTurn };
  if (action.turn !== state.turn) return { state, error: REFUSED.noSuchBid };
  if (action.type === 'call') {
    if (state.bids.length === 0) return { state, error: REFUSED.nothingToCall };
    return liftCups(state, actorId, now);
  }
  const { count, face } = action;
  const error = refusal(state, { count, face });
  return error ? { state, error } : placeBid(state, { playerId: actorId, count, face }, now);
}

export const liarsdiceGame: GameDefinition<
  LiarsdiceState,
  LiarsdiceOptions,
  LiarsdicePublicState,
  LiarsdicePrivateState,
  LiarsdiceAction
> = {
  id: 'liarsdice',
  minPlayers: 2,
  maxPlayers: 10,
  defaultOptions: { dicePerPlayer: 0, turnSeconds: 30, wildOnes: true },

  createInitialState(seats, rawOptions) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const seatOrder = seats.map((s) => s.id);
    const dicePerPlayer = dicePerPlayerFor(seatOrder.length, options.dicePerPlayer);
    const table: LiarsdiceState = {
      options,
      phase: 'shake',
      round: 0,
      seatOrder,
      doubleLoss: seatOrder.length >= DOUBLE_LOSS_FROM,
      suddenDeathFrom: suddenDeathFrom(seatOrder.length),
      dice: {},
      diceLeft: Object.fromEntries(seatOrder.map((id) => [id, dicePerPlayer])),
      eliminatedIds: [],
      shakenIds: [],
      currentPlayerId: null,
      turn: 0,
      bids: [],
      onesWild: options.wildOnes,
      reveal: null,
      verdict: null,
      rankings: null,
    };
    const starter = seatOrder[randomInt(seatOrder.length)];
    return { ...startRound(table, starter, Date.now()), voiceClip: 'dice_start' };
  },

  applyAction(state, actorId, action) {
    const now = Date.now();
    if (action.type === 'bid' || action.type === 'call') {
      return takeTurn(state, actorId, action, now);
    }
    if (action.type !== 'shake' || state.phase !== 'shake') return { state };
    if (!(state.diceLeft[actorId] > 0) || state.shakenIds.includes(actorId)) return { state };
    const shaken = { ...state, shakenIds: [...state.shakenIds, actorId] };
    return shaken.shakenIds.length < livingIds(state).length
      ? { state: shaken }
      : startBidding(shaken, now);
  },

  onTick(state, now) {
    if (!state.phaseDeadline || now < state.phaseDeadline) return null;
    return advance(state, now);
  },

  forceSkipCurrent(state) {
    return advance(state, Date.now());
  },

  projectPublic(state) {
    const { totalDice: total, openingCount } = tableOf(state);
    return {
      phase: state.phase,
      round: state.round,
      seatOrder: state.seatOrder,
      doubleLoss: state.doubleLoss,
      suddenDeathFrom: state.suddenDeathFrom,
      diceLeft: state.diceLeft,
      totalDice: total,
      shakenIds: state.shakenIds,
      currentPlayerId: state.currentPlayerId,
      turn: state.turn,
      bids: state.bids,
      wildOnes: state.options.wildOnes,
      onesWild: state.onesWild,
      openingCount,
      reveal: state.reveal,
      verdict: state.verdict,
      rankings: state.rankings,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    const hidden = state.phase === 'shake' && !state.shakenIds.includes(playerId);
    return { playerId, dice: hidden ? [] : (state.dice[playerId] ?? []) };
  },

  computeBotAction(state, botId, seats) {
    if (state.phase === 'shake') {
      const waiting = state.diceLeft[botId] > 0 && !state.shakenIds.includes(botId);
      return waiting ? { type: 'shake' } : null;
    }
    if (state.phase !== 'bidding' || state.currentPlayerId !== botId) return null;
    if (Date.now() < turnStartedAt(state) + thinkingMs(state, seats)) return null;
    const { turn } = state;
    const bid = chooseDiceMove({ seatId: botId, table: tableOf(state), dice: state.dice[botId] });
    return bid ? { type: 'bid', turn, ...bid } : { type: 'call', turn };
  },
};

const turnStartedAt = (state: LiarsdiceState) =>
  (state.phaseDeadline ?? 0) - state.options.turnSeconds * 1_000;

/**
 * Turns pass without a change of phase, so an AI has to wait here for the table to read the last
 * bid. The time varies with the turn only: it must say nothing about the dice. Once nobody but
 * AI players is left, there is no reason to keep the guests waiting.
 */
function thinkingMs(state: LiarsdiceState, seats: readonly PlayerSeat[]): number {
  const peoplePlay = seats.some((s) => !s.isBot && !s.botTakeover && state.diceLeft[s.id] > 0);
  return peoplePlay ? 1_800 + ((state.turn * 737) % 1_500) : 900;
}
