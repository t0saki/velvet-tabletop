import type { LocalizedText } from '../../shared/types/common.js';
import type { PlayerSeat } from '../../shared/types.js';
import type {
  PlayingCard,
  TexasAction,
  TexasMove,
  TexasOptions,
  TexasPhase,
  TexasPlan,
  TexasPlayerPublic,
  TexasPot,
  TexasPotResult,
  TexasPrivateState,
  TexasPublicState,
  TexasRanking,
  TexasStreet,
  TexasTurn,
} from '../../shared/types/texas.js';
import {
  compareEvaluatedHands,
  evaluateTexasHand,
  type EvaluatedHand,
} from '../../shared/pokerEvaluator.js';
import { decideForBot } from '../data/texasBots.js';
import { nameHand, nameHoleCards, newDeck, winChances } from '../data/texasHands.js';
import { randomInt } from '../lib/random.js';
import type { GameDefinition, GameStep, GameStepResult } from './engine.js';

/** Someone who is gone, or slept through a turn, gets this long. */
const SHORT_TURN_MS = 6_000;
/** The table sees whose turn it is before an AI move or a planned move happens. */
const THINK_MS = 900;
/** After new cards everybody needs a look at the board first. */
const THINK_NEW_CARDS_MS = 1_700;
/** Per street, once the betting is over and the hands are face up. */
const RUNOUT_MS = 2_500;
const REBUY_MS = 15_000;
/** Playing until one is left only ends when buying in again stops at some point. */
const OPEN_ENDED_REBUY_HANDS = 10;

const FIRST_SMALL_BLIND = 10;
const BLIND_STEPS = [1, 1.5, 2.5, 4, 6];

const STREETS: readonly TexasStreet[] = ['preflop', 'flop', 'turn', 'river'];
const BOARD_SIZE: Record<TexasStreet, number> = { preflop: 0, flop: 3, turn: 4, river: 5 };

export interface TexasPlayerState {
  playerId: string;
  chips: number;
  /** Empty for players who are not in this hand. */
  holeCards: PlayingCard[];
  bet: number;
  committed: number;
  /** Chips when the hand was dealt. */
  chipsAtDeal: number;
  /** Won or lost in the last finished hand; buying in again does not change it. */
  handNet?: number;
  folded: boolean;
  allIn: boolean;
  acted: boolean;
  move?: TexasMove;
  plan: TexasPlan | null;
  away: boolean;
  /** Has chosen not to buy in again; may still change their mind. */
  satOut: boolean;
  shown: boolean;
  rebuys: number;
  totalBuyIn: number;
  bustedAtHand?: number;
  handsWon: number;
  biggestPot: number;
}

export interface TexasState {
  options: TexasOptions;
  phase: TexasPhase;
  street: TexasStreet;
  handNumber: number;
  finalHand: number | null;
  players: TexasPlayerState[];
  dealerIndex: number;
  smallBlindId: string;
  bigBlindId: string;
  smallBlind: number;
  bigBlind: number;
  deck: PlayingCard[];
  communityCards: PlayingCard[];
  currentBet: number;
  minRaise: number;
  lastRaiserId: string | null;
  activePlayerId: string | null;
  turnStartedAt: number;
  shortClock: boolean;
  handsUp: boolean;
  winChances?: Record<string, number>;
  results?: TexasPotResult[];
  handNames?: Record<string, LocalizedText>;
  readyIds: string[];
  waitingForIds: string[];
  rankings?: TexasRanking[];
  phaseDeadline?: number;
}

type Step = GameStep<TexasState>;

const isDealtIn = (p: TexasPlayerState) => p.holeCards.length === 2;
const isInHand = (p: TexasPlayerState) => isDealtIn(p) && !p.folded;
const canBet = (p: TexasPlayerState) => isInHand(p) && !p.allIn;
const isStreet = (phase: TexasPhase): phase is TexasStreet => phase in BOARD_SIZE;
const isPresent = (seat: PlayerSeat | undefined) =>
  Boolean(seat && seat.connected && !seat.isBot && !seat.botTakeover);

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const potOf = (players: TexasPlayerState[]) => sum(players.map((p) => p.committed));

/** The next seat clockwise that fits, the starting seat itself last. */
function nextSeat(
  players: TexasPlayerState[],
  from: number,
  fits: (p: TexasPlayerState) => boolean,
): number {
  for (let step = 1; step <= players.length; step++) {
    const i = (from + step) % players.length;
    if (fits(players[i])) return i;
  }
  return -1;
}

const changePlayer = (
  state: TexasState,
  playerId: string,
  change: Partial<TexasPlayerState>,
): TexasState => ({
  ...state,
  players: state.players.map((p) => (p.playerId === playerId ? { ...p, ...change } : p)),
});

// ---------------------------------------------------------------- blinds and session

/** Hands between two increases: short sessions grow faster, so that every length comes to a point. */
const BLINDS_EVERY: Record<number, number> = { 0: 4, 10: 3, 20: 5, 30: 6 };
const blindsEvery = ({ sessionHands }: TexasOptions) => BLINDS_EVERY[sessionHands] ?? 5;

