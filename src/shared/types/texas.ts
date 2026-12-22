import type { LocalizedText } from './common.js';

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export interface PlayingCard {
  /** 2 to 14, where 14 is the ace. */
  rank: number;
  suit: CardSuit;
}

export interface TexasOptions {
  startingChips: number;
  turnSeconds: number;
  /** How many hands the session lasts; 0 plays on until one player has all the chips. */
  sessionHands: number;
  allowRebuy: boolean;
}

export type TexasStreet = 'preflop' | 'flop' | 'turn' | 'river';
export type TexasPhase = TexasStreet | 'showdown' | 'rebuy' | 'game_over';

export interface TexasMove {
  kind: 'small_blind' | 'big_blind' | 'check' | 'call' | 'bet' | 'raise' | 'all_in' | 'fold';
  /** Everything this player has put in on this street, not just the last chips. */
  amount?: number;
  timedOut?: boolean;
}

/** Chosen while waiting, carried out when the turn comes. Known only to the player. */
export type TexasPlan = 'check_fold' | 'call_any';

/** Betting moves name the hand and street they were made for, so late taps can be refused. */
interface TexasMoment {
  hand: number;
  street: TexasStreet;
}

export type TexasAction =
  | ({ type: 'fold' | 'check' | 'call' | 'all_in' } & TexasMoment)
  | ({ type: 'raise_to'; amount: number } & TexasMoment)
  | ({ type: 'plan'; plan: TexasPlan | null } & TexasMoment)
  | { type: 'show_cards'; hand: number }
  | { type: 'ready'; hand: number }
  | { type: 'rebuy' }
  | { type: 'sit_out' }
  | { type: 'back' }
  | { type: 'last_hand'; on: boolean };

export interface TexasPot {
  amount: number;
  eligibleIds: string[];
}

export interface TexasPotResult {
  amount: number;
  winnerIds: string[];
  /** Missing when nobody was left to compare hands with. */
  handName?: LocalizedText;
  bestFive?: PlayingCard[];
}

export interface TexasRanking {
  playerId: string;
  /** Equal results share a place. */
  place: number;
  points: number;
  chips: number;
  /** Chips at the end minus everything bought. */
  net: number;
  rebuys: number;
  bustedAtHand?: number;
  handsWon: number;
  biggestPot: number;
}

export interface TexasPlayerPublic {
  playerId: string;
  chips: number;
  /** Chips in front of this player on this street. */
  bet: number;
  dealtIn: boolean;
  folded: boolean;
  allIn: boolean;
  /** `move` belongs to this street; otherwise it is what they did last. */
  acted: boolean;
  /** Let the clock run out, so the next turns are short until they come back. */
  away: boolean;
  /** Has no chips left and may still buy in again. */
  canRebuy: boolean;
  rebuys: number;
  move?: TexasMove;
  /** Face up: everybody's once the betting is over, or shown by choice. */
  cards?: PlayingCard[];
  handName?: LocalizedText;
  bestFive?: PlayingCard[];
  /** Percent, while an all-in is being run out. */
  winChance?: number;
  /** Chips gained or lost in this hand, once it is over. */
  handNet?: number;
}

export interface TexasPublicState {
  phase: TexasPhase;
  /** The street the cards are on; stays put during showdown and rebuy. */
  street: TexasStreet;
  handNumber: number;
  /** The hand after which the session is settled; null while it is open-ended. */
  finalHand: number | null;
  /** The host has called the last hand early. */
  lastHandCalled: boolean;
  smallBlind: number;
  bigBlind: number;
  nextBlinds?: { inHands: number; smallBlind: number; bigBlind: number };
  startingChips: number;
  dealerId: string;
  smallBlindId: string;
  bigBlindId: string;
  activePlayerId: string | null;
  /** Nobody can bet any more: hands are face up and the board is dealt to the end. */
  handsUp: boolean;
  communityCards: PlayingCard[];
  pot: number;
  /** Main pot first. More than one entry only when somebody is all-in. */
  pots: TexasPot[];
  currentBet: number;
  players: TexasPlayerPublic[];
  results?: TexasPotResult[];
  /** At showdown: who has asked to go on, and how many answers it takes. */
  readyIds: string[];
  waitingForIds: string[];
  rankings?: TexasRanking[];
  phaseDeadline?: number;
}

export interface TexasTurn {
  toCall: number;
  canRaise: boolean;
  minRaiseTo: number;
  maxRaiseTo: number;
}

export interface TexasPrivateState {
  playerId: string;
  holeCards: PlayingCard[];
  handName?: LocalizedText;
  /** The cards behind `handName`, once there are five to choose from. */
  bestFive?: PlayingCard[];
  /** Set on this player's turn. */
  turn?: TexasTurn;
  /** May choose a plan for the next turn now. */
  canPlan: boolean;
  plan: TexasPlan | null;
  /** May turn the hole cards face up for everybody. */
  canShow: boolean;
}
