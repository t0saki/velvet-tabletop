import {
  LASTCARD_COLORS,
  LASTCARD_DECK_SIZE,
  lastcardCountTimeline,
  lastcardFace,
  lastcardFits,
  lastcardHandPoints,
  lastcardIsWild,
  lastcardMayJumpIn,
  lastcardNextStarter,
  lastcardSorted,
  type LastcardCard,
  type LastcardColor,
  type LastcardDebt,
  type LastcardEvent,
  type LastcardOptions,
  type LastcardPhase,
  type LastcardPrivateState,
  type LastcardPublicState,
  type LastcardRanking,
  type LastcardResult,
} from '../../shared/types/lastcard.js';
import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import { chooseLastcardMove, lastcardReflex } from '../data/lastcardBots.js';
import { randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult, StepEffects } from './engine.js';

/** Bigger tables start with fewer cards, so that a deal does not take longer there. */
const handSizeFor = (players: number) => (players >= 7 ? 5 : players >= 5 ? 6 : 7);
const TWO_DECKS_FROM = 8;
const CAUGHT_CARDS = 2;

const FIRST_DEAL_MS = 6_000;
const DEAL_MS = 4_000;
const TURN_MS = 20_000;
/** There is little to decide when +2 or +4 cards are waiting, or about one card just drawn. */
const QUICK_TURN_MS = 12_000;
/** For players who let the clock run out once, and more than once. */
const IDLE_TURN_MS = [8_000, 3_000] as const;
/** A phone that has dropped out does not get its whole turn. */
const OFFLINE_TURN_MS = 5_000;
/** After this long the draw pile is closed, so that from then on hands only get smaller. */
const OPEN_PILE_MS = 5 * 60_000;

/** Enough for the pile on screen, and for the AI to remember who could not match what. */
const PILE_SHOWN = 4;
const EVENTS_KEPT = 12;

export interface LastcardState {
  options: LastcardOptions;
  phase: LastcardPhase;
  deal: number;
  seatOrder: string[];
  direction: 1 | -1;
  currentPlayerId: string | null;
  turn: number;
  turnStartedAt: number;
  hands: Record<string, LastcardCard[]>;
  /** The next card to draw comes first. */
  drawPile: LastcardCard[];
  /** The card to match comes last. */
  pile: LastcardCard[];
  color: LastcardColor;
  debt: LastcardDebt | null;
  drawn: LastcardCard | null;
  exposedId: string | null;
  closesAt: number;
  closed: boolean;
  /** With the pile closed: turns in a row in which nobody played a card. */
  passes: number;
  /** How many turns in a row the clock ran out on somebody. */
  misses: Record<string, number>;
  events: LastcardEvent[];
  eventCount: number;
  totals: Record<string, number>;
  result: LastcardResult | null;
  readyIds: string[];
  rankings: LastcardRanking[] | null;
  worstHit: { playerId: string; count: number } | null;
  catches: Record<string, number>;
  phaseDeadline?: number;
}

export type LastcardAction =
  | {
      type: 'play';
      turn: number;
      card: LastcardCard;
      /** For wild cards. */
      color?: LastcardColor;
      /** For a 7, when hands are swapped. */
      swapWith?: string;
      /** Says "last card" together with the play. */
      call?: boolean;
    }
  | { type: 'draw' | 'keep' | 'call' | 'catch'; turn: number }
  | { type: 'ready'; deal: number }
  /** From somebody whose clock had run out: gives them whole turns again. */
  | { type: 'back' };

const REFUSED = {
  notYourTurn: { zh: '还没轮到你', en: 'It is not your turn' },
  notYourCard: { zh: '你手里没有这张牌', en: 'You do not hold that card' },
  doesNotFit: { zh: '这张出不了：颜色、数字或符号要有一样相同', en: 'That does not fit: match the colour, the number or the sign' },
  answerDebt: { zh: '只能接同样的加牌，或者全部摸走', en: 'Answer with the same + card, or take them all' },
  onlyDrawn: { zh: '摸牌之后只能出刚摸到的那张', en: 'After drawing you may only play the card you drew' },
  chooseColor: { zh: '先选一个颜色', en: 'Choose a colour first' },
  chooseSwap: { zh: '先选跟谁换牌', en: 'Choose whom to swap with' },
  callFirst: { zh: '先喊「只剩一张」，再出最后一张', en: 'Call your last card before you play it' },
  nothingDrawn: { zh: '你还没有摸牌', en: 'You have not drawn a card' },
  alreadyDrawn: { zh: '这一轮已经摸过了', en: 'You have already drawn this turn' },
} satisfies Record<string, LocalizedText>;