function blindsAt(handNumber: number, options: TexasOptions) {
  const level = Math.floor((handNumber - 1) / blindsEvery(options));
  const step = BLIND_STEPS[level % BLIND_STEPS.length] * 10 ** Math.floor(level / BLIND_STEPS.length);
  const smallBlind = FIRST_SMALL_BLIND * step;
  return { smallBlind, bigBlind: smallBlind * 2 };
}

const optionFinalHand = ({ sessionHands }: TexasOptions) => sessionHands || null;

function rebuysAreOpen({ options, phase, handNumber, finalHand }: TexasState): boolean {
  if (!options.allowRebuy || phase === 'game_over') return false;
  return finalHand === null ? handNumber <= OPEN_ENDED_REBUY_HANDS : handNumber < finalHand;
}

const canRebuy = (state: TexasState, p: TexasPlayerState) =>
  p.chips === 0 && p.committed === 0 && rebuysAreOpen(state);

function rank(state: TexasState): TexasRanking[] {
  const openEnded = state.options.sessionHands === 0;
  /** Compared from left to right, higher is better. */
  const keys = (p: TexasPlayerState) => {
    const lasted = p.chips > 0 ? Infinity : (p.bustedAtHand ?? 0);
    // Out in the same hand: whoever had more to lose is ahead.
    const lost = p.chips > 0 ? 0 : p.chipsAtDeal;
    return openEnded ? [lasted, p.chips, lost] : [p.chips - p.totalBuyIn, lasted, lost];
  };
  const compare = (a: TexasPlayerState, b: TexasPlayerState) => {
    const [x, y] = [keys(a), keys(b)];
    const i = x.findIndex((value, k) => value !== y[k]);
    return i < 0 ? 0 : y[i] > x[i] ? 1 : -1;
  };
  const sorted = [...state.players].sort(compare);
  const upperHalf = Math.floor(sorted.length / 2);
  /** A tie shares its points, unless it reaches into the lower half: then nobody did well. */
  const pointsFor = (place: number, lastTied: number) => {
    const earned = place === 1 ? lastTied < sorted.length : lastTied <= upperHalf;
    return earned ? Math.max(0, 4 - place) : 0;
  };
  return sorted.map((p) => {
    const place = sorted.findIndex((other) => compare(other, p) === 0) + 1;
    const lastTied = sorted.findLastIndex((other) => compare(other, p) === 0) + 1;
    return {
      playerId: p.playerId,
      place,
      points: pointsFor(place, lastTied),
      chips: p.chips,
      net: p.chips - p.totalBuyIn,
      rebuys: p.rebuys,
      bustedAtHand: p.chips > 0 ? undefined : p.bustedAtHand,
      handsWon: p.handsWon,
      biggestPot: p.biggestPot,
    };
  });
}

function finish(state: TexasState): Step {
  const rankings = rank(state);
  return {
    state: { ...state, phase: 'game_over', activePlayerId: null, phaseDeadline: undefined, rankings },
    scoreDeltas: Object.fromEntries(rankings.filter((r) => r.points).map((r) => [r.playerId, r.points])),
    voiceClip: 'texas_end',
    sfx: 'victoryFanfare',
  };
}

// ---------------------------------------------------------------- dealing

/** Moves chips in front of the player; whoever has none left is all-in. */
function putIn(p: TexasPlayerState, wanted: number): TexasPlayerState {
  const paid = Math.min(p.chips, wanted);
  return {
    ...p,
    chips: p.chips - paid,
    bet: p.bet + paid,
    committed: p.committed + paid,
    allIn: p.chips === paid,
  };
}

function dealHand(prev: TexasState, now: number, seats: PlayerSeat[]): Step {
  // The host can also call the last hand after it was played, while someone decides on a buy-in.
  const wasLast = prev.finalHand !== null && prev.handNumber >= prev.finalHand;
  if (wasLast || prev.players.filter((p) => p.chips > 0).length < 2) return finish(prev);
  const handNumber = prev.handNumber + 1;
  const { smallBlind, bigBlind } = blindsAt(handNumber, prev.options);
  const deck = newDeck();
  const players = prev.players.map((p): TexasPlayerState => ({
    ...p,
    holeCards: p.chips > 0 ? [deck.pop()!, deck.pop()!] : [],
    bet: 0,
    committed: 0,
    // Whoever is out keeps the stack they lost: it decides ties between players out in the same hand.
    chipsAtDeal: p.chips > 0 ? p.chips : p.chipsAtDeal,
    handNet: undefined,
    folded: false,
    allIn: false,
    acted: false,
    move: undefined,
    plan: null,
    shown: false,
  }));

  const dealer = nextSeat(players, prev.dealerIndex, isDealtIn);
  const headsUp = players.filter(isDealtIn).length === 2;
  const small = headsUp ? dealer : nextSeat(players, dealer, isDealtIn);
  const big = nextSeat(players, small, isDealtIn);
  const post = (i: number, kind: TexasMove['kind'], blind: number) => {
    const paid = putIn(players[i], blind);
    players[i] = { ...paid, move: { kind, amount: paid.bet } };
  };
  post(small, 'small_blind', smallBlind);
  post(big, 'big_blind', bigBlind);

  const state: TexasState = {
    ...prev,
    phase: 'preflop',
    street: 'preflop',
    handNumber,
    players,
    dealerIndex: dealer,
    smallBlindId: players[small].playerId,
    bigBlindId: players[big].playerId,
    smallBlind,
    bigBlind,
    deck,
    communityCards: [],
    // Calling costs the full blind even when the big blind is too short to post it.
    currentBet: bigBlind,
    minRaise: bigBlind,
    lastRaiserId: null,
    activePlayerId: null,
    handsUp: false,
    winChances: undefined,
    results: undefined,
    handNames: undefined,
    readyIds: [],
    waitingForIds: [],
  };
  const isLast = handNumber === state.finalHand;
  const blindsWentUp = handNumber > 1 && bigBlind > prev.bigBlind;
  return {
    voiceClip: isLast ? 'texas_last_hand' : blindsWentUp ? 'texas_blinds_up' : 'new_hand',
    sfx: 'cardSlide',
    state: continueBetting(state, big, now, seats).state,
  };
}

