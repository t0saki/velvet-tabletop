import {
  INTRIGUE_COPIES,
  INTRIGUE_HAND,
  INTRIGUE_MOVES,
  INTRIGUE_MUST_BANISH,
  INTRIGUE_PROOF_MS,
  INTRIGUE_ROLES,
  INTRIGUE_START_COINS,
  claimedRole,
  intrigueCanBet,
  intrigueObstacle,
  intriguePointsFor,
  intrigueTargets,
  type IntrigueAction,
  type IntrigueLossReason,
  type IntrigueMove,
  type IntrigueOptions,
  type IntriguePhase,
  type IntriguePlay,
  type IntriguePlayer,
  type IntriguePrivateState,
  type IntriguePublicState,
  type IntrigueRanking,
  type IntrigueRole,
  type IntrigueWindow,
} from '../../shared/types/intrigue.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { chooseIntrigueAction } from '../data/intrigueBots.js';
import { randomInt, shuffle } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

const PEEK_MS = 25_000;
const SUSPENSE_MS = 1_900;
const LOSE_MS = 15_000;
const CARD_LOST_MS = 2_800;
const EXCHANGE_MS = 25_000;
const OUTCOME_MS = 2_200;
const LOG_TURNS = 8;

/** A player with everything only they, or only the server, may know. */
interface Courtier extends Omit<IntriguePlayer, 'cards'> {
  hand: IntrigueRole[];
  claimCount: number;
  lies: number;
}

export interface IntrigueState {
  options: IntrigueOptions;
  phase: IntriguePhase;
  seatOrder: string[];
  /** Seats that AI played from the start. */
  aiIds: string[];
  players: Record<string, Courtier>;
  deck: IntrigueRole[];
  /** What the envoy drew and has not chosen from yet. */
  drawn: IntrigueRole[];
  turn: number;
  step: number;
  currentPlayerId: string;
  readyIds: string[];
  play: IntriguePlay | null;
  window: IntrigueWindow | null;
  losing: { playerId: string; reason: IntrigueLossReason } | null;
  log: IntriguePlay[];
  rankings: IntrigueRanking[] | null;
  phaseDeadline?: number;
}

type Step = GameStep<IntrigueState>;
type StepResult = GameStepResult<IntrigueState>;

const REFUSED = {
  notYourTurn: { zh: '还没轮到你', en: 'It is not your turn' },
  notAsked: { zh: '现在不用你决定', en: 'There is nothing for you to decide right now' },
  noSuchMove: { zh: '没有这个行动', en: 'There is no such move' },
  tooPoor: { zh: '金币不够', en: 'You do not have enough coins' },
  mustBanish: { zh: '满 10 枚金币，必须放逐一个人', en: 'With 10 coins or more you have to banish somebody' },
  noTarget: { zh: '选一个还在场的人', en: 'Pick somebody who is still in' },
  noChallenge: { zh: '这一步不能质疑', en: 'This cannot be challenged' },
  noBlock: { zh: '你现在不能这样阻拦', en: 'You cannot block this way now' },
  noSuchCard: { zh: '没有这张牌', en: 'There is no such card' },
  keepExactly: { zh: '要留下和原来一样多的牌', en: 'Keep exactly as many cards as you had' },
  noBet: { zh: '你现在不能押', en: 'You cannot bet now' },
} satisfies Record<string, LocalizedText>;

const OBSTACLE_TEXT = {
  must_banish: REFUSED.mustBanish,
  too_poor: REFUSED.tooPoor,
  no_target: REFUSED.noTarget,
} as const;

// ------------------------------------------------------------------ reading the table

const toPublicPlayer = ({ coins, hand, open, claims, place, bet }: Courtier): IntriguePlayer => ({
  coins,
  cards: hand.length,
  open,
  claims,
  ...(place !== undefined && { place }),
  ...(bet && { bet }),
});

const publicTable = (state: IntrigueState) => ({
  seatOrder: state.seatOrder,
  players: Object.fromEntries(state.seatOrder.map((id) => [id, toPublicPlayer(state.players[id])])),
});

const livingIds = (state: IntrigueState) =>
  state.seatOrder.filter((id) => state.players[id].hand.length > 0);

/** The players still in, in turn order, starting after `id`. */
function livingAfter(state: IntrigueState, id: string): string[] {
  const at = state.seatOrder.indexOf(id) + 1;
  return [...state.seatOrder.slice(at), ...state.seatOrder.slice(0, at)].filter(
    (p) => state.players[p].hand.length > 0,
  );
}

