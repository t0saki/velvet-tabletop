export interface IntrigueOptions {
  turnSeconds: number;
  objectionSeconds: number;
  /** Players who are out may look at everybody's cards. */
  outSeesAll: boolean;
}

/** Roles that do something on their owner's turn, and one that only protects. */
export type IntrigueActiveRole = 'treasurer' | 'assassin' | 'thief' | 'envoy';
export type IntrigueRole = IntrigueActiveRole | 'bodyguard';

export const INTRIGUE_ROLES: readonly IntrigueRole[] = ['treasurer', 'assassin', 'thief', 'envoy', 'bodyguard'];
export const INTRIGUE_COPIES = 3;
export const INTRIGUE_HAND = 2;
export const INTRIGUE_START_COINS = 2;
/** With this many coins a player has to banish somebody. */
export const INTRIGUE_MUST_BANISH = 10;

/** How long the answer to a challenge stays up. */
export const INTRIGUE_PROOF_MS = 3_000;

/** What can be done on a turn. A move with a role's name claims that role. */
export type IntrigueMove = 'wages' | 'aid' | 'banish' | IntrigueActiveRole;

export interface IntrigueMoveRule {
  cost: number;
  /** Coins the move brings in, at most. */
  gain: number;
  targeted: boolean;
  blockedBy: readonly IntrigueRole[];
}

export const INTRIGUE_MOVES: Record<IntrigueMove, IntrigueMoveRule> = {
  wages: { cost: 0, gain: 1, targeted: false, blockedBy: [] },
  aid: { cost: 0, gain: 2, targeted: false, blockedBy: ['treasurer'] },
  banish: { cost: 7, gain: 0, targeted: true, blockedBy: [] },
  treasurer: { cost: 0, gain: 3, targeted: false, blockedBy: [] },
  assassin: { cost: 3, gain: 0, targeted: true, blockedBy: ['bodyguard'] },
  thief: { cost: 0, gain: 2, targeted: true, blockedBy: ['thief', 'envoy'] },
  envoy: { cost: 0, gain: 0, targeted: false, blockedBy: [] },
};

export const isIntrigueRole = (value: unknown): value is IntrigueRole =>
  INTRIGUE_ROLES.includes(value as IntrigueRole);

/** The role a move claims, or null for the three moves that are open to everybody. */
export const claimedRole = (move: IntrigueMove): IntrigueActiveRole | null =>
  isIntrigueRole(move) ? move : null;

export type IntriguePhase =
  /** Everybody looks at their cards. */
  | 'peek'
  | 'turn'
  /** Objections to a move. */
  | 'claim'
  /** The claim was true; the target may still block. */
  | 'last_word'
  /** Objections to a block. */
  | 'block'
  /** Somebody challenged: a moment of suspense, then the answer. */
  | 'challenge'
  | 'proof'
  | 'lose_card'
  | 'card_lost'
  | 'exchange'
  | 'outcome'
  | 'game_over';

export interface IntrigueChallenge {
  challengerId: string;
  accusedId: string;
  role: IntrigueRole;
  on: 'move' | 'block';
  /** Whether the accused had the card. Missing until the answer is shown. */
  truthful?: boolean;
}

export type IntrigueLossReason = 'exposed' | 'wrong_challenge' | 'assassin' | 'banish';

export interface IntrigueLoss {
  playerId: string;
  reason: IntrigueLossReason;
  role: IntrigueRole;
  out: boolean;
  /** The clock ran out and the card on the left was turned. */
  timedOut?: boolean;
}

/** Everything that happened in one turn, in public. It grows while the turn goes on. */
export interface IntriguePlay {
  turn: number;
  actorId: string;
  move: IntrigueMove;
  targetId?: string;
  /** The clock ran out and the move was made for them. */
  timedOut?: boolean;
  block?: { playerId: string; role: IntrigueRole };
  /** At most one against the move, then one against the block. */
  challenges: IntrigueChallenge[];
  losses: IntrigueLoss[];
  /** Missing while the turn is going on. */
  result?: 'done' | 'exposed' | 'blocked';
  /** What the actor really got, for moves that bring coins. */
  coins?: number;
}

/** A role somebody has claimed and may still hold, or one they were shown not to have. */
export interface IntrigueClaim {
  role: IntrigueRole;
  exposed: boolean;
}

export interface IntrigueBet {
  /** Missing until they have made up their mind. */
  onId?: string;
  /** The last turn in which the bet can be made. */
  lastTurn: number;
}