// ---------------------------------------------------------------- betting

/** What a player has to match: with only all-in opponents left, their real bets count. */
function priceFor({ players, currentBet }: TexasState, player: TexasPlayerState): number {
  const others = players.filter((p) => p !== player && isInHand(p));
  return others.some(canBet) ? currentBet : Math.max(0, ...others.map((p) => p.bet));
}

function turnOf(state: TexasState, player: TexasPlayerState): TexasTurn {
  const toCall = Math.max(0, priceFor(state, player) - player.bet);
  const maxRaiseTo = player.bet + player.chips;
  const minRaiseTo = Math.min(maxRaiseTo, state.currentBet + state.minRaise);
  // After a short all-in, whoever has already acted may only call or fold.
  const reopened = !player.acted || state.currentBet - player.bet >= state.minRaise;
  const someoneCanAnswer = state.players.some((p) => p !== player && canBet(p));
  return {
    toCall,
    canRaise: reopened && someoneCanAnswer && maxRaiseTo > state.currentBet,
    minRaiseTo,
    maxRaiseTo,
  };
}

const mustAct = (state: TexasState) => (p: TexasPlayerState) =>
  canBet(p) && (!p.acted || p.bet < priceFor(state, p));

/** Nobody is left who could win or lose more by betting. */
function nothingToDecide(state: TexasState): boolean {
  const able = state.players.filter(canBet);
  return able.length === 0 || (able.length === 1 && able[0].bet >= priceFor(state, able[0]));
}

function clockFor(state: TexasState, player: TexasPlayerState, seat: PlayerSeat | undefined) {
  const gone = Boolean(seat && !seat.connected && !seat.isBot && !seat.botTakeover);
  const shortClock = player.away || gone;
  return { shortClock, ms: shortClock ? SHORT_TURN_MS : state.options.turnSeconds * 1_000 };
}

function giveTurn(state: TexasState, index: number, now: number, seats: PlayerSeat[]): TexasState {
  const player = state.players[index];
  const { shortClock, ms } = clockFor(state, player, seats.find((s) => s.id === player.playerId));
  return {
    ...state,
    activePlayerId: player.playerId,
    turnStartedAt: now,
    shortClock,
    phaseDeadline: now + ms,
  };
}

/** Give back what nobody matched, so it is never at stake and never part of "the pot". */
function returnUncalled(players: TexasPlayerState[]): TexasPlayerState[] {
  const top = Math.max(...players.map((p) => p.committed));
  const leaders = players.filter((p) => p.committed === top);
  const second = Math.max(...players.map((p) => (p.committed === top ? 0 : p.committed)));
  if (leaders.length !== 1) return players;
  const back = top - second;
  return players.map((p) =>
    p === leaders[0]
      ? {
          ...p,
          chips: p.chips + back,
          committed: second,
          bet: p.bet - back,
          allIn: false,
          move: p.allIn ? { kind: 'all_in', amount: p.bet - back } : p.move,
        }
      : p,
  );
}

function continueBetting(state: TexasState, from: number, now: number, seats: PlayerSeat[]): Step {
  if (state.players.filter(isInHand).length === 1) return award(state, now, seats);
  if (!nothingToDecide(state)) {
    const next = nextSeat(state.players, from, mustAct(state));
    if (next >= 0) return { state: giveTurn(state, next, now, seats) };
  }
  return closeStreet(state, now, seats);
}

function closeStreet(state: TexasState, now: number, seats: PlayerSeat[]): Step {
  const closed = { ...state, players: returnUncalled(state.players), activePlayerId: null };
  const bettingIsOver = state.street === 'river' || closed.players.filter(canBet).length < 2;
  if (!bettingIsOver) return nextStreet(closed, now, seats);
  return {
    state: turnHandsUp(closed, now),
    voiceClip: state.street === 'river' ? 'showdown' : 'texas_runout',
    sfx: 'revealDrum',
  };
}

function chancesOf(hands: TexasPlayerState[], board: PlayingCard[]): Record<string, number> {
  const chances = winChances(
    hands.map((p) => p.holeCards),
    board,
  );
  return Object.fromEntries(hands.map((p, i) => [p.playerId, chances[i]]));
}

function turnHandsUp(state: TexasState, now: number): TexasState {
  const hands = state.players.filter(isInHand);
  const extra = state.handsUp ? 0 : hands.length * 400;
  return {
    ...state,
    activePlayerId: null,
    handsUp: true,
    // On the river the odds would give away the result before anyone has compared the hands.
    winChances: state.street === 'river' ? undefined : chancesOf(hands, state.communityCards),
    phaseDeadline: now + RUNOUT_MS + extra,
  };
}

