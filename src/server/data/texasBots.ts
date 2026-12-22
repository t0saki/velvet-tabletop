import type { PlayingCard, TexasTurn } from '../../shared/types/texas.js';
import { randomInt } from '../lib/random.js';
import { chanceAgainstUnknown } from './texasHands.js';

/** Everything an AI player may look at: its own cards and what lies on the table. */
export interface BotSeat {
  playerId: string;
  handNumber: number;
  holeCards: PlayingCard[];
  board: PlayingCard[];
  turn: TexasTurn;
  /** In front of this player on this street. */
  bet: number;
  chips: number;
  pot: number;
  /** The part of the pot that was there before this street. */
  potBefore: number;
  currentBet: number;
  bigBlind: number;
  /** Players still in the hand besides this one. */
  opponents: number;
  /** Opponents who have already matched the current bet. */
  committedOpponents: number;
  /** This seat made the last raise of the hand. */
  hasLead: boolean;
}

export type BotDecision = { type: 'fold' | 'check' | 'call' | 'all_in' } | { type: 'raise_to'; amount: number };

const roll = () => randomInt(1_000) / 1_000;

/**
 * One number per hand and player, so that the story stays the same from street to street:
 * whoever decides to bluff on the flop is still bluffing on the turn.
 */
function planFor({ playerId, handNumber, holeCards }: BotSeat): number {
  const text = `${playerId}/${handNumber}/${holeCards.map((c) => `${c.rank}${c.suit}`).join()}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return ((hash ^ (hash >>> 13)) >>> 0) % 1_000 / 1_000;
}

/** Chance of two hole cards against one random hand, close enough to decide whether to play. */
function holeCardStrength([a, b]: PlayingCard[]): number {
  const hi = Math.max(a.rank, b.rank);
  const lo = Math.min(a.rank, b.rank);
  if (hi === lo) return 0.5 + (hi - 2) * 0.029;
  const suited = a.suit === b.suit ? 0.03 : 0;
  const connected = hi - lo === 1 ? 0.015 : 0;
  return 0.22 + hi * 0.02 + lo * 0.01 + suited + connected;
}

/** From 0 to 1: roughly the share of hands this one is ahead of. */
function strengthOf(seat: BotSeat): number {
  if (seat.board.length === 0) return holeCardStrength(seat.holeCards);
  const chance = chanceAgainstUnknown(seat.holeCards, seat.board, seat.opponents);
  // Sharing the board makes opponents' hands alike, so each further one counts for less.
  return chance ** (1 / (1 + (seat.opponents - 1) * 0.7));
}

function raiseBy(seat: BotSeat, potShare: number): BotDecision {
  const { turn, pot, currentBet, chips, bet } = seat;
  const wanted = currentBet + potShare * (pot + turn.toCall);
  const target = Math.min(turn.maxRaiseTo, Math.max(turn.minRaiseTo, Math.round(wanted / 5) * 5));
  // Leaving a few chips behind fools nobody.
  return target - bet >= chips * 0.7 ? { type: 'all_in' } : { type: 'raise_to', amount: target };
}

/** First into the pot before the flop: raise the good hands, throw away the bad ones. */
function openPot(seat: BotSeat, strength: number, plan: number): BotDecision {
  const { turn, opponents, chips, bigBlind } = seat;
  const good = 0.49 + Math.min(opponents, 8) * 0.012;
  if (turn.toCall > 0 && turn.canRaise && chips <= bigBlind * 8) {
    return strength >= good + 0.02 ? { type: 'all_in' } : { type: 'fold' };
  }
  if (turn.canRaise && strength >= good && (strength >= good + 0.08 || plan < 0.55)) {
    return raiseBy(seat, 0.8);
  }
  if (turn.toCall === 0) return { type: 'check' };
  const cheap = turn.toCall < bigBlind ? 0.16 : 0.08;
  return strength >= good - cheap ? { type: 'call' } : { type: 'fold' };
}

function faceBet(seat: BotSeat, strength: number, plan: number): BotDecision {
  const { turn, pot, chips, board, currentBet, potBefore, bigBlind, committedOpponents } = seat;
  const cost = Math.min(turn.toCall, chips);
  const price = cost / (pot + cost);
  // Someone who bets does not hold a random hand, and the bigger the bet the better it is.
  const betSize = currentBet / (currentBet + Math.max(potBefore, bigBlind * 1.5));
  const weakHandsGone = board.length
    ? Math.min(0.66, 0.17 + betSize * 0.45 + (cost / chips) * 0.12)
    : Math.min(0.55, betSize * 0.42 + (cost / chips) * 0.12);
  const againstOne = Math.max(0, (strength - weakHandsGone) / (1 - weakHandsGone));
  // Everybody who called has something too.
  const chance = againstOne ** (1 + Math.max(0, committedOpponents - 1) * 0.5);
  if (turn.canRaise && chance > 0.72 && roll() < 0.7) return raiseBy(seat, 0.75);
  const semiBluff = board.length > 0 && board.length < 5 && plan < 0.08 && cost < chips * 0.15;
  if (turn.canRaise && semiBluff) return raiseBy(seat, 0.75);
  return chance > price ? { type: 'call' } : { type: 'fold' };
}

function betOrCheck(seat: BotSeat, strength: number, plan: number): BotDecision {
  const { turn, opponents, hasLead } = seat;
  if (!turn.canRaise) return { type: 'check' };
  const slowPlay = strength > 0.9 && plan > 0.85 && seat.board.length < 5;
  if (strength > 0.72 && !slowPlay) return raiseBy(seat, strength > 0.85 ? 0.7 : 0.5);
  const bluffs = hasLead ? 0.5 : 0.12;
  if (opponents <= 2 && plan < bluffs / (seat.board.length - 2)) return raiseBy(seat, 0.5);
  return { type: 'check' };
}

export function decideForBot(seat: BotSeat): BotDecision {
  const strength = strengthOf(seat);
  const plan = planFor(seat);
  const { turn, board, currentBet, bigBlind } = seat;
  if (board.length === 0 && currentBet <= bigBlind) return openPot(seat, strength, plan);
  return turn.toCall > 0 ? faceBet(seat, strength, plan) : betOrCheck(seat, strength, plan);
}
