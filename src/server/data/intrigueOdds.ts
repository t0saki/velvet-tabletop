import {
  INTRIGUE_COPIES,
  INTRIGUE_MOVES,
  INTRIGUE_ROLES,
  intrigueLiving,
  intrigueOpenCount,
  type IntrigueActiveRole,
  type IntrigueMove,
  type IntriguePublicState,
  type IntrigueRole,
} from '../../shared/types/intrigue.js';

/**
 * What an AI at court believes: who is winning, who holds what, and what others will do about it.
 * The numbers were fitted to many thousand matches of the AI players among themselves.
 */

// A player's strength, on a logarithmic scale. The chance of winning is its share of everybody's.
/** What a second card adds, by the number of players still in. The strongest is everybody's target. */
const SECOND_CARD = [0, 0, 1.09, 0.83, 0.73, 0.78, 0.83];
const COIN = 0.031;
/** Between the last two, money decides. */
const DUEL_COIN = 0.18;
/** Coins beyond the price of a banishment only make their owner a target. */
const SPARE_COIN = 0.015;
const CAN_BANISH = 0.07;

/** The log-odds that a claim just made is true, before looking at the cards that are out. */
const TRUST: Record<IntrigueRole, number> = { treasurer: 1.02, assassin: 2, thief: 0.38, envoy: 0.53, bodyguard: 3.2 };
/** Added for a player's last card. Few risk it on a lie, except for the bodyguard: then all is lost anyway. */
const TRUST_LAST_CARD: Record<IntrigueRole, number> = {
  treasurer: 1.92,
  assassin: 2.54,
  thief: 1.2,
  envoy: 0.15,
  bodyguard: -4.09,
};
const TRUST_PER_OTHER_CLAIM = -0.53;
/** How much the cards in sight say about a claim just made: careful liars look at them too. */
const SIGHT = 0.4;

// The same for a role somebody may hold without having claimed it right now.
const HELD_IF_CLAIMED = 1.69;
const HELD_PER_OTHER_CLAIM = -0.67;
const HELD_SIGHT = 0.9;
/** How much of a card each rival claim to the same role takes away. */
const RIVAL_CLAIM = 0.25;

export type IntrigueClaimKind = IntrigueActiveRole | 'block_aid' | 'block_thief' | 'block_assassin';
/** The log-odds that somebody challenges a claim. */
const CALLED: Record<IntrigueClaimKind, number> = {
  treasurer: -0.87,
  assassin: -0.25,
  thief: -1.32,
  envoy: -1.13,
  block_aid: -0.98,
  block_thief: -0.62,
  block_assassin: 1.36,
};
/** The more believable it looks from outside, the safer. */
const CALLED_IF_BELIEVABLE = -1.03;
const CALLED_PER_PLAYER = 0.04;
/** Somebody about to lose the last card has nothing to fear from a challenge. */
const CALLED_BY_DOOMED = 0.58;

/** How often somebody who cannot block does it all the same. */
const LYING_BLOCK: Partial<Record<IntrigueMove, number>> = { aid: 0.41, thief: 0.51, assassin: 0.41 };
/** How often somebody who can block does. */
const HONEST_BLOCK = 0.85;
/** How often somebody who has just stopped this kind of move stops it again. */
const BLOCKS_AGAIN = 0.95;
/** How often one of the others challenges, so that this seat need not. */
export const OTHERS_CHALLENGE = 0.08;

export interface Standing {
  cards: number;
  coins: number;
}
export type Table = Record<string, Standing>;

/** What a guest in this seat can see. */
export interface SeatView {
  pub: IntriguePublicState;
  me: string;
  hand: readonly IntrigueRole[];
  living: string[];
}

const oddsToChance = (logOdds: number) => 1 / (1 + Math.exp(-logOdds));

// ------------------------------------------------------------------ the chance of winning

function strength({ cards, coins }: Standing, players: number): number {
  if (cards === 0) return 0;
  const purse = Math.min(coins, 7) * (players === 2 ? DUEL_COIN : COIN) + Math.max(0, coins - 7) * SPARE_COIN;
  return Math.exp((cards - 1) * SECOND_CARD[players] + purse + (coins >= 7 ? CAN_BANISH : 0));
}

export function chanceOf(id: string, table: Table): number {
  if (!table[id]?.cards) return 0;
  const players = Object.values(table).filter((p) => p.cards > 0);
  return strength(table[id], players.length) / players.reduce((sum, p) => sum + strength(p, players.length), 0);
}

export const withoutCard = (table: Table, id: string): Table => ({
  ...table,
  [id]: { ...table[id], cards: Math.max(0, table[id].cards - 1) },
});