function nextStreet(state: TexasState, now: number, seats: PlayerSeat[]): Step {
  const street = STREETS[STREETS.indexOf(state.street) + 1];
  const deck = [...state.deck];
  const communityCards = [...state.communityCards];
  while (communityCards.length < BOARD_SIZE[street]) communityCards.push(deck.pop()!);
  const dealt: TexasState = {
    ...state,
    phase: street,
    street,
    deck,
    communityCards,
    currentBet: 0,
    minRaise: state.bigBlind,
    players: state.players.map((p) => ({
      ...p,
      bet: 0,
      acted: false,
      // A plan was meant for the cards people could see then.
      plan: null,
    })),
  };
  if (state.handsUp) {
    return {
      state: turnHandsUp(dealt, now),
      // The recorded flop line asks people to act, and here nobody can.
      voiceClip: street === 'flop' ? undefined : street,
      sfx: 'cardFlip',
    };
  }
  const first = nextSeat(dealt.players, dealt.dealerIndex, canBet);
  return { state: giveTurn(dealt, first, now, seats), voiceClip: street, sfx: 'cardSlide' };
}

function bet(
  state: TexasState,
  player: TexasPlayerState,
  target: number,
  kind: TexasMove['kind'],
): TexasState {
  const paid = putIn(player, target - player.bet);
  const raisedBy = target - state.currentBet;
  const next = changePlayer(state, player.playerId, {
    ...paid,
    move: { kind: paid.allIn ? 'all_in' : kind, amount: paid.bet },
  });
  if (raisedBy <= 0) return next;
  return {
    ...next,
    currentBet: target,
    minRaise: Math.max(state.minRaise, raisedBy),
    lastRaiserId: player.playerId,
  };
}

// ---------------------------------------------------------------- showdown

/**
 * Main pot first. Pots only split where someone still in the hand is all-in, and chips of folded
 * players that no remaining player reached stay with the pot below, so nothing is ever lost.
 */
function splitPots(players: TexasPlayerState[]): TexasPot[] {
  const allIns = players.filter((p) => isInHand(p) && p.allIn).map((p) => p.committed);
  const pots: TexasPot[] = [];
  let floor = 0;
  for (const level of [...new Set(allIns), Infinity].sort((a, b) => a - b)) {
    const amount = sum(players.map((p) => Math.max(0, Math.min(p.committed, level) - floor)));
    const eligibleIds = players
      .filter((p) => isInHand(p) && (!p.allIn || p.committed >= level))
      .map((p) => p.playerId);
    if (eligibleIds.length > 0 && amount > 0) pots.push({ amount, eligibleIds });
    else if (pots.length > 0) pots[pots.length - 1].amount += amount;
    floor = level;
  }
  return pots;
}

function award(before: TexasState, now: number, seats: PlayerSeat[]): Step {
  const players = returnUncalled(before.players).map((p) => ({ ...p }));
  const state = { ...before, players };
  const contenders = players.filter(isInHand);
  const contested = contenders.length > 1;
  const hands = new Map<string, EvaluatedHand>(
    contested
      ? contenders.map((p) => [p.playerId, evaluateTexasHand([...p.holeCards, ...state.communityCards])])
      : [],
  );

  const clockwise = (id: string) =>
    (players.findIndex((p) => p.playerId === id) - state.dealerIndex - 1 + players.length) % players.length;
  const paid = splitPots(players).map(({ amount, eligibleIds }): TexasPotResult => {
    const best = eligibleIds.reduce((a, b) =>
      contested && compareEvaluatedHands(hands.get(b)!, hands.get(a)!) > 0 ? b : a,
    );
    const bestHand = hands.get(best);
    const winnerIds = eligibleIds
      .filter((id) => !bestHand || compareEvaluatedHands(hands.get(id)!, bestHand) === 0)
      .sort((a, b) => clockwise(a) - clockwise(b));
    // Odd chips go one by one from the dealer's left.
    winnerIds.forEach((id, i) => {
      const share = Math.floor(amount / winnerIds.length) + (i < amount % winnerIds.length ? 1 : 0);
      players.find((p) => p.playerId === id)!.chips += share;
    });
    return { amount, winnerIds, bestFive: bestHand?.bestFive };
  });

  const winners = new Set(paid.flatMap((r) => r.winnerIds));
  const all = [...hands.values()];
  const winning = [...hands].filter(([id]) => winners.has(id)).map(([, hand]) => hand);
  const handNames = Object.fromEntries(
    [...hands].map(([id, hand]) => [id, nameHand(hand, winners.has(id) ? all : winning)]),
  );
  const results = paid.map((r) => ({ ...r, handName: handNames[r.winnerIds[0]] }));
  for (const p of players) {
    if (isDealtIn(p)) p.handNet = p.chips - p.chipsAtDeal;
    p.committed = 0;
    p.bet = 0;
    if (winners.has(p.playerId)) {
      p.handsWon += 1;
      const won = sum(results.filter((r) => r.winnerIds.includes(p.playerId)).map((r) => r.amount));
      p.biggestPot = Math.max(p.biggestPot, won);
    }
    if (isDealtIn(p) && p.chips === 0) {
      p.bustedAtHand = state.handNumber;
      p.satOut = false;
    }
  }

  const ms = contested ? 7_000 + (contenders.length - 2) * 1_000 + (results.length - 1) * 2_000 : 5_000;
  const shown: TexasState = {
    ...state,
    phase: 'showdown',
    activePlayerId: null,
    handsUp: contested,
    winChances: undefined,
    results,
    handNames,
    readyIds: [],
    phaseDeadline: now + Math.min(ms, 16_000),
  };
  return {
    state: { ...shown, waitingForIds: waitingFor(shown, seats) },
    sfx: 'cashRegister',
  };
}