const topOf = (state: LastcardState) => state.pile[state.pile.length - 1];

/** The player `steps` places further on in the direction of play. */
function seatAfter({ seatOrder, direction }: LastcardState, id: string, steps = 1): string {
  const n = seatOrder.length;
  return seatOrder[(((seatOrder.indexOf(id) + direction * steps) % n) + n) % n];
}

type NewEvent = LastcardEvent extends infer E ? (E extends LastcardEvent ? Omit<E, 'id' | 'at'> : never) : never;

function withEvent(state: LastcardState, event: NewEvent, now: number): LastcardState {
  const eventCount = state.eventCount + 1;
  const stamped = { ...event, id: eventCount, at: now } as LastcardEvent;
  return { ...state, eventCount, events: [...state.events, stamped].slice(-EVENTS_KEPT) };
}

/** Gives a player the next cards; the pile is shuffled back in when the draw pile runs short. */
function drawCards(state: LastcardState, playerId: string, count: number) {
  let { drawPile, pile } = state;
  if (drawPile.length < count) {
    drawPile = [...drawPile, ...shuffle(pile.slice(0, -1))];
    pile = pile.slice(-1);
  }
  const cards = drawPile.slice(0, count);
  const hands = { ...state.hands, [playerId]: [...state.hands[playerId], ...cards] };
  return { state: { ...state, hands, pile, drawPile: drawPile.slice(count) }, cards };
}

/** Somebody takes the cards that +2 and +4 have added up to. */
function hit(state: LastcardState, playerId: string, count: number) {
  const { state: after, cards } = drawCards(state, playerId, count);
  const worst = cards.length > (state.worstHit?.count ?? 0);
  return {
    state: { ...after, worstHit: worst ? { playerId, count: cards.length } : state.worstHit },
    count: cards.length,
  };
}

function startDeal(state: LastcardState, starterId: string, now: number): GameStep<LastcardState> {
  const decks = state.seatOrder.length >= TWO_DECKS_FROM ? 2 : 1;
  const cards = shuffle(Array.from({ length: LASTCARD_DECK_SIZE * decks }, (_, card) => card));
  const size = handSizeFor(state.seatOrder.length);
  const hands = Object.fromEntries(
    state.seatOrder.map((id, i) => [id, cards.slice(i * size, (i + 1) * size)]),
  );
  const rest = cards.slice(state.seatOrder.length * size);
  const first = rest.find((card) => typeof lastcardFace(card).rank === 'number')!;
  const deal = state.deal + 1;
  return {
    state: {
      ...state,
      phase: 'deal',
      deal,
      direction: 1,
      currentPlayerId: starterId,
      hands,
      drawPile: rest.filter((card) => card !== first),
      pile: [first],
      color: lastcardFace(first).color!,
      debt: null,
      drawn: null,
      exposedId: null,
      closed: false,
      passes: 0,
      events: [],
      result: null,
      readyIds: [],
      phaseDeadline: now + (deal === 1 ? FIRST_DEAL_MS : DEAL_MS),
    },
    sfx: 'cardSlide',
  };
}

function turnMs(state: LastcardState, playerId: string): number {
  const misses = state.misses[playerId] ?? 0;
  if (misses > 0) return IDLE_TURN_MS[Math.min(misses, IDLE_TURN_MS.length) - 1];
  return state.debt || state.drawn !== null || state.closed ? QUICK_TURN_MS : TURN_MS;
}

/** A new decision for `playerId`. Whatever was open before it is settled. */
function askPlayer(state: LastcardState, playerId: string, now: number): LastcardState {
  return {
    ...state,
    phase: 'play',
    currentPlayerId: playerId,
    turn: state.turn + 1,
    turnStartedAt: now,
    phaseDeadline: now + turnMs(state, playerId),
  };
}

/**
 * Moves on to `nextId`. A deal that takes too long goes on without the draw pile, as soon as no
 * +2 or +4 is waiting.
 */