const handsOf = (state: IntrigueState) =>
  Object.fromEntries(state.seatOrder.map((id) => [id, state.players[id].hand]));

/** The turn that is going on. Every phase after a move has one. */
function playOf(state: IntrigueState): IntriguePlay {
  if (!state.play) throw new Error(`no play in ${state.phase}`);
  return state.play;
}

// ------------------------------------------------------------------ small changes

const withPlayer = (state: IntrigueState, id: string, patch: Partial<Courtier>): IntrigueState => ({
  ...state,
  players: { ...state.players, [id]: { ...state.players[id], ...patch } },
});

const withPlay = (state: IntrigueState, patch: Partial<IntriguePlay>): IntrigueState => ({
  ...state,
  play: { ...playOf(state), ...patch },
});

const addCoins = (state: IntrigueState, id: string, amount: number) =>
  withPlayer(state, id, { coins: state.players[id].coins + amount });

function enter(
  state: IntrigueState,
  phase: IntriguePhase,
  ms: number,
  now: number,
  patch: Partial<IntrigueState> = {},
): IntrigueState {
  return {
    ...state,
    window: null,
    losing: null,
    ...patch,
    phase,
    step: state.step + 1,
    phaseDeadline: now + ms,
  };
}

function recordClaim(state: IntrigueState, id: string, role: IntrigueRole): IntrigueState {
  const { claims, claimCount, lies, hand } = state.players[id];
  // Caught without this card and no new one since: saying it again does not make it any truer.
  const exposed = claims.some((c) => c.role === role && c.exposed);
  return withPlayer(state, id, {
    claims: [...claims.filter((c) => c.role !== role), { role, exposed }],
    claimCount: claimCount + 1,
    lies: lies + (hand.includes(role) ? 0 : 1),
  });
}

// ------------------------------------------------------------------ the course of a turn

function nextTurn(state: IntrigueState, now: number): Step {
  const { play } = state;
  return {
    state: enter(state, 'turn', state.options.turnSeconds * 1_000, now, {
      turn: state.turn + 1,
      currentPlayerId: play ? livingAfter(state, play.actorId)[0] : state.currentPlayerId,
      play: null,
      log: play ? [...state.log, play].slice(-LOG_TURNS) : state.log,
    }),
  };
}

function makeMove(
  state: IntrigueState,
  move: IntrigueMove,
  targetId: string | undefined,
  now: number,
  timedOut?: boolean,
): Step {
  const actorId = state.currentPlayerId;
  const role = claimedRole(move);
  const paid: IntrigueState = {
    ...addCoins(state, actorId, -INTRIGUE_MOVES[move].cost),
    play: {
      turn: state.turn,
      actorId,
      move,
      ...(targetId && { targetId }),
      ...(timedOut && { timedOut }),
      challenges: [],
      losses: [],
    },
  };
  if (!role && move !== 'aid') return resolveMove(paid, now);
  return {
    state: askForObjections(role ? recordClaim(paid, actorId, role) : paid, now),
    sfx: 'cardSlide',
  };
}

function askForObjections(state: IntrigueState, now: number): IntrigueState {
  const { actorId, move, targetId } = playOf(state);
  const { blockedBy } = INTRIGUE_MOVES[move];
  const askedIds = livingAfter(state, actorId).filter((id) => id !== actorId);
  return enter(state, 'claim', state.options.objectionSeconds * 1_000, now, {
    window: {
      askedIds,
      passedIds: [],
      mayChallenge: claimedRole(move) !== null,
      mayBlockIds: blockedBy.length === 0 ? [] : targetId ? [targetId] : askedIds,
      blockRoles: blockedBy,
    },
  });
}

/** Nobody objected, or nobody can any more. */
function closeWindow(state: IntrigueState, now: number): Step {
  return state.phase === 'block' ? settle(state, { result: 'blocked' }, now) : resolveMove(state, now);
}

