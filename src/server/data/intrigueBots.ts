import {
  INTRIGUE_MOVES,
  claimedRole,
  intrigueCanBet,
  intrigueLiving,
  intrigueObstacle,
  intrigueTargets,
  type IntrigueAction,
  type IntrigueMove,
  type IntriguePrivateState,
  type IntriguePublicState,
  type IntrigueRole,
} from '../../shared/types/intrigue.js';
import { randomInt } from '../lib/random.js';
import {
  OTHERS_CHALLENGE,
  afterMove,
  belief,
  blockRisk,
  challengeRisk,
  chanceOf,
  hasStopped,
  withCoins,
  withoutCard,
  type IntrigueClaimKind,
  type SeatView,
  type Table,
} from './intrigueOdds.js';

/**
 * How an AI plays at court. It sees exactly what a guest in its seat sees: the public table and
 * its own cards. Everything is weighed in one currency, its chance of winning the match.
 */
interface Temper {
  /** The thrill of an untrue claim, as a share of the present chance of winning. */
  daring: number;
  /** The same for a challenge. */
  doubt: number;
  /** And for hitting back at whoever struck last. */
  grudge: number;
}

const TEMPERS: readonly Temper[] = [
  { daring: 0.08, doubt: 0.07, grudge: 0.05 },
  { daring: 0.06, doubt: 0.11, grudge: 0.03 },
  { daring: 0.08, doubt: 0.09, grudge: 0.09 },
  { daring: 0.06, doubt: 0.08, grudge: 0.04 },
  { daring: 0.1, doubt: 0.1, grudge: 0.07 },
];

/** Striking helps the others as much as oneself, so sober players would wait forever. These enjoy it. */
const ATTACK_JOY = 0.53;
/** Coins that only change hands bring nobody closer to the end. */
const THEFT_JOY = -0.03;
/** Trying again what somebody has just stopped looks foolish. */
const FOLLY = -0.12;

const ROLE_WORTH: Record<IntrigueRole, number> = {
  treasurer: 0.1,
  assassin: 0.05,
  thief: 0.05,
  envoy: 0.04,
  bodyguard: 0.04,
};
/** The second of two equal cards. */
const TWIN = 0.2;

/** The spread of choices, as a share of the present chance: at 0 every AI would always make its best one. */
const WHIM = 0.039;
const WOBBLE = 0.058;

interface Seat extends SeatView {
  temper: Temper;
  table: Table;
  /** The present chance of winning. */
  chance: number;
}

const random = () => randomInt(1_000_000) / 1_000_000;
const average = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