// ---------------------------------------------------------------- between hands

const isUndecided = (state: TexasState) => (p: TexasPlayerState) => canRebuy(state, p) && !p.satOut;

/** The people who are asked before the next hand: everyone here who is still in the game. */
function waitingFor(state: TexasState, seats: PlayerSeat[]): string[] {
  const undecided = isUndecided(state);
  return state.players
    .filter((p) => undecided(p) || (state.phase === 'showdown' && p.chips > 0))
    .filter((p) => !p.away && isPresent(seats.find((s) => s.id === p.playerId)))
    .map((p) => p.playerId);
}

function everyoneIsReady(state: TexasState, seats: PlayerSeat[]): boolean {
  if (state.phase === 'rebuy') return !state.players.some(isUndecided(state));
  if (state.phase !== 'showdown') return false;
  const asked = waitingFor(state, seats);
  return asked.length > 0 && asked.every((id) => state.readyIds.includes(id));
}

/** After an answer: go on if it was the last one the table was waiting for. */
function goOnWhenReady(state: TexasState, now: number, seats: PlayerSeat[]): Step {
  if (everyoneIsReady(state, seats)) return afterShowdown(state, now, seats);
  const asked = state.phase === 'showdown' || state.phase === 'rebuy';
  return { state: asked ? { ...state, waitingForIds: waitingFor(state, seats) } : state };
}

function afterShowdown(state: TexasState, now: number, seats: PlayerSeat[]): Step {
  const asking: TexasState = { ...state, phase: 'rebuy', phaseDeadline: now + REBUY_MS };
  const waitingForIds = waitingFor(asking, seats);
  const settled = leaveOut(asking, waitingForIds);
  return waitingForIds.length === 0 ? dealHand(settled, now, seats) : { state: { ...settled, waitingForIds } };
}

/** No answer means no: nobody buys in without saying so, and they can still come back later. */
const leaveOut = (state: TexasState, except: string[]): TexasState => ({
  ...state,
  players: state.players.map((p) =>
    isUndecided(state)(p) && !except.includes(p.playerId) ? { ...p, satOut: true } : p,
  ),
});

const markReady = (state: TexasState, playerId: string): TexasState =>
  state.phase !== 'showdown' || state.readyIds.includes(playerId)
    ? state
    : { ...state, readyIds: [...state.readyIds, playerId] };

// ---------------------------------------------------------------- actions

const say = (zh: string, en: string): LocalizedText => ({ zh, en });

const REFUSED = {
  unknown: say('你不在这一局里', 'You are not in this match'),
  over: say('牌局已经结束', 'This session is over'),
  stale: say('牌桌已经往前走了，再看一眼', 'The table has moved on. Take another look.'),
  notYourTurn: say('还没轮到你', 'It is not your turn'),
  freeCheck: say('过牌不用花钱，不必弃牌', 'Checking is free, no need to fold'),
  mustPay: say('有人下注了，要跟注才能留下', 'There is a bet. Call it to stay in.'),
  nothingToCall: say('没有注要跟，过牌就行', 'There is nothing to call. You can check.'),
  noRaise: say('现在只能跟注或弃牌', 'You can only call or fold now'),
  amount: say('这个金额不能下', 'That amount is not possible'),
  showdownOnly: say('这一手结束后才能亮牌', 'You can show your cards when the hand is over'),
  noCards: say('你没有牌可以亮', 'You have no cards to show'),
  noPlan: say('现在不用提前选', 'There is nothing to plan ahead now'),
  noRebuy: say('现在不能买入', 'You cannot buy in now'),
  hostOnly: say('只有房主可以决定', 'Only the host can decide that'),
  lastAlready: say('这已经是最后一手了', 'This is already the last hand'),
  move: say('没有这个动作', 'That move does not exist'),
};