function resolveMove(state: IntrigueState, now: number): Step {
  const { actorId, move, targetId } = playOf(state);
  const { gain } = INTRIGUE_MOVES[move];
  if (move === 'envoy') {
    return {
      state: enter(state, 'exchange', EXCHANGE_MS, now, {
        drawn: state.deck.slice(0, INTRIGUE_HAND),
        deck: state.deck.slice(INTRIGUE_HAND),
      }),
      sfx: 'cardSlide',
    };
  }
  if (!targetId) return settle(addCoins(state, actorId, gain), { result: 'done', coins: gain }, now);

  const target = state.players[targetId];
  if (move === 'thief') {
    const coins = Math.min(gain, target.coins);
    const robbed = addCoins(addCoins(state, targetId, -coins), actorId, coins);
    return settle(robbed, { result: 'done', coins }, now);
  }
  // The target may have gone out over a challenge of their own in this very turn.
  if (target.hand.length === 0) return settle(state, { result: 'done' }, now);
  return demandCard(withPlay(state, { result: 'done' }), targetId, move === 'banish' ? 'banish' : 'assassin', now);
}

function settle(state: IntrigueState, end: Pick<IntriguePlay, 'result' | 'coins'>, now: number): Step {
  return {
    state: enter(withPlay(state, end), 'outcome', OUTCOME_MS, now),
    sfx: end.coins ? 'chipClink' : end.result === 'blocked' ? 'swordClash' : 'cardSlide',
  };
}

// ------------------------------------------------------------------ challenges and lost cards

function challenge(state: IntrigueState, challengerId: string, now: number): Step {
  const { actorId, move, block, challenges } = playOf(state);
  const against =
    state.phase === 'block' && block
      ? { accusedId: block.playerId, role: block.role, on: 'block' as const }
      : { accusedId: actorId, role: claimedRole(move)!, on: 'move' as const };
  return {
    state: enter(
      withPlay(state, { challenges: [...challenges, { challengerId, ...against }] }),
      'challenge',
      SUSPENSE_MS,
      now,
    ),
    sfx: 'revealDrum',
    voiceClip: 'intrigue_challenge',
  };
}

function showProof(state: IntrigueState, now: number): Step {
  const { actorId, move, challenges } = playOf(state);
  const asked = challenges[challenges.length - 1];
  const accused = state.players[asked.accusedId];
  const truthful = accused.hand.includes(asked.role);
  const answered = withPlay(state, { challenges: [...challenges.slice(0, -1), { ...asked, truthful }] });
  if (truthful) {
    return { state: enter(swapShownCard(answered, asked.accusedId, asked.role), 'proof', INTRIGUE_PROOF_MS, now), sfx: 'chipClink' };
  }
  const exposed = withPlayer(answered, asked.accusedId, {
    claims: accused.claims.map((c) => (c.role === asked.role ? { ...c, exposed: true } : c)),
  });
  const next =
    asked.on === 'move'
      ? withPlay(addCoins(exposed, actorId, INTRIGUE_MOVES[move].cost), { result: 'exposed' })
      : exposed;
  return { state: enter(next, 'proof', INTRIGUE_PROOF_MS, now), sfx: 'gavelBang' };
}

/** A card everybody has seen goes back into the deck, and a new one takes its place. */
function swapShownCard(state: IntrigueState, id: string, role: IntrigueRole): IntrigueState {
  const { hand, claims } = state.players[id];
  const [drawn, ...deck] = shuffle([...state.deck, role]);
  const at = hand.indexOf(role);
  return withPlayer({ ...state, deck }, id, {
    hand: hand.map((card, i) => (i === at ? drawn : card)),
    // The new card may be anything, also what they did not have before.
    claims: claims.filter((c) => c.role !== role && !c.exposed),
  });
}

function afterProof(state: IntrigueState, now: number): Step {
  const { challengerId, accusedId, truthful } = playOf(state).challenges.at(-1)!;
  return truthful
    ? demandCard(state, challengerId, 'wrong_challenge', now)
    : demandCard(state, accusedId, 'exposed', now);
}

/** Whoever has two cards chooses; the last card needs no choice. */
function demandCard(state: IntrigueState, playerId: string, reason: IntrigueLossReason, now: number): Step {
  if (state.players[playerId].hand.length === 1) return turnCard(state, { playerId, reason }, 0, now);
  return { state: enter(state, 'lose_card', LOSE_MS, now, { losing: { playerId, reason } }) };
}