function passTurn(
  state: LastcardState,
  nextId: string,
  now: number,
  effects: StepEffects = {},
): GameStep<LastcardState> {
  const closes = !state.closed && !state.debt && now >= state.closesAt;
  if (!closes) return { ...effects, state: askPlayer(state, nextId, now) };
  return {
    voiceClip: 'lastcard_closed',
    ...effects,
    state: withEvent(askPlayer({ ...state, closed: true }, nextId, now), { type: 'closed' }, now),
  };
}

function swapHands(state: LastcardState, actorId: string, otherId: string): LastcardState {
  const { [actorId]: mine, [otherId]: theirs } = state.hands;
  return { ...state, hands: { ...state.hands, [actorId]: theirs, [otherId]: mine } };
}

/** Everybody hands the cards to the next player in the direction of play. */
function passHands(state: LastcardState): LastcardState {
  const hands = Object.fromEntries(
    state.seatOrder.map((id) => [seatAfter(state, id), state.hands[id]]),
  );
  return { ...state, hands };
}

type Play = Extract<LastcardAction, { type: 'play' }>;

/** Plays a card that has been checked. */
function playCard(state: LastcardState, actorId: string, play: Play, now: number): GameStep<LastcardState> {
  const { card } = play;
  const { rank, color: ownColor } = lastcardFace(card);
  const jumpedIn = actorId !== state.currentPlayerId;
  const color = ownColor ?? play.color!;
  const hand = state.hands[actorId].filter((c) => c !== card);
  const wins = hand.length === 0;

  let next: LastcardState = {
    ...state,
    hands: { ...state.hands, [actorId]: hand },
    pile: [...state.pile, card],
    color,
    direction: rank === 'reverse' ? (state.direction === 1 ? -1 : 1) : state.direction,
    drawn: null,
    exposedId: null,
    passes: 0,
  };
  const event: NewEvent = { type: 'play', playerId: actorId, card, color, ...(jumpedIn && { jumpedIn }) };
  const neighbour = seatAfter(next, actorId);
  let nextId = neighbour;

  const plus = rank === 'plus2' || rank === 'plus4';
  if (rank === 'skip' || (rank === 'reverse' && state.seatOrder.length === 2) || (plus && state.closed)) {
    event.skippedId = neighbour;
    nextId = seatAfter(next, actorId, 2);
  } else if (plus) {
    const amount = (state.debt?.amount ?? 0) + (rank === 'plus2' ? 2 : 4);
    next.debt = { sign: rank, amount };
    if (wins || !state.options.stacking) {
      const { state: after, count } = hit({ ...next, debt: null }, neighbour, amount);
      next = after;
      event.hit = { playerId: neighbour, count };
      nextId = seatAfter(next, actorId, 2);
    }
  }
  if (state.options.swaps && !wins) {
    if (rank === 7) {
      event.swappedWith = play.swapWith!;
      next = swapHands(next, actorId, play.swapWith!);
    } else if (rank === 0) {
      event.passedHands = true;
      next = passHands(next);
    }
  }

  next = withEvent(next, event, now);
  if (wins) return endDeal(next, actorId, now);
  const sfx = event.hit ? 'gavelBang' : typeof rank === 'number' ? 'cardSlide' : 'chipClink';
  if (next.hands[actorId].length !== 1) return passTurn(next, nextId, now, { sfx });
  if (play.call) return passTurn(withEvent(next, { type: 'call', playerId: actorId }, now), nextId, now, CALL_EFFECTS);
  return passTurn({ ...next, exposedId: actorId }, nextId, now, { sfx });
}

const CALL_EFFECTS: StepEffects = { sfx: 'revealDrum', voiceClip: 'lastcard_call' };

/** What is left instead of drawing once the pile is closed. When nobody has played for a whole round, the deal is over. */
function pass(state: LastcardState, playerId: string, now: number, timedOut?: true): GameStep<LastcardState> {
  const passes = state.passes + 1;
  const event: NewEvent = { type: 'pass', playerId, color: state.color, ...(timedOut && { timedOut }) };
  const next = withEvent({ ...state, exposedId: null, passes }, event, now);
  if (passes === state.seatOrder.length) return endDeal(next, null, now);
  return passTurn(next, seatAfter(state, playerId), now, { sfx: 'buttonTap' });
}