export interface IntriguePlayer {
  coins: number;
  /** Cards still face down. */
  cards: number;
  /** Cards turned face up for good. */
  open: IntrigueRole[];
  claims: IntrigueClaim[];
  /** Set once they are out. */
  place?: number;
  /** For players who left without a place that scores. */
  bet?: IntrigueBet;
}

/** Who may object right now, and how. */
export interface IntrigueWindow {
  askedIds: string[];
  passedIds: string[];
  mayChallenge: boolean;
  mayBlockIds: string[];
  blockRoles: readonly IntrigueRole[];
}

export interface IntrigueRanking {
  playerId: string;
  place: number;
  points: number;
  /** How often this player claimed a role, and how often it was not true. */
  claims: number;
  lies: number;
}

export interface IntriguePublicState {
  phase: IntriguePhase;
  seatOrder: string[];
  players: Record<string, IntriguePlayer>;
  turn: number;
  /** Goes up whenever the table waits for something new; sent back with a move, so a late tap is harmless. */
  step: number;
  currentPlayerId: string | null;
  readyIds: string[];
  /** The turn that is going on; null while the current player decides. */
  play: IntriguePlay | null;
  window: IntrigueWindow | null;
  /** Who has to turn a card face up. */
  losing: { playerId: string; reason: IntrigueLossReason } | null;
  /** The last few finished turns, the latest one last. */
  log: IntriguePlay[];
  rankings: IntrigueRanking[] | null;
  /** Only when the match is over. */
  hands: Record<string, IntrigueRole[]> | null;
  phaseDeadline?: number;
}

export interface IntriguePrivateState {
  playerId: string;
  hand: IntrigueRole[];
  /** What the envoy brought, while its player chooses. */
  drawn: IntrigueRole[];
  /** Everybody's face-down cards, for a player who is out and has nothing left to decide. */
  court: Record<string, IntrigueRole[]> | null;
}

/** What a phone sends. `step` is the one its screen was showing. */
export type IntrigueAction =
  | { type: 'ready' }
  | { type: 'move'; step: number; move: IntrigueMove; targetId?: string }
  | { type: 'pass'; step: number }
  | { type: 'challenge'; step: number }
  | { type: 'block'; step: number; role: IntrigueRole }
  | { type: 'lose'; step: number; card: number }
  | { type: 'keep'; step: number; cards: number[] }
  | { type: 'bet'; onId: string };

type Table = Pick<IntriguePublicState, 'players' | 'seatOrder'>;

export const intrigueLiving = ({ players, seatOrder }: Table): string[] =>
  seatOrder.filter((id) => players[id].cards > 0);

/** Whom a move can be aimed at. A thief needs somebody with coins. */
export const intrigueTargets = (table: Table, actorId: string, move: IntrigueMove): string[] =>
  INTRIGUE_MOVES[move].targeted
    ? intrigueLiving(table).filter((id) => id !== actorId && (move !== 'thief' || table.players[id].coins > 0))
    : [];

/** Why a move cannot be made now, or null when it can. */
export function intrigueObstacle(
  table: Table,
  actorId: string,
  move: IntrigueMove,
): 'must_banish' | 'too_poor' | 'no_target' | null {
  const { coins } = table.players[actorId];
  const { cost, targeted } = INTRIGUE_MOVES[move];
  if (coins >= INTRIGUE_MUST_BANISH && move !== 'banish') return 'must_banish';
  if (coins < cost) return 'too_poor';
  return targeted && intrigueTargets(table, actorId, move).length === 0 ? 'no_target' : null;
}

/** How many cards of each role lie face up. */
export function intrigueOpenCount({ players }: Pick<Table, 'players'>, role: IntrigueRole): number {
  return Object.values(players).reduce((sum, p) => sum + p.open.filter((r) => r === role).length, 0);
}

/** Whether a player who is out can still say who will win. */
export const intrigueCanBet = (
  { players, turn, phase }: { players: Record<string, Pick<IntriguePlayer, 'bet'>>; turn: number; phase: IntriguePhase },
  id: string,
): boolean => {
  const { bet } = players[id];
  return bet !== undefined && !bet.onId && turn <= bet.lastTurn && phase !== 'game_over';
};

/** Whoever made the most untrue claims, if one player stands out. A single lie is nothing special. */
export function intrigueTopLiar(rankings: readonly IntrigueRanking[]): string | null {
  const [first, second] = [...rankings].sort((a, b) => b.lies - a.lies);
  return first.lies >= 2 && first.lies > second.lies ? first.playerId : null;
}

/** Party points by place: 3, 2, 1 for a full table; fewer players share out fewer points. */
export function intriguePointsFor(place: number, players: number): number {
  const podium = players >= 5 ? [3, 2, 1] : [2, 1];
  return podium[place - 1] ?? 0;
}