function turnCard(
  state: IntrigueState,
  { playerId, reason }: NonNullable<IntrigueState['losing']>,
  card: number,
  now: number,
  timedOut?: boolean,
): Step {
  const { hand, open, claims } = state.players[playerId];
  const role = hand[card];
  const left = hand.filter((_, i) => i !== card);
  const out = left.length === 0;
  const turned = withPlayer(state, playerId, {
    hand: left,
    open: [...open, role],
    claims: claims.filter((c) => c.role !== role),
  });
  const next = withPlay(out ? sendOut(turned, playerId) : turned, {
    losses: [...playOf(state).losses, { playerId, reason, role, out, ...(timedOut && { timedOut }) }],
  });
  const remaining = livingIds(next).length;
  return {
    state: enter(next, 'card_lost', CARD_LOST_MS, now),
    sfx: out ? 'swordClash' : 'cardFlip',
    ...(out && remaining > 1 && { voiceClip: remaining === 2 ? 'intrigue_final_two' : 'intrigue_out' }),
  };
}

function sendOut(state: IntrigueState, playerId: string): IntrigueState {
  const remaining = livingIds(state).length;
  const place = remaining + 1;
  const scores = intriguePointsFor(place, state.seatOrder.length) > 0;
  return withPlayer(state, playerId, {
    coins: 0,
    claims: [],
    place,
    // One round to make up their mind. A match with one player left is over.
    ...(!scores && remaining > 1 && { bet: { lastTurn: state.turn + remaining } }),
  });
}

function afterLoss(state: IntrigueState, now: number): Step {
  if (livingIds(state).length === 1) return finishMatch(state);
  const { challenges, losses, targetId, move } = playOf(state);
  const { reason } = losses[losses.length - 1];
  if (reason === 'assassin' || reason === 'banish') return nextTurn(state, now);
  const { on } = challenges[challenges.length - 1];
  if (reason === 'exposed') return on === 'move' ? nextTurn(state, now) : resolveMove(state, now);
  if (on === 'block') return settle(state, { result: 'blocked' }, now);

  const { blockedBy } = INTRIGUE_MOVES[move];
  if (!targetId || blockedBy.length === 0 || state.players[targetId].hand.length === 0) {
    return resolveMove(state, now);
  }
  return {
    state: enter(state, 'last_word', state.options.objectionSeconds * 1_000, now, {
      window: {
        askedIds: [targetId],
        passedIds: [],
        mayChallenge: false,
        mayBlockIds: [targetId],
        blockRoles: blockedBy,
      },
    }),
  };
}

function finishMatch(state: IntrigueState): Step {
  const [winnerId] = livingIds(state);
  const { seatOrder } = state;
  const rankings = seatOrder
    .map((playerId): IntrigueRanking => {
      const { place = 1, bet, claimCount, lies } = state.players[playerId];
      const points = intriguePointsFor(place, seatOrder.length) + (bet?.onId === winnerId ? 1 : 0);
      return { playerId, place, points, claims: claimCount, lies };
    })
    .sort((a, b) => a.place - b.place);
  return {
    state: {
      ...state,
      phase: 'game_over',
      window: null,
      losing: null,
      rankings,
      phaseDeadline: undefined,
    },
    sfx: 'victoryFanfare',
    voiceClip: 'intrigue_winner',
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points > 0).map((r) => [r.playerId, r.points])),
  };
}

// ------------------------------------------------------------------ the clock

/** Wages, or the banishment the rules ask for: of the richest, then of whoever holds more cards. */
function moveForAbsent(state: IntrigueState, now: number): Step {
  const id = state.currentPlayerId;
  if (state.players[id].coins < INTRIGUE_MUST_BANISH) return makeMove(state, 'wages', undefined, now, true);
  const [richest] = livingAfter(state, id)
    .filter((p) => p !== id)
    .map((playerId) => ({ playerId, coins: state.players[playerId].coins, cards: state.players[playerId].hand.length }))
    .sort((a, b) => b.coins - a.coins || b.cards - a.cards);
  return makeMove(state, 'banish', richest.playerId, now, true);
}

function advance(state: IntrigueState, now: number): Step {
  switch (state.phase) {
    case 'peek':
    case 'outcome':
      return nextTurn(state, now);
    case 'turn':
      return moveForAbsent(state, now);
    case 'claim':
    case 'last_word':
    case 'block':
      return closeWindow(state, now);
    case 'challenge':
      return showProof(state, now);
    case 'proof':
      return afterProof(state, now);
    case 'lose_card':
      return turnCard(state, state.losing!, 0, now, true);
    case 'card_lost':
      return afterLoss(state, now);
    case 'exchange':
      return keepCards(state, state.players[state.currentPlayerId].hand.map((_, i) => i), now);
    case 'game_over':
      return { state };
  }
}