/** Draws one card, or everything that +2 and +4 have added up to. */
function draw(state: LastcardState, playerId: string, now: number, timedOut?: true): GameStep<LastcardState> {
  if (state.closed) return pass(state, playerId, now, timedOut);
  const { color, debt } = state;
  const settled = { ...state, exposedId: null, debt: null };
  if (debt) {
    const { state: after, count } = hit(settled, playerId, debt.amount);
    const event: NewEvent = { type: 'draw', playerId, count, color, forced: true, ...(timedOut && { timedOut }) };
    return passTurn(withEvent(after, event, now), seatAfter(state, playerId), now, { sfx: 'gavelBang' });
  }
  const { state: after, cards } = drawCards(settled, playerId, 1);
  const event: NewEvent = { type: 'draw', playerId, count: cards.length, color, ...(timedOut && { timedOut }) };
  const next = withEvent(after, event, now);
  const [card] = cards;
  if (!timedOut && card !== undefined && lastcardFits(card, { top: topOf(next), color, debt: null })) {
    return { state: askPlayer({ ...next, drawn: card }, playerId, now), sfx: 'cardFlip' };
  }
  return passTurn(next, seatAfter(state, playerId), now, { sfx: 'cardFlip' });
}

function keepDrawn(state: LastcardState, playerId: string, now: number, timedOut?: true): GameStep<LastcardState> {
  const event: NewEvent = { type: 'keep', playerId, ...(timedOut && { timedOut }) };
  return passTurn(withEvent({ ...state, drawn: null }, event, now), seatAfter(state, playerId), now);
}

