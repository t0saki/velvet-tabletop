import {
  GD_ACE,
  GD_BIG_JOKER,
  GD_DECK_SIZE,
  GD_HAND_SIZE,
  GD_MAX_ACE_FAILURES,
  gdBombSize,
  gdLayOut,
  gdPlayable,
  gdPower,
  gdRank,
  gdReadings,
  gdReturnChoices,
  gdSortHand,
  gdTeamOfSeat,
  gdTributeChoices,
  type GuandanCard,
  type GuandanGift,
  type GuandanOptions,
  type GuandanPhase,
  type GuandanPrivateState,
  type GuandanPublicState,
  type GuandanReading,
  type GuandanResult,
  type GuandanSlot,
  type GuandanTeam,
  type GuandanTribute,
} from '../../shared/types/guandan.js';
import type { LocalizedText } from '../../shared/types/common.js';
import {
  chooseGuandanMove,
  chooseReturn,
  chooseTribute,
  guandanHints,
  type GuandanKnowledge,
} from '../data/guandanBots.js';
import { randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const PLAYERS = 4;
const TRIBUTE_MS = 25_000;
const RESULT_MS = 30_000;
/** During the first trick everybody is still sorting 27 cards. */
const SORTING_MS = 15_000;
const START_LEVEL = { single: 2, short: 10, full: 2 } as const;
const MATCH_POINTS = 3;

export interface GuandanState {
  options: GuandanOptions;
  phase: GuandanPhase;
  seatOrder: string[];
  startLevel: number;
  deal: number;
  level: number;
  levels: [number, number];
  declarer: GuandanTeam | null;
  aceFailures: [number, number];
  hands: Record<string, GuandanCard[]>;
  /** Everything played in this deal. */
  discards: GuandanCard[];
  finishedIds: string[];
  /** Counts every move of the match, so that a late tap can be told from a new one. */
  turn: number;
  /** Length of the current turn; the deadline minus this is when it started. */
  turnMs: number;
  trick: number;
  currentPlayerId: string | null;
  slots: Record<string, GuandanSlot>;
  topPlayerId: string | null;
  tookOverLead: boolean;
  lastPlaces: string[] | null;
  tribute: GuandanTribute | null;
  pendingIds: string[];
  result: GuandanResult | null;
  winner: GuandanTeam | null;
  points: Record<string, number> | null;
  phaseDeadline?: number;
}

export type GuandanAction =
  | { type: 'play'; turn: number; cards: GuandanCard[]; reading?: Pick<GuandanReading, 'kind' | 'rank'> }
  | { type: 'pass'; turn: number }
  | { type: 'give'; card: GuandanCard }
  | { type: 'giveBack'; card: GuandanCard }
  | { type: 'continue' };

type Step = GameStep<GuandanState>;

const REFUSED = {
  notYourTurn: { zh: '还没轮到你', en: 'It is not your turn' },
  notYourCards: { zh: '这些牌不在你手里', en: 'You do not hold these cards' },
  noCombination: { zh: '这几张不成牌型', en: 'These cards do not form a combination' },
  tooLow: { zh: '压不过桌上的牌', en: 'This does not beat the cards on the table' },
  mustLead: { zh: '轮到你先出，不能不出', en: 'You are leading, so you have to play' },
  mustGiveBest: { zh: '进贡要给最大的一张', en: 'You have to give your highest card' },
  mustReturnSmall: { zh: '还牌只能还 10 或更小的', en: 'Give back a card of 10 or lower' },
  outOfTurn: { zh: '这一步已经过去了', en: 'That move is not possible now' },
} satisfies Record<string, LocalizedText>;

// ------------------------------------------------------------------ seats

const teamOf = (state: Pick<GuandanState, 'seatOrder'>, id: string): GuandanTeam =>
  gdTeamOfSeat(state.seatOrder.indexOf(id));

/** Everybody else, clockwise from this player: next opponent, partner, other opponent. */
function othersFrom(state: Pick<GuandanState, 'seatOrder'>, id: string): string[] {
  const at = state.seatOrder.indexOf(id);
  return [1, 2, 3].map((k) => state.seatOrder[(at + k) % PLAYERS]);
}

const partnerOf = (state: Pick<GuandanState, 'seatOrder'>, id: string) => othersFrom(state, id)[1];

const tableReading = (state: GuandanState): GuandanReading | null => {
  const slot = state.topPlayerId ? state.slots[state.topPlayerId] : undefined;
  return slot && 'reading' in slot ? slot.reading : null;
};

// ---------------------------------------------------------- deal and tribute

function dealCards(state: GuandanState, now: number): Step {
  const deck = shuffle(Array.from({ length: GD_DECK_SIZE }, (_, card) => card));
  const level = state.declarer === null ? state.startLevel : state.levels[state.declarer];
  const dealt: GuandanState = {
    ...state,
    deal: state.deal + 1,
    level,
    hands: Object.fromEntries(
      state.seatOrder.map((id, i) => [
        id,
        gdSortHand(deck.slice(i * GD_HAND_SIZE, (i + 1) * GD_HAND_SIZE), level),
      ]),
    ),
    discards: [],
    finishedIds: [],
    trick: 0,
    currentPlayerId: null,
    slots: {},
    topPlayerId: null,
    tookOverLead: false,
    tribute: null,
    pendingIds: [],
    result: null,
  };
  const places = state.lastPlaces;
  if (!places) return startPlay(dealt, state.seatOrder[randomInt(PLAYERS)], now);
  return askTribute(dealt, places, now);
}

function askTribute(state: GuandanState, places: string[], now: number): Step {
  const [first, second] = places;
  const doubleWin = partnerOf(state, first) === second;
  const givers = doubleWin
    ? othersFrom(state, first).filter((id) => id !== second)
    : [places[PLAYERS - 1]];
  const bigJokers = (id: string) => state.hands[id].filter((c) => gdRank(c) === GD_BIG_JOKER).length;
  if (givers.reduce((sum, id) => sum + bigJokers(id), 0) === 2) {
    const refusedBy = givers.filter((id) => bigJokers(id) > 0);
    return startPlay({ ...state, tribute: { gifts: [], refusedBy } }, first, now);
  }
  return {
    state: {
      ...state,
      phase: 'tribute',
      tribute: {
        gifts: givers.map((fromId) => ({ fromId, toId: null, card: null, back: null })),
        refusedBy: [],
      },
      pendingIds: givers,
      phaseDeadline: now + TRIBUTE_MS,
    },
    sfx: 'cardSlide',
  };
}

const patchGift = (tribute: GuandanTribute, giver: string, patch: Partial<GuandanGift>): GuandanTribute => ({
  ...tribute,
  gifts: tribute.gifts.map((g) => (g.fromId === giver ? { ...g, ...patch } : g)),
});

function moveCard(
  hands: GuandanState['hands'],
  card: GuandanCard,
  from: string,
  to: string,
  level: number,
): GuandanState['hands'] {
  return {
    ...hands,
    [from]: hands[from].filter((c) => c !== card),
    [to]: gdSortHand([...hands[to], card], level),
  };
}

function give(state: GuandanState, giver: string, card: GuandanCard, now: number, timedOut?: true): Step {
  const tribute = patchGift(state.tribute!, giver, { card, ...(timedOut && { giveTimedOut: timedOut }) });
  const pendingIds = state.pendingIds.filter((id) => id !== giver);
  const next = { ...state, tribute, pendingIds };
  return pendingIds.length > 0 ? { state: next } : handOver(next, now);
}

/** Everybody has put down a card: the higher one goes to the first place. */
function handOver(state: GuandanState, now: number): Step {
  const { level, lastPlaces } = state;
  // Givers are listed clockwise from the first place, and the sort keeps that order for ties
  const gifts = [...state.tribute!.gifts]
    .sort((a, b) => gdPower(b.card!, level) - gdPower(a.card!, level))
    .map((gift, i) => ({ ...gift, toId: lastPlaces![i] }));
  return {
    state: {
      ...state,
      phase: 'return',
      hands: gifts.reduce((hands, g) => moveCard(hands, g.card!, g.fromId, g.toId, level), state.hands),
      tribute: { ...state.tribute!, gifts },
      pendingIds: gifts.map((g) => g.toId),
      phaseDeadline: now + TRIBUTE_MS,
    },
    sfx: 'cardFlip',
  };
}

function giveBack(state: GuandanState, receiver: string, card: GuandanCard, now: number, timedOut?: true): Step {
  const gift = state.tribute!.gifts.find((g) => g.toId === receiver)!;
  const next: GuandanState = {
    ...state,
    hands: moveCard(state.hands, card, receiver, gift.fromId, state.level),
    tribute: patchGift(state.tribute!, gift.fromId, { back: card, ...(timedOut && { backTimedOut: timedOut }) }),
    pendingIds: state.pendingIds.filter((id) => id !== receiver),
  };
  if (next.pendingIds.length > 0) return { state: next, sfx: 'cardSlide' };
  return startPlay(next, next.tribute!.gifts[0].fromId, now);
}

// -------------------------------------------------------------------- play

function startTurn(state: GuandanState, playerId: string, now: number): GuandanState {
  const turnMs = state.options.turnSeconds * 1_000 + (state.trick === 0 ? SORTING_MS : 0);
  return {
    ...state,
    phase: 'play',
    currentPlayerId: playerId,
    turn: state.turn + 1,
    turnMs,
    phaseDeadline: now + turnMs,
  };
}

function startPlay(state: GuandanState, leader: string, now: number): Step {
  const firstAtAce = state.level === GD_ACE;
  return {
    state: startTurn({ ...state, pendingIds: [] }, leader, now),
    sfx: 'cardSlide',
    ...(firstAtAce && { voiceClip: 'guandan_ace' }),
  };
}

function playCards(
  state: GuandanState,
  playerId: string,
  cards: readonly GuandanCard[],
  reading: GuandanReading,
  now: number,
  timedOut?: true,
): Step {
  const hand = state.hands[playerId].filter((c) => !cards.includes(c));
  const leading = state.topPlayerId === null;
  const next: GuandanState = {
    ...state,
    hands: { ...state.hands, [playerId]: hand },
    discards: [...state.discards, ...cards],
    finishedIds: hand.length === 0 ? [...state.finishedIds, playerId] : state.finishedIds,
    slots: {
      ...(leading ? {} : state.slots),
      [playerId]: { playerId, reading, cards: gdLayOut(cards, reading, state.level), ...(timedOut && { timedOut }) },
    },
    topPlayerId: playerId,
    tookOverLead: false,
  };
  if (hand.length === 0 && next.finishedIds.includes(partnerOf(state, playerId))) {
    return endDeal(next, now);
  }
  return { state: passTurnOn(next, playerId, now), sfx: gdBombSize(reading) > 0 ? 'gavelBang' : 'cardSlide' };
}

function pass(state: GuandanState, playerId: string, now: number, timedOut?: true): Step {
  const slots = { ...state.slots, [playerId]: { playerId, pass: true as const, ...(timedOut && { timedOut }) } };
  return { state: passTurnOn({ ...state, slots }, playerId, now) };
}

/** The next player who still holds cards; once it comes round to the last combination, a new trick. */
function passTurnOn(state: GuandanState, from: string, now: number): GuandanState {
  const top = state.topPlayerId!;
  for (const id of othersFrom(state, from)) {
    if (id === top) break;
    if (state.hands[id].length > 0) return startTurn(state, id, now);
  }
  const isOut = state.hands[top].length === 0;
  return startTurn(
    { ...state, trick: state.trick + 1, topPlayerId: null, tookOverLead: isOut },
    isOut ? partnerOf(state, top) : top,
    now,
  );
}

// --------------------------------------------------------------- end of deal

function resultOf(state: GuandanState): GuandanResult {
  const [first] = state.finishedIds;
  const places = [
    ...state.finishedIds,
    ...othersFrom(state, first).filter((id) => !state.finishedIds.includes(id)),
  ];
  const team = teamOf(state, first);
  const gain = (PLAYERS - places.indexOf(partnerOf(state, first))) as GuandanResult['gain'];
  const before = state.levels;
  const after: [number, number] = [...before];
  after[team] = Math.min(GD_ACE, before[team] + gain);

  const atAce = state.level === GD_ACE ? state.declarer : null;
  const aceFailedBy = atAce !== null && !(atAce === team && gain > 1) ? atAce : null;
  const sentBack = aceFailedBy !== null && state.aceFailures[aceFailedBy] + 1 >= GD_MAX_ACE_FAILURES;
  if (sentBack) after[aceFailedBy] = state.startLevel;
  return { places, team, gain, before, after, aceFailedBy, sentBack };
}

function endDeal(state: GuandanState, now: number): Step {
  const result = resultOf(state);
  const { team, gain, after, aceFailedBy, sentBack } = result;
  const wonAtAce = state.level === GD_ACE && state.declarer === team && aceFailedBy === null;
  const aceFailures: [number, number] = [...state.aceFailures];
  if (aceFailedBy !== null) aceFailures[aceFailedBy] = sentBack ? 0 : aceFailures[aceFailedBy] + 1;
  const ended: GuandanState = {
    ...state,
    phase: 'deal_end',
    currentPlayerId: null,
    topPlayerId: null,
    levels: after,
    declarer: team,
    aceFailures,
    lastPlaces: result.places,
    result,
    pendingIds: state.seatOrder,
    phaseDeadline: now + RESULT_MS,
  };
  const single = state.options.matchLength === 'single';
  if (single || wonAtAce) return endMatch(ended, team, single ? gain : MATCH_POINTS);
  return { state: ended, sfx: 'revealDrum', ...(gain === 3 && { voiceClip: 'guandan_double' }) };
}

function endMatch(state: GuandanState, winner: GuandanTeam, points: number): Step {
  const winners = state.seatOrder.filter((id) => teamOf(state, id) === winner);
  const scores = Object.fromEntries(winners.map((id) => [id, points]));
  return {
    state: { ...state, phase: 'game_over', pendingIds: [], winner, points: scores, phaseDeadline: undefined },
    sfx: 'victoryFanfare',
    voiceClip: winner === 0 ? 'guandan_red_wins' : 'guandan_blue_wins',
    scoreDeltas: scores,
  };
}

// ----------------------------------------------------------------- the clock

/** Leading cannot be skipped, so the lowest card goes down. */
function playForAbsent(state: GuandanState, now: number): Step {
  const playerId = state.currentPlayerId!;
  if (state.topPlayerId) return pass(state, playerId, now, true);
  const lowest = gdSortHand(state.hands[playerId], state.level).at(-1)!;
  return playCards(state, playerId, [lowest], gdReadings([lowest], state.level)[0], now, true);
}

function advance(state: GuandanState, now: number): Step {
  switch (state.phase) {
    case 'tribute':
      return state.pendingIds.reduce<Step>(
        (step, id) => give(step.state, id, gdTributeChoices(step.state.hands[id], state.level)[0], now, true),
        { state },
      );
    case 'return':
      return state.pendingIds.reduce<Step>(
        (step, id) => giveBack(step.state, id, gdReturnChoices(step.state.hands[id], state.level)[0], now, true),
        { state },
      );
    case 'play':
      return playForAbsent(state, now);
    case 'deal_end':
      return dealCards(state, now);
    case 'game_over':
      return { state };
  }
}

// ------------------------------------------------------------------- actions

const refuse = (state: GuandanState, reason: keyof typeof REFUSED): GameStepResult<GuandanState> => ({
  state,
  error: REFUSED[reason],
});

function holdsAll(hand: readonly GuandanCard[], cards: unknown): cards is GuandanCard[] {
  return (
    Array.isArray(cards) &&
    cards.length > 0 &&
    new Set(cards).size === cards.length &&
    cards.every((c) => hand.includes(c))
  );
}

function takeTurn(
  state: GuandanState,
  actorId: string,
  action: Extract<GuandanAction, { turn: number }>,
  now: number,
): GameStepResult<GuandanState> {
  if (state.phase !== 'play') return { state };
  if (typeof action.turn === 'number' && action.turn < state.turn) return { state };
  if (actorId !== state.currentPlayerId) return refuse(state, 'notYourTurn');
  if (action.turn !== state.turn) return refuse(state, 'outOfTurn');
  if (action.type === 'pass') {
    return state.topPlayerId ? pass(state, actorId, now) : refuse(state, 'mustLead');
  }
  const { cards, reading: wanted } = action;
  if (!holdsAll(state.hands[actorId], cards)) return refuse(state, 'notYourCards');
  if (gdReadings(cards, state.level).length === 0) return refuse(state, 'noCombination');
  const readings = gdPlayable(cards, state.level, tableReading(state));
  const reading = wanted
    ? readings.find((r) => r.kind === wanted.kind && r.rank === wanted.rank)
    : readings[0];
  return reading ? playCards(state, actorId, cards, reading, now) : refuse(state, 'tooLow');
}

function handleGift(
  state: GuandanState,
  actorId: string,
  action: Extract<GuandanAction, { card: GuandanCard }>,
  now: number,
): GameStepResult<GuandanState> {
  const giving = action.type === 'give';
  if (state.phase !== (giving ? 'tribute' : 'return') || !state.pendingIds.includes(actorId)) {
    return { state };
  }
  const hand = state.hands[actorId];
  if (!hand.includes(action.card)) return refuse(state, 'notYourCards');
  const allowed = (giving ? gdTributeChoices : gdReturnChoices)(hand, state.level);
  if (!allowed.includes(action.card)) return refuse(state, giving ? 'mustGiveBest' : 'mustReturnSmall');
  return (giving ? give : giveBack)(state, actorId, action.card, now);
}

// ------------------------------------------------------------------- AI seats

function knowledgeOf(state: GuandanState, id: string): GuandanKnowledge {
  const [next, partner, previous] = othersFrom(state, id);
  const left = (seat: string) => state.hands[seat].length;
  const reading = tableReading(state);
  const top = state.topPlayerId;
  /** Seats that will still be asked before the trick is over. */
  const toAct = [next, partner, previous].slice(0, top ? [next, partner, previous].indexOf(top) : 0);
  return {
    hand: state.hands[id],
    level: state.level,
    discards: state.discards,
    table:
      reading && top
        ? {
            reading,
            by: top === partner ? 'partner' : 'enemy',
            leaderLeft: left(top) || left(partnerOf(state, top)),
          }
        : null,
    partnerLeft: left(partner),
    enemiesLeft: [next, previous].map(left).filter((n) => n > 0),
    nextEnemyLeft: toAct.includes(next) && left(next) > 0 ? left(next) : null,
    partnerToAct: toAct.includes(partner) && left(partner) > 0,
  };
}

const hintCache = new WeakMap<GuandanState, GuandanCard[][]>();

/** The room projects the same state for every reaction and reconnect; think once. */
function hintsFor(state: GuandanState, id: string): GuandanCard[][] {
  if (state.phase !== 'play' || state.currentPlayerId !== id) return [];
  let hints = hintCache.get(state);
  if (!hints) hintCache.set(state, (hints = guandanHints(knowledgeOf(state, id))));
  return hints;
}

/**
 * Turns pass without a change of phase, so an AI waits here for the table to read the last play.
 * The time depends on public facts only. When all guests are out it hurries.
 */
function thinkingMs(state: GuandanState, seats: readonly { id: string; isBot: boolean }[]): number {
  if (state.discards.length === 0) return 5_000;
  if (!seats.some((s) => !s.isBot && state.hands[s.id]?.length > 0)) return 700;
  const reading = tableReading(state);
  const large = reading && gdBombSize(reading) > 0 ? 900 : 0;
  return 1_300 + large + ((state.turn * 737) % 900);
}

// --------------------------------------------------------------- definition

export const guandanGame: GameDefinition<
  GuandanState,
  GuandanOptions,
  GuandanPublicState,
  GuandanPrivateState,
  GuandanAction
> = {
  id: 'guandan',
  minPlayers: PLAYERS,
  maxPlayers: PLAYERS,
  defaultOptions: { matchLength: 'short', turnSeconds: 45 },

  createInitialState(seats, rawOptions) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const startLevel = START_LEVEL[options.matchLength];
    const match: GuandanState = {
      options,
      phase: 'play',
      seatOrder: seats.map((s) => s.id),
      startLevel,
      deal: 0,
      level: startLevel,
      levels: [startLevel, startLevel],
      declarer: null,
      aceFailures: [0, 0],
      hands: {},
      discards: [],
      finishedIds: [],
      turn: 0,
      turnMs: 0,
      trick: 0,
      currentPlayerId: null,
      slots: {},
      topPlayerId: null,
      tookOverLead: false,
      lastPlaces: null,
      tribute: null,
      pendingIds: [],
      result: null,
      winner: null,
      points: null,
    };
    return { ...dealCards(match, Date.now()), voiceClip: 'guandan_start' };
  },

  applyAction(state, actorId, action) {
    const now = Date.now();
    switch (action.type) {
      case 'play':
      case 'pass':
        return takeTurn(state, actorId, action, now);
      case 'give':
      case 'giveBack':
        return handleGift(state, actorId, action, now);
      case 'continue': {
        if (state.phase !== 'deal_end' || !state.pendingIds.includes(actorId)) return { state };
        const pendingIds = state.pendingIds.filter((id) => id !== actorId);
        return pendingIds.length > 0 ? { state: { ...state, pendingIds } } : dealCards(state, now);
      }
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
    const ended = state.phase === 'deal_end' || state.phase === 'game_over';
    return {
      phase: state.phase,
      matchLength: state.options.matchLength,
      seatOrder: state.seatOrder,
      deal: state.deal,
      level: state.level,
      levels: state.levels,
      startLevel: state.startLevel,
      declarer: state.declarer,
      aceFailures: state.aceFailures,
      cardsLeft: Object.fromEntries(state.seatOrder.map((id) => [id, state.hands[id].length])),
      finishedIds: state.finishedIds,
      turn: state.turn,
      currentPlayerId: state.currentPlayerId,
      slots: state.slots,
      topPlayerId: state.topPlayerId,
      tookOverLead: state.tookOverLead,
      opening: state.phase === 'play' && state.discards.length === 0,
      // Two givers put their cards down at the same time
      tribute:
        state.tribute && state.phase === 'tribute'
          ? { ...state.tribute, gifts: state.tribute.gifts.map((g) => ({ ...g, card: null })) }
          : state.tribute,
      pendingIds: state.pendingIds,
      result: state.result,
      leftHands: ended ? state.hands : null,
      winner: state.winner,
      points: state.points,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    return { playerId, hand: state.hands[playerId] ?? [], hints: hintsFor(state, playerId) };
  },

  computeBotAction(state, botId, seats) {
    const { phase, turn, level } = state;
    if (phase === 'play') {
      if (state.currentPlayerId !== botId) return null;
      if (Date.now() < (state.phaseDeadline ?? 0) - state.turnMs + thinkingMs(state, seats)) return null;
      const move = chooseGuandanMove(knowledgeOf(state, botId));
      if (!move) return { type: 'pass', turn };
      const { kind, rank } = move.reading;
      return { type: 'play', turn, cards: move.cards, reading: { kind, rank } };
    }
    if (!state.pendingIds.includes(botId)) return null;
    const hand = state.hands[botId];
    if (phase === 'tribute') return { type: 'give', card: chooseTribute(hand, level) };
    if (phase === 'return') return { type: 'giveBack', card: chooseReturn(hand, level) };
    return { type: 'continue' };
  },

  /** Long enough to follow the tribute and to read who climbed how far. For the play see thinkingMs. */
  botPaceMs(state) {
    if (state.phase === 'play') return [0, 0];
    return state.phase === 'deal_end' ? [8_000, 9_000] : [2_500, 3_500];
  },
};
