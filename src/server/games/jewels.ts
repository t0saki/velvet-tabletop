import {
  JEWELS_CARDS,
  JEWELS_COLORS,
  JEWELS_GUEST_IDS,
  JEWELS_GUEST_POINTS,
  JEWELS_LAST_ROUND,
  JEWELS_LEVELS,
  JEWELS_MAX_RESERVED,
  JEWELS_SHOP_WIDTH,
  JEWELS_TOKENS,
  canTakeGems,
  countTokens,
  discountsOf,
  emptyPurse,
  guestIsPleased,
  mustPass,
  quoteFor,
  surplusTokens,
  type JewelsAction,
  type JewelsColor,
  type JewelsGoal,
  type JewelsGuestId,
  type JewelsLevel,
  type JewelsMove,
  type JewelsOptions,
  type JewelsPhase,
  type JewelsPlayerPublic,
  type JewelsPrivateState,
  type JewelsPublicState,
  type JewelsPurse,
  type JewelsRanking,
  type JewelsToken,
} from '../../shared/types/jewels.js';
import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import { chooseGuest, chooseJewelsMove, usefulGems } from '../data/jewelsBots.js';
import { randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const GUEST_CHOICE_MS = 15_000;
/** For players who missed their last turn, until they show up again. */
const IDLE_TURN_MS = 10_000;
/** The purchase flies to its owner first, then the guest is shown. */
const VISIT_MS = 3_600;
const LAST_CALL_MS = 3_600;
/** Long enough to see the last purchase arrive before the results come up. */
const CLOSING_MS = 4_000;
const MOVES_KEPT = 12;

/**
 * Gems per colour, and gold, by number of players: enough that in most turns three colours are
 * there to choose from.
 */
const BANK: Record<number, readonly [gems: number, gold: number]> = {
  2: [4, 5],
  3: [5, 5],
  4: [7, 5],
  5: [8, 6],
  6: [9, 6],
};

interface ReservedCard {
  cardId: number;
  /** Drawn from the deck, so nobody else knows it. */
  unseen: boolean;
}

interface JewelsPlayer {
  tokens: JewelsPurse;
  cards: number[];
  reserved: ReservedCard[];
  guests: JewelsGuestId[];
}

export interface JewelsState {
  options: JewelsOptions;
  target: number;
  phase: JewelsPhase;
  round: number;
  turn: number;
  /** In turn order; the first one started. */
  order: string[];
  currentPlayerId: string | null;
  players: Record<string, JewelsPlayer>;
  bank: JewelsPurse;
  shop: Record<JewelsLevel, (number | null)[]>;
  decks: Record<JewelsLevel, number[]>;
  guests: JewelsGuestId[];
  guestChoice: JewelsGuestId[];
  goals: Record<string, JewelsGoal>;
  moves: JewelsMove[];
  lastRound: boolean;
  idleIds: string[];
  rankings: JewelsRanking[] | null;
  /** When the current decision began: AI players pace themselves by it. */
  turnStartedAt: number;
  phaseDeadline?: number;
}

const REFUSED = {
  notYourTurn: { zh: '还没轮到你', en: 'It is not your turn' },
  noSuchMove: { zh: '这一步走不了', en: 'That move is not possible' },
  wrongGems: { zh: '这几颗不能一起拿', en: 'You cannot take these gems together' },
  tooMany: { zh: '最多留 10 颗，先选好还回哪几颗', en: 'You may keep 10. Choose which ones to give back' },
  cardGone: { zh: '这张牌已经不在了', en: 'That card is gone' },
  handFull: { zh: '最多预订 3 张', en: 'You can reserve 3 cards at most' },
  tooDear: { zh: '宝石还不够', en: 'You do not have enough gems' },
  notStuck: { zh: '你还有别的可做，不能跳过', en: 'There is still something you can do' },
  noSuchGuest: { zh: '这位客人不能选', en: 'You cannot choose that guest' },
} satisfies Record<string, LocalizedText>;

type NewMove = Pick<JewelsMove, 'playerId' | 'kind'> & Partial<JewelsMove>;

const scoreOf = ({ cards, guests }: Pick<JewelsPlayer, 'cards' | 'guests'>) =>
  cards.reduce((sum, id) => sum + JEWELS_CARDS[id].points, 0) + guests.length * JEWELS_GUEST_POINTS;

const targetFor = (players: number, option: number) => option || (players >= 5 ? 13 : 15);

const viewOf = (state: JewelsState, playerId: string): JewelsPlayerPublic => {
  const { tokens, cards, reserved, guests } = state.players[playerId];
  const showAll = state.phase === 'game_over';
  return {
    playerId,
    tokens,
    cards,
    reserved: reserved.map(({ cardId, unseen }) => ({
      level: JEWELS_CARDS[cardId].level,
      cardId: unseen && !showAll ? null : cardId,
    })),
    guests,
    discounts: discountsOf(cards),
    points: scoreOf({ cards, guests }),
  };
};

const shelvesOf = ({ bank, shop, decks }: JewelsState) => ({
  bank,
  shop,
  deckLeft: { 1: decks[1].length, 2: decks[2].length, 3: decks[3].length },
});

const reservedIds = (state: JewelsState, playerId: string) =>
  state.players[playerId].reserved.map((r) => r.cardId);

const findInShop = (state: JewelsState, cardId: unknown) => {
  for (const level of JEWELS_LEVELS) {
    const slot = state.shop[level].findIndex((id) => id !== null && id === cardId);
    if (slot >= 0) return { level, slot, cardId: state.shop[level][slot] as number };
  }
  return null;
};

function movePurse(purse: JewelsPurse, add: readonly JewelsToken[], remove: readonly JewelsToken[]): JewelsPurse {
  const next = { ...purse };
  for (const token of add) next[token] += 1;
  for (const token of remove) next[token] -= 1;
  return next;
}

const listTokens = (purse: JewelsPurse): JewelsToken[] =>
  JEWELS_TOKENS.flatMap((token) => new Array<JewelsToken>(purse[token]).fill(token));

// ------------------------------------------------------------------ the course of a turn

function beginTurn(state: JewelsState, playerId: string, now: number): JewelsState {
  const ms = state.idleIds.includes(playerId) ? IDLE_TURN_MS : state.options.turnSeconds * 1_000;
  return {
    ...state,
    phase: 'turn',
    turn: state.turn + 1,
    currentPlayerId: playerId,
    guestChoice: [],
    turnStartedAt: now,
    phaseDeadline: now + ms,
  };
}

function withoutGoal(state: JewelsState, playerId: string): JewelsState['goals'] {
  const { [playerId]: _goal, ...others } = state.goals;
  return others;
}

/** Books a move: tokens change hands, the log grows, and whoever moved by themselves is back. */
function record(state: JewelsState, move: NewMove): JewelsState {
  const { playerId, gained = [], returned = [], timedOut = false } = move;
  const player = state.players[playerId];
  const goal = state.goals[playerId];
  return {
    ...state,
    // Whoever has moved since has read that the goal is gone.
    goals: goal?.takenBy ? withoutGoal(state, playerId) : state.goals,
    bank: movePurse(state.bank, returned, gained),
    players: {
      ...state.players,
      [playerId]: { ...player, tokens: movePurse(player.tokens, gained, returned) },
    },
    idleIds: timedOut
      ? [...new Set([...state.idleIds, playerId])]
      : state.idleIds.filter((id) => id !== playerId),
    moves: [
      ...state.moves,
      { cardId: null, level: null, slot: null, ...move, turn: state.turn, gained, returned, timedOut, guestId: null },
    ].slice(-MOVES_KEPT),
  };
}

/**
 * Refills the place a card was taken from, and tells whoever was saving for it. Large tables use up
 * the first deck; the next one then fills its row, so there is always enough to buy.
 */
function takeFromShop(state: JewelsState, playerId: string, level: JewelsLevel, slot: number): JewelsState {
  const taken = state.shop[level][slot];
  const from = JEWELS_LEVELS.find((l) => l >= level && state.decks[l].length > 0) ?? level;
  const [next = null, ...rest] = state.decks[from];
  return {
    ...state,
    shop: { ...state.shop, [level]: state.shop[level].map((id, i) => (i === slot ? next : id)) },
    decks: { ...state.decks, [from]: rest },
    goals: Object.fromEntries(
      Object.entries(state.goals).map(([id, goal]) => [
        id,
        goal.cardId === taken && id !== playerId ? { ...goal, takenBy: playerId } : goal,
      ]),
    ),
  };
}

function afterMove(state: JewelsState, playerId: string, now: number): GameStep<JewelsState> {
  const discounts = discountsOf(state.players[playerId].cards);
  const pleased = state.guests.filter((id) => guestIsPleased(id, discounts));
  if (pleased.length === 0) return endTurn(state, now);
  if (pleased.length === 1) return welcome(state, pleased[0], now);
  return {
    state: {
      ...state,
      phase: 'guest',
      guestChoice: pleased,
      turnStartedAt: now,
      phaseDeadline: now + (state.idleIds.includes(playerId) ? IDLE_TURN_MS : GUEST_CHOICE_MS),
    },
  };
}

function welcome(state: JewelsState, guestId: JewelsGuestId, now: number): GameStep<JewelsState> {
  const playerId = state.currentPlayerId!;
  const player = state.players[playerId];
  const visited: JewelsState = {
    ...state,
    guests: state.guests.filter((id) => id !== guestId),
    players: { ...state.players, [playerId]: { ...player, guests: [...player.guests, guestId] } },
    moves: state.moves.map((m) => (m.turn === state.turn ? { ...m, guestId } : m)),
  };
  return {
    state: { ...visited, phase: 'visit', guestChoice: [], phaseDeadline: now + VISIT_MS },
    sfx: 'revealDrum',
    voiceClip: 'jewels_guest',
  };
}

function endTurn(state: JewelsState, now: number): GameStep<JewelsState> {
  const playerId = state.currentPlayerId!;
  const others = state.order.indexOf(playerId) + 1 < state.order.length;
  const reached = scoreOf(state.players[playerId]) >= state.target;
  if (reached && !state.lastRound && others) {
    return {
      state: { ...state, phase: 'last_call', lastRound: true, guestChoice: [], phaseDeadline: now + LAST_CALL_MS },
      sfx: 'gavelBang',
      voiceClip: 'jewels_last_round',
    };
  }
  return { state: nextTurn({ ...state, lastRound: state.lastRound || reached }, now) };
}

/** On to the next player, the next round, or the end. */
function nextTurn(state: JewelsState, now: number): JewelsState {
  const next = state.order[state.order.indexOf(state.currentPlayerId!) + 1];
  if (next) return beginTurn(state, next, now);
  if (state.lastRound) {
    return { ...state, phase: 'closing', currentPlayerId: null, guestChoice: [], phaseDeadline: now + CLOSING_MS };
  }
  const round = state.round + 1;
  return beginTurn({ ...state, round, lastRound: round >= JEWELS_LAST_ROUND }, state.order[0], now);
}

/** 3, 2, 1 for a full table; fewer players share out fewer points. */
function pointsFor(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : players >= 3 ? [2, 1] : [1];
  return podium[place - 1] ?? 0;
}

function finishMatch(state: JewelsState): GameStep<JewelsState> {
  const results = state.order.map((playerId) => {
    const player = state.players[playerId];
    return { playerId, score: scoreOf(player), cards: player.cards.length };
  });
  const beats = (a: (typeof results)[number], b: (typeof results)[number]) =>
    a.score > b.score || (a.score === b.score && a.cards < b.cards);
  const rankings = results
    .map((mine) => {
      const place = results.filter((other) => beats(other, mine)).length + 1;
      return { ...mine, place, points: pointsFor(place, results.length) };
    })
    .sort((a, b) => a.place - b.place);
  return {
    state: { ...state, phase: 'game_over', rankings, phaseDeadline: undefined },
    sfx: 'victoryFanfare',
    voiceClip: 'jewels_winner',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

// ------------------------------------------------------------------ the moves

type TurnAction = Extract<JewelsAction, { turn: number }>;
type Checked = { error: LocalizedText } | GameStep<JewelsState>;

const isListOf = <T>(value: unknown, allowed: readonly T[]): value is T[] =>
  Array.isArray(value) && value.length <= allowed.length && value.every((v) => allowed.includes(v));

/** Whether exactly the surplus is given back, out of what the player holds after gaining. */
function givesBackRightly(tokens: JewelsPurse, gained: readonly JewelsToken[], giveBack: unknown): giveBack is JewelsToken[] {
  if (!isListOf(giveBack, JEWELS_TOKENS)) return false;
  if (giveBack.length !== surplusTokens(countTokens(tokens), gained.length)) return false;
  const left = movePurse(tokens, gained, giveBack);
  return JEWELS_TOKENS.every((token) => left[token] >= 0);
}

function takeGems(state: JewelsState, playerId: string, gems: unknown, giveBack: unknown, now: number): Checked {
  if (!isListOf<JewelsColor>(gems, JEWELS_COLORS) || !canTakeGems(state.bank, gems)) return { error: REFUSED.wrongGems };
  if (!givesBackRightly(state.players[playerId].tokens, gems, giveBack)) return { error: REFUSED.tooMany };
  const next = record(state, { playerId, kind: 'take', gained: gems, returned: giveBack });
  return { sfx: 'chipClink', ...afterMove(next, playerId, now) };
}

function reserveCard(
  state: JewelsState,
  playerId: string,
  source: { cardId: unknown } | { level: unknown },
  giveBack: unknown,
  now: number,
): Checked {
  const player = state.players[playerId];
  if (player.reserved.length >= JEWELS_MAX_RESERVED) return { error: REFUSED.handFull };
  const gained: JewelsToken[] = state.bank.gold > 0 ? ['gold'] : [];
  if (!givesBackRightly(player.tokens, gained, giveBack)) return { error: REFUSED.tooMany };

  let next: JewelsState;
  let card: ReservedCard;
  let move: Pick<JewelsMove, 'cardId' | 'level' | 'slot'>;
  if ('cardId' in source) {
    const found = findInShop(state, source.cardId);
    if (!found) return { error: REFUSED.cardGone };
    next = takeFromShop(state, playerId, found.level, found.slot);
    card = { cardId: found.cardId, unseen: false };
    move = found;
  } else {
    const level = JEWELS_LEVELS.find((l) => l === source.level);
    if (!level) return { error: REFUSED.noSuchMove };
    const [top, ...rest] = state.decks[level];
    if (top === undefined) return { error: REFUSED.cardGone };
    next = { ...state, decks: { ...state.decks, [level]: rest } };
    card = { cardId: top, unseen: true };
    move = { cardId: null, level, slot: null };
  }
  next = {
    ...next,
    players: { ...next.players, [playerId]: { ...player, reserved: [...player.reserved, card] } },
  };
  next = record(next, { playerId, kind: 'reserve', gained, returned: giveBack, ...move });
  return { sfx: 'cardSlide', ...afterMove(next, playerId, now) };
}

function buyCard(state: JewelsState, playerId: string, cardId: unknown, now: number): Checked {
  const player = state.players[playerId];
  const inShop = findInShop(state, cardId);
  const inHand = player.reserved.find((r) => r.cardId === cardId);
  const id = inShop?.cardId ?? inHand?.cardId;
  if (id === undefined) return { error: REFUSED.cardGone };
  const card = JEWELS_CARDS[id];
  const { pay, short } = quoteFor(card, viewOf(state, playerId));
  if (short > 0) return { error: REFUSED.tooDear };

  let next: JewelsState = {
    ...state,
    goals: state.goals[playerId]?.cardId === id ? withoutGoal(state, playerId) : state.goals,
    players: {
      ...state.players,
      [playerId]: {
        ...player,
        cards: [...player.cards, id],
        reserved: player.reserved.filter((r) => r.cardId !== id),
      },
    },
  };
  if (inShop) next = takeFromShop(next, playerId, inShop.level, inShop.slot);
  next = record(next, {
    playerId,
    kind: 'buy',
    returned: listTokens(pay),
    cardId: id,
    level: inShop?.level ?? card.level,
    slot: inShop?.slot ?? null,
  });
  return { sfx: card.points > 0 ? 'cashRegister' : 'cardFlip', ...afterMove(next, playerId, now) };
}

function pass(state: JewelsState, playerId: string, now: number, timedOut = false): GameStep<JewelsState> {
  return afterMove(record(state, { playerId, kind: 'pass', timedOut }), playerId, now);
}

function playTurn(state: JewelsState, playerId: string, action: TurnAction, now: number): Checked {
  if (state.phase === 'guest') {
    // Anything else is the second tap on the button that brought the guests here.
    if (action.type !== 'welcome') return { state };
    const guestId = state.guestChoice.find((id) => id === action.guestId);
    return guestId ? welcome(state, guestId, now) : { error: REFUSED.noSuchGuest };
  }
  switch (action.type) {
    case 'take':
      return takeGems(state, playerId, action.gems, action.giveBack, now);
    case 'reserve':
      return reserveCard(state, playerId, { cardId: action.cardId }, action.giveBack, now);
    case 'draw':
      return reserveCard(state, playerId, { level: action.level }, action.giveBack, now);
    case 'buy':
      return buyCard(state, playerId, action.cardId, now);
    case 'pass':
      return mustPass(shelvesOf(state), viewOf(state, playerId), reservedIds(state, playerId))
        ? pass(state, playerId, now)
        : { error: REFUSED.notStuck };
    case 'welcome':
      return { error: REFUSED.noSuchMove };
  }
}

/** Helps someone who was a little slow once. Whoever stays away is passed over, buying nothing. */
function playForAbsent(state: JewelsState, now: number): GameStep<JewelsState> {
  const playerId = state.currentPlayerId;
  if (!playerId) return { state };
  const goal = state.goals[playerId];
  const gems = state.idleIds.includes(playerId)
    ? []
    : usefulGems(projectPublic(state), playerId, goal && !goal.takenBy ? JEWELS_CARDS[goal.cardId] : null);
  if (gems.length === 0) return pass(state, playerId, now, true);
  const next = record(state, { playerId, kind: 'take', gained: gems, timedOut: true });
  return { sfx: 'chipClink', ...afterMove(next, playerId, now) };
}

function advance(state: JewelsState, now: number): GameStep<JewelsState> {
  switch (state.phase) {
    case 'turn':
      return playForAbsent(state, now);
    case 'guest':
      return welcome(state, state.guestChoice[0], now);
    case 'visit':
      return endTurn(state, now);
    case 'last_call':
      return { state: nextTurn(state, now) };
    case 'closing':
      return finishMatch(state);
    case 'game_over':
      return { state };
  }
}

/** Somebody who missed a turn is at the table again and gets their full time. */
function wakeUp(state: JewelsState, playerId: string, now: number): JewelsState {
  if (!state.idleIds.includes(playerId)) return state;
  const awake = { ...state, idleIds: state.idleIds.filter((id) => id !== playerId) };
  return state.phase === 'turn' && state.currentPlayerId === playerId
    ? { ...awake, phaseDeadline: now + state.options.turnSeconds * 1_000 }
    : awake;
}

function setGoal(state: JewelsState, playerId: string, cardId: unknown): GameStepResult<JewelsState> {
  if (cardId === null) return { state: { ...state, goals: withoutGoal(state, playerId) } };
  const known = findInShop(state, cardId)?.cardId ?? reservedIds(state, playerId).find((id) => id === cardId);
  if (known === undefined) return { state, error: REFUSED.cardGone };
  return { state: { ...state, goals: { ...state.goals, [playerId]: { cardId: known, takenBy: null } } } };
}

function projectPublic(state: JewelsState): JewelsPublicState {
  return {
    phase: state.phase,
    target: state.target,
    round: state.round,
    turn: state.turn,
    currentPlayerId: state.currentPlayerId,
    ...shelvesOf(state),
    guests: state.guests,
    guestChoice: state.guestChoice,
    players: state.order.map((id) => viewOf(state, id)),
    moves: state.moves,
    lastRound: state.lastRound,
    idleIds: state.idleIds,
    rankings: state.rankings,
    phaseDeadline: state.phaseDeadline,
  };
}

/**
 * Turns pass without a change of phase, so an AI has to wait here for the table to see the last
 * move. The time varies with the turn only. Without people at the table it only has to be watchable.
 */
function thinkingMs({ turn, phase, order }: JewelsState, seats: readonly PlayerSeat[]): number {
  if (phase === 'guest') return 1_800;
  const peoplePlay = seats.some((s) => !s.isBot && !s.botTakeover && order.includes(s.id));
  return peoplePlay ? 2_200 + ((turn * 737) % 1_400) : 1_200;
}

export const jewelsGame: GameDefinition<
  JewelsState,
  JewelsOptions,
  JewelsPublicState,
  JewelsPrivateState,
  JewelsAction
> = {
  id: 'jewels',
  minPlayers: 2,
  maxPlayers: 6,
  defaultOptions: { target: 0, turnSeconds: 40 },

  createInitialState(seats, rawOptions) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const ids = seats.map((s) => s.id);
    const starter = randomInt(ids.length);
    const order = [...ids.slice(starter), ...ids.slice(0, starter)];
    const [gems, gold] = BANK[order.length];
    const deal = (level: JewelsLevel) => {
      const deck = shuffle(JEWELS_CARDS.filter((c) => c.level === level).map((c) => c.id));
      return { open: deck.slice(0, JEWELS_SHOP_WIDTH), deck: deck.slice(JEWELS_SHOP_WIDTH) };
    };
    const [first, second, third] = JEWELS_LEVELS.map(deal);
    const table: JewelsState = {
      options,
      target: targetFor(order.length, options.target),
      phase: 'turn',
      round: 1,
      turn: 0,
      order,
      currentPlayerId: null,
      players: Object.fromEntries(
        order.map((id) => [id, { tokens: emptyPurse(), cards: [], reserved: [], guests: [] }]),
      ),
      bank: { ruby: gems, sapphire: gems, emerald: gems, pearl: gems, onyx: gems, gold },
      shop: { 1: first.open, 2: second.open, 3: third.open },
      decks: { 1: first.deck, 2: second.deck, 3: third.deck },
      guests: shuffle(JEWELS_GUEST_IDS).slice(0, order.length + 1),
      guestChoice: [],
      goals: {},
      moves: [],
      lastRound: false,
      idleIds: [],
      rankings: null,
      turnStartedAt: 0,
    };
    return { state: beginTurn(table, order[0], Date.now()), sfx: 'cardSlide', voiceClip: 'jewels_open' };
  },

  applyAction(state, actorId, action) {
    const now = Date.now();
    if (!state.players[actorId] || state.phase === 'closing' || state.phase === 'game_over') return { state };
    switch (action.type) {
      case 'back':
        return { state: wakeUp(state, actorId, now) };
      case 'goal':
        return setGoal(wakeUp(state, actorId, now), actorId, action.cardId);
      case 'take':
      case 'reserve':
      case 'draw':
      case 'buy':
      case 'pass':
      case 'welcome':
        break;
      default:
        return { state };
    }
    // The table is looking at a guest or at the last call: whoever taps now was only a little late.
    if (state.phase === 'visit' || state.phase === 'last_call') return { state };
    if (typeof action.turn === 'number' && action.turn < state.turn) return { state };
    if (actorId !== state.currentPlayerId) return { state, error: REFUSED.notYourTurn };
    if (action.turn !== state.turn) return { state, error: REFUSED.noSuchMove };
    const result = playTurn(state, actorId, action, now);
    return 'error' in result ? { state, error: result.error } : result;
  },

  onTick(state, now) {
    if (!state.phaseDeadline || now < state.phaseDeadline) return null;
    return advance(state, now);
  },

  forceSkipCurrent(state) {
    return advance(state, Date.now());
  },

  shiftDeadlines(state, deltaMs) {
    return {
      ...state,
      turnStartedAt: state.turnStartedAt + deltaMs,
      phaseDeadline: state.phaseDeadline && state.phaseDeadline + deltaMs,
    };
  },

  projectPublic,

  projectPrivate(state, playerId) {
    return {
      playerId,
      reserved: reservedIds(state, playerId),
      goal: state.goals[playerId] ?? null,
    };
  },

  computeBotAction(state, botId, seats) {
    if (state.currentPlayerId !== botId || (state.phase !== 'turn' && state.phase !== 'guest')) return null;
    if (Date.now() < state.turnStartedAt + thinkingMs(state, seats)) return null;
    const know = { seatId: botId, table: projectPublic(state), reserved: reservedIds(state, botId) };
    const { turn } = state;
    return state.phase === 'guest'
      ? { type: 'welcome', turn, guestId: chooseGuest(know) }
      : { ...chooseJewelsMove(know), turn };
  },
};