function endDeal(state: LastcardState, winnerId: string | null, now: number): GameStep<LastcardState> {
  const hands = Object.fromEntries(state.seatOrder.map((id) => [id, lastcardSorted(state.hands[id])]));
  const points = Object.fromEntries(state.seatOrder.map((id) => [id, lastcardHandPoints(hands[id])]));
  return {
    state: {
      ...state,
      phase: 'deal_end',
      currentPlayerId: null,
      drawn: null,
      exposedId: null,
      result: { winnerId, hands, points },
      totals: Object.fromEntries(state.seatOrder.map((id) => [id, state.totals[id] + points[id]])),
      readyIds: [],
      phaseDeadline: now + lastcardCountTimeline(state.seatOrder.length).totalMs,
    },
    sfx: 'revealDrum',
  };
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function pointsFor(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : players >= 3 ? [2, 1] : [1];
  return podium[place - 1] ?? 0;
}

function finishMatch(state: LastcardState): GameStep<LastcardState> {
  const { totals, seatOrder } = state;
  const rankings = [...seatOrder]
    .sort((a, b) => totals[a] - totals[b])
    .map((playerId): LastcardRanking => {
      const place = 1 + seatOrder.filter((id) => totals[id] < totals[playerId]).length;
      return { playerId, place, total: totals[playerId], points: pointsFor(place, seatOrder.length) };
    });
  return {
    state: { ...state, phase: 'game_over', rankings, phaseDeadline: undefined },
    sfx: 'victoryFanfare',
    voiceClip: 'lastcard_winner',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

function afterCount(state: LastcardState, now: number): GameStep<LastcardState> {
  if (!state.result || state.deal >= state.options.deals) return finishMatch(state);
  return startDeal(state, lastcardNextStarter(state.result, state.seatOrder), now);
}

/** Draws for a player who does not answer. That costs them a card and nobody else anything. */
function playForAbsent(state: LastcardState, now: number): GameStep<LastcardState> {
  const id = state.currentPlayerId;
  if (!id) return { state };
  const missed = { ...state, misses: { ...state.misses, [id]: (state.misses[id] ?? 0) + 1 } };
  return state.drawn === null ? draw(missed, id, now, true) : keepDrawn(missed, id, now, true);
}

function advance(state: LastcardState, now: number): GameStep<LastcardState> {
  switch (state.phase) {
    case 'deal':
      return { state: { ...askPlayer(state, state.currentPlayerId!, now), closesAt: now + OPEN_PILE_MS } };
    case 'play':
      return playForAbsent(state, now);
    case 'deal_end':
      return afterCount(state, now);
    case 'game_over':
      return { state };
  }
}

function playRefusal(state: LastcardState, actorId: string, play: Play): LocalizedText | null {
  const { card, color, swapWith } = play;
  const hand = state.hands[actorId];
  if (!hand.includes(card)) return REFUSED.notYourCard;
  const top = topOf(state);
  if (actorId !== state.currentPlayerId) {
    const mayJump = state.options.jumpIn && state.drawn === null && lastcardMayJumpIn(card, top);
    if (!mayJump) return REFUSED.notYourTurn;
  } else {
    if (state.drawn !== null && card !== state.drawn) return REFUSED.onlyDrawn;
    if (!lastcardFits(card, { top, color: state.color, debt: state.debt })) {
      return state.debt ? REFUSED.answerDebt : REFUSED.doesNotFit;
    }
  }
  if (state.exposedId === actorId) return REFUSED.callFirst;
  if (lastcardIsWild(card) && !LASTCARD_COLORS.includes(color!)) return REFUSED.chooseColor;
  const swaps = state.options.swaps && lastcardFace(card).rank === 7 && hand.length > 1;
  if (swaps && (swapWith === actorId || !state.seatOrder.includes(swapWith!))) return REFUSED.chooseSwap;
  return null;
}

function takeTurn(
  state: LastcardState,
  actorId: string,
  action: Extract<LastcardAction, { turn: number }>,
  now: number,
): GameStepResult<LastcardState> {
  switch (action.type) {
    case 'play': {
      const error = playRefusal(state, actorId, action);
      return error ? { state, error } : playCard(state, actorId, action, now);
    }
    case 'draw':
      if (actorId !== state.currentPlayerId) return { state, error: REFUSED.notYourTurn };
      if (state.drawn !== null) return { state, error: REFUSED.alreadyDrawn };
      return draw(state, actorId, now);
    case 'keep':
      if (actorId !== state.currentPlayerId) return { state, error: REFUSED.notYourTurn };
      if (state.drawn === null) return { state, error: REFUSED.nothingDrawn };
      return keepDrawn(state, actorId, now);
    case 'call':
      if (state.exposedId !== actorId) return { state };
      return {
        ...CALL_EFFECTS,
        state: withEvent({ ...state, exposedId: null }, { type: 'call', playerId: actorId }, now),
      };
    case 'catch': {
      const victimId = state.exposedId;
      if (!victimId || victimId === actorId) return { state };
      const { state: after, cards } = drawCards({ ...state, exposedId: null }, victimId, CAUGHT_CARDS);
      const catches = { ...state.catches, [actorId]: (state.catches[actorId] ?? 0) + 1 };
      const event: NewEvent = { type: 'catch', playerId: actorId, victimId, count: cards.length };
      return {
        state: withEvent({ ...after, catches }, event, now),
        sfx: 'swordClash',
        voiceClip: 'lastcard_caught',
      };
    }
  }
}

const TURN_ACTIONS: readonly string[] = ['play', 'draw', 'keep', 'call', 'catch'];
const isTurnAction = (action: LastcardAction): action is Extract<LastcardAction, { turn: number }> =>
  TURN_ACTIONS.includes(action.type);

/** The next deal starts as soon as everybody who is here has seen enough. */
function markReady(
  state: LastcardState,
  actorId: string,
  deal: number,
  seats: readonly PlayerSeat[],
  now: number,
): GameStep<LastcardState> {
  const { countedMs, totalMs } = lastcardCountTimeline(state.seatOrder.length);
  const counted = now >= (state.phaseDeadline ?? 0) - totalMs + countedMs;
  if (state.phase !== 'deal_end' || deal !== state.deal || !counted) return { state };
  if (state.readyIds.includes(actorId)) return { state };
  const readyIds = [...state.readyIds, actorId];
  const waiting = seats.some((s) => !s.isBot && !s.botTakeover && s.connected && !readyIds.includes(s.id));
  return waiting ? { state: { ...state, readyIds } } : afterCount(state, now);
}

function comeBack(state: LastcardState, actorId: string): LastcardState {
  if (!state.misses[actorId]) return state;
  const next = { ...state, misses: { ...state.misses, [actorId]: 0 } };
  if (state.phase !== 'play' || state.currentPlayerId !== actorId) return next;
  return { ...next, phaseDeadline: state.turnStartedAt + turnMs(next, actorId) };
}

export const lastcardGame: GameDefinition<
  LastcardState,
  LastcardOptions,
  LastcardPublicState,
  LastcardPrivateState,
  LastcardAction
> = {
  id: 'lastcard',
  minPlayers: 2,
  maxPlayers: 10,
  defaultOptions: { deals: 3, stacking: true, jumpIn: false, swaps: false },

  createInitialState(seats, rawOptions) {
    const seatOrder = seats.map((s) => s.id);
    const now = Date.now();
    const table: LastcardState = {
      options: { ...this.defaultOptions, ...rawOptions },
      phase: 'deal',
      deal: 0,
      seatOrder,
      direction: 1,
      currentPlayerId: null,
      turn: 0,
      turnStartedAt: now,
      hands: {},
      drawPile: [],
      pile: [],
      color: 'red',
      debt: null,
      drawn: null,
      exposedId: null,
      closesAt: 0,
      closed: false,
      passes: 0,
      misses: {},
      events: [],
      eventCount: 0,
      totals: Object.fromEntries(seatOrder.map((id) => [id, 0])),
      result: null,
      readyIds: [],
      rankings: null,
      worstHit: null,
      catches: {},
    };
    return { ...startDeal(table, seatOrder[randomInt(seatOrder.length)], now), voiceClip: 'lastcard_start' };
  },

  applyAction(state, actorId, action, seats) {
    if (!state.seatOrder.includes(actorId)) return { state };
    const now = Date.now();
    if (action.type === 'back') return { state: comeBack(state, actorId) };
    if (action.type === 'ready') return markReady(state, actorId, action.deal, seats, now);
    if (!isTurnAction(action) || state.phase !== 'play' || action.turn !== state.turn) return { state };
    const step = takeTurn(state, actorId, action, now);
    return step.state === state ? step : { ...step, state: comeBack(step.state, actorId) };
  },

  onTick(state, now, seats) {
    if (!state.phaseDeadline) return null;
    if (now >= state.phaseDeadline) return advance(state, now);
    if (state.phase !== 'play' || now < state.turnStartedAt + OFFLINE_TURN_MS) return null;
    const seat = seats.find((s) => s.id === state.currentPlayerId);
    const gone = seat && !seat.connected && !seat.isBot && !seat.botTakeover;
    return gone ? advance(state, now) : null;
  },

  forceSkipCurrent(state) {
    return advance(state, Date.now());
  },

  shiftDeadlines(state, deltaMs) {
    return {
      ...state,
      phaseDeadline: state.phaseDeadline && state.phaseDeadline + deltaMs,
      turnStartedAt: state.turnStartedAt + deltaMs,
      closesAt: state.closesAt + deltaMs,
      events: state.events.map((e) => ({ ...e, at: e.at + deltaMs })),
    };
  },

  projectPublic(state) {
    return {
      phase: state.phase,
      options: state.options,
      deal: state.deal,
      seatOrder: state.seatOrder,
      direction: state.direction,
      currentPlayerId: state.currentPlayerId,
      turn: state.turn,
      top: topOf(state),
      color: state.color,
      pile: state.pile.slice(-PILE_SHOWN, -1),
      drawPile: state.drawPile.length,
      counts: Object.fromEntries(state.seatOrder.map((id) => [id, state.hands[id].length])),
      debt: state.debt,
      deciding: state.drawn !== null,
      exposedId: state.exposedId,
      closed: state.closed,
      idleIds: state.seatOrder.filter((id) => state.misses[id] > 0),
      events: state.events,
      totals: state.totals,
      result: state.result,
      readyIds: state.readyIds,
      rankings: state.rankings,
      worstHit: state.worstHit,
      catches: state.catches,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    return {
      playerId,
      hand: lastcardSorted(state.hands[playerId] ?? []),
      drawn: state.currentPlayerId === playerId ? state.drawn : null,
    };
  },

  botPaceMs: () => [0, 0],

  computeBotAction(state, botId) {
    if (state.phase !== 'play') return null;
    const { turn } = state;
    const know = {
      seatId: botId,
      table: this.projectPublic(state),
      hand: state.hands[botId],
      drawn: state.currentPlayerId === botId ? state.drawn : null,
    };
    const reflex = lastcardReflex(know, Date.now() - state.turnStartedAt);
    if (reflex === 'wait') return null;
    if (reflex) return { ...reflex, turn };
    return state.currentPlayerId === botId ? { ...chooseLastcardMove(know), turn } : null;
  },
};