// ------------------------------------------------------------------ what players send

function keepCards(state: IntrigueState, kept: number[], now: number): Step {
  const id = state.currentPlayerId;
  const all = [...state.players[id].hand, ...state.drawn];
  const next = withPlayer(state, id, { hand: kept.map((i) => all[i]), claims: [] });
  const returned = all.filter((_, i) => !kept.includes(i));
  return settle({ ...next, drawn: [], deck: shuffle([...state.deck, ...returned]) }, { result: 'done' }, now);
}

function takeTurn(state: IntrigueState, actorId: string, move: unknown, targetId: unknown, now: number): StepResult {
  if (state.phase !== 'turn' || actorId !== state.currentPlayerId) return { state, error: REFUSED.notYourTurn };
  if (typeof move !== 'string' || !Object.hasOwn(INTRIGUE_MOVES, move)) return { state, error: REFUSED.noSuchMove };
  const chosen = move as IntrigueMove;
  const table = publicTable(state);
  const obstacle = intrigueObstacle(table, actorId, chosen);
  if (obstacle) return { state, error: OBSTACLE_TEXT[obstacle] };
  if (!INTRIGUE_MOVES[chosen].targeted) return makeMove(state, chosen, undefined, now);
  if (typeof targetId !== 'string' || !intrigueTargets(table, actorId, chosen).includes(targetId)) {
    return { state, error: REFUSED.noTarget };
  }
  return makeMove(state, chosen, targetId, now);
}

function object(
  state: IntrigueState,
  actorId: string,
  action: Extract<IntrigueAction, { type: 'pass' | 'challenge' | 'block' }>,
  now: number,
): StepResult {
  const { window } = state;
  if (!window?.askedIds.includes(actorId)) return { state, error: REFUSED.notAsked };
  if (action.type === 'challenge') {
    return window.mayChallenge ? challenge(state, actorId, now) : { state, error: REFUSED.noChallenge };
  }
  if (action.type === 'block') {
    const { role } = action;
    if (!window.mayBlockIds.includes(actorId) || !window.blockRoles.includes(role)) {
      return { state, error: REFUSED.noBlock };
    }
    return startBlock(state, actorId, role, now);
  }
  if (window.passedIds.includes(actorId)) return { state };
  const passed = { ...state, window: { ...window, passedIds: [...window.passedIds, actorId] } };
  return passed.window.passedIds.length < window.askedIds.length ? { state: passed } : closeWindow(passed, now);
}

function startBlock(state: IntrigueState, playerId: string, role: IntrigueRole, now: number): Step {
  const claimed = withPlay(recordClaim(state, playerId, role), { block: { playerId, role } });
  return {
    state: enter(claimed, 'block', state.options.objectionSeconds * 1_000, now, {
      window: {
        askedIds: livingAfter(state, playerId).filter((id) => id !== playerId),
        passedIds: [],
        mayChallenge: true,
        mayBlockIds: [],
        blockRoles: [],
      },
    }),
    sfx: 'swordClash',
  };
}

function loseChosen(state: IntrigueState, actorId: string, card: unknown, now: number): StepResult {
  if (!state.losing || state.losing.playerId !== actorId) return { state, error: REFUSED.notAsked };
  if (!isCardIndex(card, state.players[actorId].hand.length)) return { state, error: REFUSED.noSuchCard };
  return turnCard(state, state.losing, card, now);
}

function keepChosen(state: IntrigueState, actorId: string, cards: unknown, now: number): StepResult {
  if (state.phase !== 'exchange' || actorId !== state.currentPlayerId) return { state, error: REFUSED.notAsked };
  const { length } = state.players[actorId].hand;
  const available = length + state.drawn.length;
  if (!Array.isArray(cards) || cards.length !== length || new Set(cards).size !== length) {
    return { state, error: REFUSED.keepExactly };
  }
  if (!cards.every((card) => isCardIndex(card, available))) return { state, error: REFUSED.noSuchCard };
  return keepCards(state, cards, now);
}