function temperOf(seatId: string): Temper {
  let hash = 0;
  for (const ch of seatId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TEMPERS[hash % TEMPERS.length];
}

function takeSeat(pub: IntriguePublicState, { playerId: me, hand }: IntriguePrivateState): Seat {
  const living = intrigueLiving(pub);
  const table = Object.fromEntries(living.map((id) => [id, { cards: pub.players[id].cards, coins: pub.players[id].coins }]));
  return { pub, me, hand, temper: temperOf(me), living, table, chance: chanceOf(me, table) };
}

export function chooseIntrigueAction(pub: IntriguePublicState, priv: IntriguePrivateState): IntrigueAction | null {
  const { playerId: me } = priv;
  const { step } = pub;
  if (intrigueCanBet(pub, me)) return { type: 'bet', onId: likelyWinner(takeSeat(pub, priv)) };
  switch (pub.phase) {
    case 'peek':
      return pub.readyIds.includes(me) ? null : { type: 'ready' };
    case 'turn':
      return pub.currentPlayerId === me ? { type: 'move', step, ...chooseMove(takeSeat(pub, priv)) } : null;
    case 'claim':
    case 'last_word':
    case 'block':
      return pub.window?.askedIds.includes(me) && !pub.window.passedIds.includes(me)
        ? { ...chooseObjection(takeSeat(pub, priv)), step }
        : null;
    case 'lose_card':
      return pub.losing?.playerId === me ? { type: 'lose', step, card: leastWanted(pub, priv) } : null;
    case 'exchange':
      return pub.currentPlayerId === me ? { type: 'keep', step, cards: bestKeep(priv) } : null;
    default:
      return null;
  }
}

/** Some other player loses a card, and nobody knows yet which one. */
function chanceIfAnotherLoses({ me, living }: Seat, table: Table, notId: string): number {
  const others = living.filter((id) => id !== me && id !== notId);
  return others.length > 0 ? average(others.map((id) => chanceOf(me, withoutCard(table, id)))) : chanceOf(me, table);
}

/** Good choices are likely, not certain, so that an AI cannot be read like a book. */
function pickByValue<T extends { value: number }>(options: readonly T[], { chance }: Seat, spread: number): T {
  const best = Math.max(...options.map((o) => o.value));
  const weights = options.map((o) => Math.exp((o.value - best) / (chance * spread)));
  let left = random() * weights.reduce((a, b) => a + b, 0);
  return options.find((_, i) => (left -= weights[i]) <= 0) ?? options[options.length - 1];
}

// ------------------------------------------------------------------ a turn

interface Option {
  move: IntrigueMove;
  targetId?: string;
  value: number;
}

function chooseMove(seat: Seat): Omit<Option, 'value'> {
  const { pub, me } = seat;
  const options = (Object.keys(INTRIGUE_MOVES) as IntrigueMove[])
    .filter((move) => intrigueObstacle(pub, me, move) === null)
    .flatMap((move): Option[] =>
      INTRIGUE_MOVES[move].targeted
        ? intrigueTargets(pub, me, move).map((targetId) => ({ move, targetId, value: moveValue(seat, move, targetId) }))
        : [{ move, value: moveValue(seat, move) }],
    );
  const { move, targetId } = pickByValue(options, seat, WHIM);
  return { move, ...(targetId && { targetId }) };
}

function moveValue(seat: Seat, move: IntrigueMove, targetId?: string): number {
  const { me, hand, table, temper, chance } = seat;
  const paid = withCoins(table, me, -INTRIGUE_MOVES[move].cost);
  const done = afterMove(paid, me, move, targetId);
  const blocked = blockRisk(seat, move, targetId);
  const value = (1 - blocked) * chanceOf(me, done) + blocked * chanceOf(me, paid) + chance * appeal(seat, move, blocked, targetId);
  const role = claimedRole(move);
  if (!role) return value;
  const risk = challengeRisk(seat, role, role, targetId);
  // A challenge to the truth costs somebody else a card.
  if (hand.includes(role)) return (1 - risk) * value + risk * chanceIfAnotherLoses(seat, done, me);
  return (1 - risk) * value + risk * chanceOf(me, withoutCard(table, me)) + chance * temper.daring;
}

/** What cards and coins on the table do not show, as a share of the present chance. */
function appeal({ pub, me, hand, temper, living }: Seat, move: IntrigueMove, blocked: number, targetId?: string): number {
  const blockers = targetId ? [targetId] : living.filter((id) => id !== me);
  if (blockers.some((id) => hasStopped(pub, id, move))) return FOLLY;
  const succeeds = 1 - blocked;
  const revenge = targetId && hasStruck(pub, targetId, me) ? temper.grudge * succeeds : 0;
  switch (move) {
    case 'banish':
    case 'assassin':
      return ATTACK_JOY * succeeds + revenge;
    case 'thief':
      return THEFT_JOY + revenge;
    case 'envoy':
      // Better cards, and a fresh start for somebody who has claimed too much.
      return 0.6 * Math.max(0, 0.14 - handWorth(hand)) + 0.03 * Math.max(0, pub.players[me].claims.length - 1);
    default:
      return 0;
  }
}

const hasStruck = (pub: IntriguePublicState, id: string, me: string) =>
  pub.log.some(
    (play) => (play.actorId === id && play.targetId === me) || play.challenges.some((c) => c.challengerId === id && c.accusedId === me),
  );

// ------------------------------------------------------------------ objections

type Objection = { type: 'pass' } | { type: 'challenge' } | { type: 'block'; role: IntrigueRole };

function chooseObjection(seat: Seat): Objection {
  const { pub, me, hand, table, temper, chance } = seat;
  const window = pub.window!;
  const { move, targetId, block, actorId } = pub.play!;
  const done = afterMove(table, actorId, move, targetId);
  const accusedId = block?.playerId ?? actorId;
  const role = block?.role ?? claimedRole(move);
  /** The table if the claim stands, and if it turns out to be a lie. */
  const stands = block ? table : done;
  const caught = withoutCard(block ? done : withCoins(table, actorId, INTRIGUE_MOVES[move].cost), accusedId);
  const holds = role ? belief(pub, accusedId, role, hand, true) : 1;

  const undecided = window.askedIds.filter((id) => id !== me && !window.passedIds.includes(id)).length;
  // Somebody else may take the risk.
  const byOthers = window.mayChallenge ? 1 - (1 - OTHERS_CHALLENGE) ** undecided : 0;
  const passed =
    (1 - byOthers) * chanceOf(me, stands) +
    byOthers * ((1 - holds) * chanceOf(me, caught) + holds * chanceIfAnotherLoses(seat, stands, accusedId));
  const options: { objection: Objection; value: number }[] = [{ objection: { type: 'pass' }, value: passed }];

  const lyingBlock = (as: IntrigueRole, before: Table, after: Table) => {
    const risk = challengeRisk(seat, as, blockClaim(move));
    return (1 - risk) * chanceOf(me, before) + risk * chanceOf(me, withoutCard(after, me)) + chance * temper.daring;
  };
  const honestBlock = (as: IntrigueRole) => {
    const risk = challengeRisk(seat, as, blockClaim(move));
    return (1 - risk) * chanceOf(me, table) + risk * chanceOf(me, withoutCard(table, actorId));
  };
  if (window.mayBlockIds.includes(me)) {
    for (const as of window.blockRoles) {
      const value = hand.includes(as) ? honestBlock(as) : lyingBlock(as, table, done);
      options.push({ objection: { type: 'block', role: as }, value });
    }
  }

  if (window.mayChallenge && holds < 1) {
    // Whoever survives a wrong challenge to an assassin still has a bodyguard to claim.
    const mayStillBlock = !block && move === 'assassin' && targetId === me && hand.length > 1;
    const wrong = mayStillBlock
      ? lyingBlock('bodyguard', withoutCard(table, me), withoutCard(done, me))
      : chanceOf(me, withoutCard(stands, me));
    options.push({ objection: { type: 'challenge' }, value: (1 - holds) * chanceOf(me, caught) + holds * wrong + chance * temper.doubt });
  }
  return pickByValue(options, seat, WOBBLE).objection;
}

const blockClaim = (move: IntrigueMove) => `block_${move}` as IntrigueClaimKind;

// ------------------------------------------------------------------ cards and bets

const handWorth = (hand: readonly IntrigueRole[]) =>
  hand.reduce((sum, role, i) => sum + ROLE_WORTH[role] * (hand.indexOf(role) === i ? 1 : TWIN), 0);

/** A role already claimed is worth keeping, and nobody should be able to work out the choice. */
function leastWanted({ players }: IntriguePublicState, { playerId, hand }: IntriguePrivateState): number {
  const claimed = (role: IntrigueRole) => players[playerId].claims.some((c) => c.role === role);
  const wish = hand.map((role) => ROLE_WORTH[role] + (claimed(role) ? 0.05 : 0) + random() * 0.05);
  return wish.indexOf(Math.min(...wish));
}

function bestKeep({ hand, drawn }: IntriguePrivateState): number[] {
  const all = [...hand, ...drawn];
  const sets =
    hand.length === 1
      ? all.map((_, i) => [i])
      : all.flatMap((_, i) => all.slice(i + 1).map((__, j) => [i, i + 1 + j]));
  const worth = (cards: number[]) => handWorth(cards.map((i) => all[i]));
  return sets.reduce((best, cards) => (worth(cards) > worth(best) ? cards : best));
}

function likelyWinner({ living, table }: Seat): string {
  const chances = living.map((id) => chanceOf(id, table) * (0.9 + random() * 0.2));
  return living[chances.indexOf(Math.max(...chances))];
}