function applyBettingMove(
  state: TexasState,
  player: TexasPlayerState,
  action: Record<string, unknown>,
  now: number,
  seats: PlayerSeat[],
  timedOut = false,
): GameStepResult<TexasState> {
  const refuse = (error: LocalizedText) => ({ state, error });
  if (action.hand !== state.handNumber || action.street !== state.phase) return refuse(REFUSED.stale);
  if (state.activePlayerId !== player.playerId) return refuse(REFUSED.notYourTurn);
  const turn = turnOf(state, player);

  let next: TexasState;
  switch (action.type) {
    case 'fold':
      if (turn.toCall === 0) return refuse(REFUSED.freeCheck);
      next = changePlayer(state, player.playerId, { folded: true, move: { kind: 'fold' } });
      break;
    case 'check':
      if (turn.toCall > 0) return refuse(REFUSED.mustPay);
      next = changePlayer(state, player.playerId, { move: { kind: 'check' } });
      break;
    case 'call':
      if (turn.toCall === 0) return refuse(REFUSED.nothingToCall);
      next = bet(state, player, player.bet + Math.min(turn.toCall, player.chips), 'call');
      break;
    case 'all_in':
      if (turn.canRaise) next = bet(state, player, turn.maxRaiseTo, 'all_in');
      else if (turn.toCall >= player.chips) next = bet(state, player, turn.maxRaiseTo, 'call');
      else return refuse(REFUSED.noRaise);
      break;
    default: {
      const { amount } = action;
      if (!turn.canRaise) return refuse(REFUSED.noRaise);
      if (typeof amount !== 'number' || !Number.isInteger(amount)) return refuse(REFUSED.amount);
      if (amount < turn.minRaiseTo || amount > turn.maxRaiseTo) return refuse(REFUSED.amount);
      next = bet(state, player, amount, state.currentBet > 0 ? 'raise' : 'bet');
    }
  }
  const index = state.players.indexOf(player);
  const { move, allIn } = next.players[index];
  next = changePlayer(next, player.playerId, {
    acted: true,
    plan: null,
    move: timedOut ? { ...move!, timedOut } : move,
  });
  const step = continueBetting(next, index, now, seats);
  const sound = move!.kind === 'fold' ? 'cardSlide' : move!.kind === 'check' ? 'tick' : 'chipClink';
  return {
    ...step,
    sfx: step.sfx ?? sound,
    voiceClip: step.voiceClip ?? (allIn ? 'all_in' : undefined),
  };
}

function applyPlan(
  state: TexasState,
  player: TexasPlayerState,
  { plan, hand, street }: Record<string, unknown>,
): GameStepResult<TexasState> {
  // The turn may arrive while the finger is on its way: then the tap simply does nothing.
  if (state.activePlayerId === player.playerId) return { state };
  if (plan !== null && plan !== 'check_fold' && plan !== 'call_any') return { state, error: REFUSED.move };
  if (hand !== state.handNumber || street !== state.phase) return { state, error: REFUSED.stale };
  if (!canPlan(state, player)) return { state, error: REFUSED.noPlan };
  return { state: changePlayer(state, player.playerId, { plan }) };
}

const canPlan = (state: TexasState, p: TexasPlayerState) =>
  isStreet(state.phase) && !state.handsUp && canBet(p) && state.activePlayerId !== p.playerId;

const canShow = (state: TexasState, p: TexasPlayerState) =>
  state.phase === 'showdown' && isDealtIn(p) && !p.shown && !(state.handsUp && isInHand(p));

function applyByType(
  state: TexasState,
  player: TexasPlayerState,
  action: Record<string, unknown>,
  now: number,
  seats: PlayerSeat[],
): GameStepResult<TexasState> {
  const id = player.playerId;
  const refuse = (error: LocalizedText) => ({ state, error });
  switch (action.type) {
    case 'fold':
    case 'check':
    case 'call':
    case 'all_in':
    case 'raise_to':
      return applyBettingMove(state, player, action, now, seats);
    case 'plan':
      return applyPlan(state, player, action);
    case 'show_cards':
      if (action.hand !== state.handNumber) return refuse(REFUSED.stale);
      if (state.phase !== 'showdown') return refuse(REFUSED.showdownOnly);
      if (!isDealtIn(player)) return refuse(REFUSED.noCards);
      if (!canShow(state, player)) return { state };
      return { state: changePlayer(state, id, { shown: true }), sfx: 'cardFlip' };
    case 'ready':
      // Someone else may have moved the table on already.
      if (state.phase !== 'showdown' || action.hand !== state.handNumber) return { state };
      return goOnWhenReady(markReady(state, id), now, seats);
    case 'rebuy': {
      if (!canRebuy(state, player)) return refuse(REFUSED.noRebuy);
      const bought = changePlayer(state, id, {
        chips: state.options.startingChips,
        totalBuyIn: player.totalBuyIn + state.options.startingChips,
        rebuys: player.rebuys + 1,
        satOut: false,
        bustedAtHand: undefined,
      });
      return { sfx: 'chipClink', ...goOnWhenReady(markReady(bought, id), now, seats) };
    }
    case 'sit_out':
      if (!isUndecided(state)(player)) return { state };
      return goOnWhenReady(markReady(changePlayer(state, id, { satOut: true }), id), now, seats);
    case 'back':
      return { state };
    case 'last_hand': {
      if (!seats.find((s) => s.id === id)?.isHost) return refuse(REFUSED.hostOnly);
      if (typeof action.on !== 'boolean') return refuse(REFUSED.move);
      const planned = optionFinalHand(state.options);
      if (planned === state.handNumber) return refuse(REFUSED.lastAlready);
      return { state: { ...state, finalHand: action.on ? state.handNumber : planned } };
    }
    default:
      return refuse(REFUSED.move);
  }
}

/** Anything a player does proves they are here again and gives them their full turn back. */
function welcomeBack(state: TexasState, playerId: string, now: number): TexasState {
  const player = state.players.find((p) => p.playerId === playerId);
  if (!player?.away) return state;
  const here = changePlayer(state, playerId, { away: false });
  if (state.activePlayerId !== playerId) return here;
  return { ...here, shortClock: false, turnStartedAt: now, phaseDeadline: now + state.options.turnSeconds * 1_000 };
}