const isCardIndex = (value: unknown, count: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < count;

function markReady(state: IntrigueState, actorId: string, now: number): Step {
  if (state.phase !== 'peek' || state.readyIds.includes(actorId)) return { state };
  const ready = { ...state, readyIds: [...state.readyIds, actorId] };
  return ready.readyIds.length < state.seatOrder.length ? { state: ready } : nextTurn(ready, now);
}

function placeBet(state: IntrigueState, actorId: string, onId: unknown): StepResult {
  const { bet } = state.players[actorId];
  if (bet?.onId) return { state };
  if (!bet || !intrigueCanBet(state, actorId)) return { state, error: REFUSED.noBet };
  if (typeof onId !== 'string' || !livingIds(state).includes(onId)) return { state, error: REFUSED.noTarget };
  return { state: withPlayer(state, actorId, { bet: { ...bet, onId } }), sfx: 'chipClink' };
}

export const intrigueGame: GameDefinition<
  IntrigueState,
  IntrigueOptions,
  IntriguePublicState,
  IntriguePrivateState,
  IntrigueAction
> = {
  id: 'intrigue',
  minPlayers: 3,
  maxPlayers: 6,
  defaultOptions: { turnSeconds: 30, objectionSeconds: 12, outSeesAll: true },

  createInitialState(seats, rawOptions) {
    const seatOrder = seats.map((s) => s.id);
    const deck = shuffle(INTRIGUE_ROLES.flatMap((role) => Array<IntrigueRole>(INTRIGUE_COPIES).fill(role)));
    const players = Object.fromEntries(
      seatOrder.map((id): [string, Courtier] => [
        id,
        { coins: INTRIGUE_START_COINS, hand: deck.splice(0, INTRIGUE_HAND), open: [], claims: [], claimCount: 0, lies: 0 },
      ]),
    );
    return {
      state: {
        options: { ...this.defaultOptions, ...rawOptions },
        phase: 'peek',
        seatOrder,
        aiIds: seats.filter((s) => s.isBot).map((s) => s.id),
        players,
        deck,
        drawn: [],
        turn: 0,
        step: 1,
        currentPlayerId: seatOrder[randomInt(seatOrder.length)],
        readyIds: [],
        play: null,
        window: null,
        losing: null,
        log: [],
        rankings: null,
        phaseDeadline: Date.now() + PEEK_MS,
      },
      sfx: 'cardSlide',
      voiceClip: 'intrigue_start',
    };
  },

  applyAction(state, actorId, action) {
    const now = Date.now();
    if (!state.seatOrder.includes(actorId)) return { state };
    if (action.type === 'ready') return markReady(state, actorId, now);
    if (action.type === 'bet') return placeBet(state, actorId, action.onId);
    // The table has moved on since this was sent: somebody else was faster, or it was a double tap.
    if (typeof action.step === 'number' && action.step < state.step) return { state };
    if (action.step !== state.step) return { state, error: REFUSED.notAsked };
    switch (action.type) {
      case 'move':
        return takeTurn(state, actorId, action.move, action.targetId, now);
      case 'pass':
      case 'challenge':
      case 'block':
        return object(state, actorId, action, now);
      case 'lose':
        return loseChosen(state, actorId, action.card, now);
      case 'keep':
        return keepChosen(state, actorId, action.cards, now);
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
    const over = state.phase === 'game_over';
    return {
      phase: state.phase,
      ...publicTable(state),
      turn: state.turn,
      step: state.step,
      currentPlayerId: over ? null : state.currentPlayerId,
      readyIds: state.readyIds,
      play: state.play,
      window: state.window,
      losing: state.losing,
      log: state.log,
      rankings: state.rankings,
      hands: over ? handsOf(state) : null,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    const choosing = state.phase === 'exchange' && state.currentPlayerId === playerId;
    // Whoever still has a bet to make must not know the cards first.
    const seesAll =
      state.options.outSeesAll && state.players[playerId].place !== undefined && !intrigueCanBet(state, playerId);
    return {
      playerId,
      hand: state.players[playerId].hand,
      drawn: choosing ? state.drawn : [],
      court: seesAll ? handsOf(state) : null,
    };
  },

  computeBotAction(state, botId) {
    return chooseIntrigueAction(this.projectPublic(state), this.projectPrivate(state, botId));
  },

  /**
   * Long enough to read a claim aloud, and the same whatever an AI holds. Once only AI players
   * are left in, the guests should not have to wait for the end.
   */
  botPaceMs(state) {
    if (livingIds(state).every((id) => state.aiIds.includes(id))) return [900, 1_600];
    if (state.phase === 'turn') return [2_200, 4_500];
    if (state.window) return [2_600, 6_000];
    return [1_500, 3_000];
  },
};