export const withCoins = (table: Table, id: string, change: number): Table => ({
  ...table,
  [id]: { ...table[id], coins: Math.max(0, table[id].coins + change) },
});

/** The table once a move that is already paid for has gone through. */
export function afterMove(table: Table, actorId: string, move: IntrigueMove, targetId?: string): Table {
  if (!targetId) return withCoins(table, actorId, INTRIGUE_MOVES[move].gain);
  if (move !== 'thief') return withoutCard(table, targetId);
  const taken = Math.min(INTRIGUE_MOVES.thief.gain, table[targetId].coins);
  return withCoins(withCoins(table, targetId, -taken), actorId, taken);
}

// ------------------------------------------------------------------ beliefs

/** Chance that `cards` cards drawn from `unseen`, of which `copies` fit, hold at least one of them. */
function chanceOfOne(copies: number, unseen: number, cards: number): number {
  let none = 1;
  for (let i = 0; i < cards; i++) none *= Math.max(0, unseen - copies - i) / Math.max(1, unseen - i);
  return 1 - none;
}

/** How likely `id` holds `role` for somebody who knows the table and the cards in `known`. `justNow` they say so. */
export function belief(pub: IntriguePublicState, id: string, role: IntrigueRole, known: readonly IntrigueRole[], justNow = false): number {
  const { cards, claims } = pub.players[id];
  const claim = claims.find((c) => c.role === role);
  if (claim?.exposed) return 0;
  const left = (r: IntrigueRole) => INTRIGUE_COPIES - intrigueOpenCount(pub, r) - known.filter((k) => k === r).length;
  const unseen = INTRIGUE_ROLES.reduce((sum, r) => sum + left(r), 0);
  // Two others who claim the same role leave little room for a third.
  const rivals = intrigueLiving(pub).filter(
    (other) => other !== id && pub.players[other].claims.some((c) => c.role === role && !c.exposed),
  ).length;
  const prior = chanceOfOne(Math.max(0, left(role) - RIVAL_CLAIM * rivals), unseen, cards);
  if (prior <= 0 || prior >= 1) return prior;
  const sight = Math.log(prior / (1 - prior));
  const others = claims.filter((c) => c.role !== role && !c.exposed).length;
  return oddsToChance(
    justNow
      ? SIGHT * sight + TRUST[role] + (cards === 1 ? TRUST_LAST_CARD[role] : 0) + TRUST_PER_OTHER_CLAIM * others
      : HELD_SIGHT * sight + (claim ? HELD_IF_CLAIMED : 0) + HELD_PER_OTHER_CLAIM * others,
  );
}

/** How likely somebody challenges when this seat claims `role`, judged from outside its hand. */
export function challengeRisk(
  { pub, me, living }: SeatView,
  role: IntrigueRole,
  claim: IntrigueClaimKind,
  targetId?: string,
): number {
  const player = pub.players[me];
  if (player.claims.some((c) => c.role === role && c.exposed)) return 1;
  const claims = [...player.claims.filter((c) => c.role !== role), { role, exposed: false }];
  const believable = belief({ ...pub, players: { ...pub.players, [me]: { ...player, claims } } }, me, role, []);
  const doomed = claim === 'assassin' && targetId !== undefined && pub.players[targetId].cards === 1;
  return oddsToChance(
    CALLED[claim] + CALLED_IF_BELIEVABLE * believable + CALLED_PER_PLAYER * (living.length - 3) + (doomed ? CALLED_BY_DOOMED : 0),
  );
}

/** Not everybody who could block does, and some who cannot will say so anyway. */
export function blockRisk({ pub, me, hand, living }: SeatView, move: IntrigueMove, targetId?: string): number {
  const { blockedBy } = INTRIGUE_MOVES[move];
  if (blockedBy.length === 0) return 0;
  const blockers = targetId ? [targetId] : living.filter((id) => id !== me);
  const free = (id: string) =>
    hasStopped(pub, id, move)
      ? 1 - BLOCKS_AGAIN
      : blockedBy.reduce((all, role) => all * (1 - HONEST_BLOCK * belief(pub, id, role, hand)), 1 - (LYING_BLOCK[move] ?? 0));
  return 1 - blockers.reduce((all, id) => all * free(id), 1);
}

/** Whether `id` got away with blocking this move lately and may still have the card for it. */
export const hasStopped = (pub: IntriguePublicState, id: string, move: IntrigueMove) =>
  pub.log.some(
    ({ move: past, result, block }) =>
      past === move &&
      result === 'blocked' &&
      block?.playerId === id &&
      pub.players[id].claims.some((c) => c.role === block.role && !c.exposed),
  );