// ---------------------------------------------------------------- the clock

function timeOut(state: TexasState, player: TexasPlayerState, now: number, seats: PlayerSeat[]): Step {
  const type = turnOf(state, player).toCall > 0 ? 'fold' : 'check';
  const away = changePlayer(state, player.playerId, { away: true });
  const asleep = away.players.find((p) => p.playerId === player.playerId)!;
  return applyBettingMove(away, asleep, momentOf(state, type), now, seats, true);
}

const momentOf = <T extends string>(state: TexasState, type: T) => ({
  type,
  hand: state.handNumber,
  street: state.street,
});

/** Someone dropped out in the middle of their turn, or is back again. */
function adjustClock(state: TexasState, player: TexasPlayerState, now: number, seats: PlayerSeat[]): TexasState | null {
  const { shortClock, ms } = clockFor(state, player, seats.find((s) => s.id === player.playerId));
  if (shortClock === state.shortClock) return null;
  const phaseDeadline = shortClock
    ? Math.min(state.phaseDeadline ?? Infinity, now + ms)
    : Math.max(state.turnStartedAt + ms, now + SHORT_TURN_MS);
  return { ...state, shortClock, phaseDeadline };
}

function runTurn(state: TexasState, player: TexasPlayerState, now: number, seats: PlayerSeat[]): Step | null {
  if (now >= (state.phaseDeadline ?? 0)) return timeOut(state, player, now, seats);
  const adjusted = adjustClock(state, player, now, seats);
  if (adjusted) return { state: adjusted };
  if (!player.plan || now < state.turnStartedAt + THINK_MS) return null;
  const { toCall } = turnOf(state, player);
  // Going all-in is never automatic: ask instead.
  if (player.plan === 'call_any' && toCall >= player.chips) {
    return { state: changePlayer(state, player.playerId, { plan: null }) };
  }
  const type = toCall === 0 ? 'check' : player.plan === 'call_any' ? 'call' : 'fold';
  return applyBettingMove(state, player, momentOf(state, type), now, seats);
}

function onDeadline(state: TexasState, now: number, seats: PlayerSeat[]): Step | null {
  if (state.phase === 'showdown') return afterShowdown(state, now, seats);
  if (state.phase === 'rebuy') return dealHand(leaveOut(state, []), now, seats);
  if (!state.handsUp) return null;
  return state.street === 'river' ? award(state, now, seats) : nextStreet(state, now, seats);
}

const activePlayer = (state: TexasState) =>
  isStreet(state.phase) ? state.players.find((p) => p.playerId === state.activePlayerId) : undefined;

// ---------------------------------------------------------------- what others see

function publicPlayer(state: TexasState, p: TexasPlayerState): TexasPlayerPublic {
  const faceUp = isDealtIn(p) && (p.shown || (state.handsUp && isInHand(p)));
  const hand = faceUp ? handOf(state, p) : {};
  return {
    playerId: p.playerId,
    chips: p.chips,
    bet: p.bet,
    dealtIn: isDealtIn(p),
    folded: p.folded,
    allIn: p.allIn,
    acted: p.acted,
    away: p.away,
    canRebuy: canRebuy(state, p),
    rebuys: p.rebuys,
    move: p.move,
    cards: faceUp ? p.holeCards : undefined,
    handName: faceUp ? (state.handNames?.[p.playerId] ?? hand.handName) : undefined,
    bestFive: hand.bestFive,
    winChance: state.winChances?.[p.playerId],
    handNet: p.handNet,
  };
}

function handOf(
  { communityCards }: TexasState,
  { holeCards }: TexasPlayerState,
): { handName?: LocalizedText; bestFive?: PlayingCard[] } {
  if (holeCards.length !== 2) return {};
  if (communityCards.length < 3) return { handName: nameHoleCards(holeCards) };
  const hand = evaluateTexasHand([...holeCards, ...communityCards]);
  return { handName: nameHand(hand), bestFive: hand.bestFive };
}

function nextBlinds(state: TexasState): TexasPublicState['nextBlinds'] {
  const every = blindsEvery(state.options);
  const inHands = every - ((state.handNumber - 1) % every);
  if (state.finalHand !== null && state.handNumber + inHands > state.finalHand) return undefined;
  return { inHands, ...blindsAt(state.handNumber + inHands, state.options) };
}

export const texasGame: GameDefinition<
  TexasState,
  TexasOptions,
  TexasPublicState,
  TexasPrivateState,
  TexasAction
> = {
  id: 'texas',
  minPlayers: 2,
  maxPlayers: 10,
  defaultOptions: { startingChips: 2_000, turnSeconds: 25, sessionHands: 20, allowRebuy: true },

  createInitialState(seats, rawOptions) {
    const options = { ...this.defaultOptions, ...rawOptions };
    const players = seats.map((s): TexasPlayerState => ({
      playerId: s.id,
      chips: options.startingChips,
      holeCards: [],
      bet: 0,
      committed: 0,
      chipsAtDeal: options.startingChips,
      folded: false,
      allIn: false,
      acted: false,
      plan: null,
      away: false,
      satOut: false,
      shown: false,
      rebuys: 0,
      totalBuyIn: options.startingChips,
      handsWon: 0,
      biggestPot: 0,
    }));
    const beforeFirstHand: TexasState = {
      options,
      phase: 'showdown',
      street: 'preflop',
      handNumber: 0,
      finalHand: optionFinalHand(options),
      players,
      dealerIndex: randomInt(players.length),
      smallBlindId: '',
      bigBlindId: '',
      smallBlind: 0,
      bigBlind: 0,
      deck: [],
      communityCards: [],
      currentBet: 0,
      minRaise: 0,
      lastRaiserId: null,
      activePlayerId: null,
      turnStartedAt: 0,
      shortClock: false,
      handsUp: false,
      readyIds: [],
      waitingForIds: [],
    };
    return dealHand(beforeFirstHand, Date.now(), seats);
  },

  applyAction(state, actorId, action, seats) {
    if (state.phase === 'game_over') return { state, error: REFUSED.over };
    const now = Date.now();
    const present = welcomeBack(state, actorId, now);
    const player = present.players.find((p) => p.playerId === actorId);
    if (!player) return { state, error: REFUSED.unknown };
    const result = applyByType(present, player, action as Record<string, unknown>, now, seats);
    return result.error ? { state, error: result.error } : result;
  },

  onTick(state, now, seats) {
    const player = activePlayer(state);
    if (player) return runTurn(state, player, now, seats);
    if (!state.phaseDeadline) return null;
    // Whoever kept the table waiting may have dropped out in the meantime.
    if (now >= state.phaseDeadline || everyoneIsReady(state, seats)) return onDeadline(state, now, seats);
    return null;
  },

  forceSkipCurrent(state, seats) {
    if (state.phase === 'game_over') return { state };
    const now = Date.now();
    const player = activePlayer(state);
    const step = player ? timeOut(state, player, now, seats) : onDeadline(state, now, seats);
    return step ?? { state };
  },

  shiftDeadlines: (state, deltaMs) => ({
    ...state,
    turnStartedAt: state.turnStartedAt + deltaMs,
    phaseDeadline: state.phaseDeadline && state.phaseDeadline + deltaMs,
  }),

  projectPublic(state) {
    const pots = splitPots(state.players);
    return {
      phase: state.phase,
      street: state.street,
      handNumber: state.handNumber,
      finalHand: state.finalHand,
      lastHandCalled: state.finalHand !== optionFinalHand(state.options),
      smallBlind: state.smallBlind,
      bigBlind: state.bigBlind,
      nextBlinds: nextBlinds(state),
      startingChips: state.options.startingChips,
      dealerId: state.players[state.dealerIndex].playerId,
      smallBlindId: state.smallBlindId,
      bigBlindId: state.bigBlindId,
      activePlayerId: state.activePlayerId,
      handsUp: state.handsUp,
      communityCards: state.communityCards,
      pot: potOf(state.players),
      pots: pots.length > 1 ? pots : [],
      currentBet: state.currentBet,
      players: state.players.map((p) => publicPlayer(state, p)),
      results: state.results,
      readyIds: state.readyIds,
      waitingForIds: state.waitingForIds,
      rankings: state.rankings,
      phaseDeadline: state.phaseDeadline,
    };
  },

  projectPrivate(state, playerId) {
    const player = state.players.find((p) => p.playerId === playerId);
    if (!player) return { playerId, holeCards: [], canPlan: false, plan: null, canShow: false };
    return {
      playerId,
      holeCards: player.holeCards,
      ...handOf(state, player),
      turn: activePlayer(state) === player ? turnOf(state, player) : undefined,
      canPlan: canPlan(state, player),
      plan: player.plan,
      canShow: canShow(state, player),
    };
  },

  computeBotAction(state, botId, seats) {
    const player = state.players.find((p) => p.playerId === botId);
    if (!player) return null;
    if (state.phase === 'showdown' || state.phase === 'rebuy') {
      if (!isUndecided(state)(player)) return null;
      // An AI that covers for a guest does not spend another stack in their name.
      const mayBuy = seats.find((s) => s.id === botId)?.isBot && player.rebuys < 3;
      return { type: mayBuy ? 'rebuy' : 'sit_out' };
    }
    if (activePlayer(state) !== player) return null;
    const firstToSeeCards = !state.players.some((p) => p.acted);
    const pause = firstToSeeCards ? THINK_NEW_CARDS_MS : THINK_MS;
    if (Date.now() < state.turnStartedAt + pause) return null;
    const opponents = state.players.filter((p) => p !== player && isInHand(p));
    const pot = potOf(state.players);
    const decision = decideForBot({
      playerId: botId,
      handNumber: state.handNumber,
      holeCards: player.holeCards,
      board: state.communityCards,
      turn: turnOf(state, player),
      bet: player.bet,
      chips: player.chips,
      pot,
      potBefore: pot - sum(state.players.map((p) => p.bet)),
      currentBet: state.currentBet,
      bigBlind: state.bigBlind,
      opponents: opponents.length,
      committedOpponents: opponents.filter((p) => p.allIn || p.bet === state.currentBet).length,
      hasLead: state.lastRaiserId === botId,
    });
    return { ...decision, hand: state.handNumber, street: state.street };
  },

  // The pause before a move is kept in computeBotAction, so each seat waits for its own turn.
  botPaceMs: () => [0, 600],
};
