import {
  MONOPOLY_BAIL,
  MONOPOLY_PROPERTIES,
  canBuildOn,
  groupTiles,
  isIn,
  minBidOf,
  ownedTiles,
  propertyAt,
  rentOf,
  streetRent,
  suggestSales,
  worthOf,
  type MonopolyAction,
  type MonopolyHolding,
  type MonopolyPlayer,
  type MonopolyProperty,
} from '../../shared/types/monopoly.js';
import type { MonopolyState } from '../games/monopoly.js';
import { randomInt } from '../lib/random.js';

/** AI players leave each other this long before the next bid, so people can follow and join in. */
const BID_PAUSE_MS = 1_300;
/** How often somebody lands on a given tile, per turn. */
const LANDING = 1.17 / 28;
const TYPICAL_PIPS = 7;
/** Nobody wants to hear the same offer all evening. */
const MAX_REFUSALS = 2;

const roundTo100 = (n: number) => Math.floor(n / 100) * 100;

/** The same seat judges the same thing the same way, but seats differ by up to 12%. */
function taste(s: MonopolyState, id: string, tile: number): number {
  const seat = s.players.findIndex((p) => p.playerId === id);
  return 1 + (((seat * 7 + tile * 5 + s.round * 3) % 25) - 12) / 100;
}

const visitsLeft = (s: MonopolyState) =>
  (s.players.filter(isIn).length - 1) * (s.maxRounds - s.round + 1) * LANDING;

/** Rent per visit from all of a player's property. */
const income = (s: MonopolyState, holdings: Record<number, MonopolyHolding>, id: string) =>
  ownedTiles(holdings, id).reduce(
    (sum, t) => sum + rentOf(holdings, t, TYPICAL_PIPS, s.options.partyTurboRent),
    0,
  );

/** What having this property is worth to a player until the end, including the set it makes. */
function valueTo(s: MonopolyState, id: string, tile: MonopolyProperty): number {
  const without = { ...s.properties, [tile.index]: { ...s.properties[tile.index], ownerId: null } };
  const having = { ...s.properties, [tile.index]: { ...s.properties[tile.index], ownerId: id } };
  const gain = income(s, having, id) - income(s, without, id);
  return worthOf(s.properties, tile) + gain * visitsLeft(s);
}

/** Cash to keep for the next bad landing. */
function reserve(s: MonopolyState, id: string): number {
  const rents = MONOPOLY_PROPERTIES.filter((t) => {
    const { ownerId } = s.properties[t.index];
    return ownerId && ownerId !== id;
  }).map((t) => rentOf(s.properties, t, TYPICAL_PIPS, s.options.partyTurboRent));
  if (rents.length === 0) return 200;
  return Math.max(200, (rents.reduce((a, b) => a + b, 0) / rents.length) * 1.5);
}

export function monopolyBotAction(s: MonopolyState, botId: string): MonopolyAction | null {
  const me = s.players.find((p) => p.playerId === botId);
  if (!me || !isIn(me)) return null;
  if (s.phase === 'auction') return bidOrLeave(s, me);
  if (s.phase === 'offer') {
    return s.offer!.toId === botId ? { type: 'answer', turn: s.turn, accept: likesOffer(s, me) } : null;
  }
  if (s.players[s.cursor] !== me) return null;
  switch (s.phase) {
    case 'roll':
      return beforeRolling(s, me);
    case 'buy':
      return { type: wantsToBuy(s, me) ? 'buy' : 'decline', turn: s.turn };
    case 'debt':
      return {
        type: 'sell',
        turn: s.turn,
        sales: suggestSales(s.properties, botId, s.debt!.amount - me.cash),
      };
    default:
      return null;
  }
}

function bidOrLeave(s: MonopolyState, me: MonopolyPlayer): MonopolyAction | null {
  const auction = s.auction!;
  const id = me.playerId;
  if (auction.leaderId === id || auction.outIds.includes(id)) return null;
  const tile = propertyAt(auction.tile)!;
  const limit = roundTo100(
    Math.min(valueTo(s, id, tile) * taste(s, id, tile.index), me.cash - reserve(s, id) / 2),
  );
  const least = minBidOf(auction);
  if (limit < least) return { type: 'leave', auction: auction.no };
  if (auction.leaderId && Date.now() - auction.movedAt < BID_PAUSE_MS) return null;
  const jump = roundTo100(((limit - least) * randomInt(50)) / 100);
  return { type: 'bid', auction: auction.no, amount: least + jump };
}

function wantsToBuy(s: MonopolyState, me: MonopolyPlayer): boolean {
  const tile = propertyAt(me.position)!;
  const left = me.cash - tile.price;
  const makesSet = valueTo(s, me.playerId, tile) > tile.price * 1.5;
  if (left < (makesSet ? 0 : reserve(s, me.playerId))) return false;
  // When nobody else could pay much, it is cheaper to let it go to auction.
  const rivals = s.players.filter((p) => isIn(p) && p !== me && !s.awayIds.includes(p.playerId));
  return Math.max(...rivals.map((p) => p.cash)) > tile.price * 0.7;
}

function likesOffer(s: MonopolyState, me: MonopolyPlayer): boolean {
  const { tile: index, price } = s.offer!;
  const tile = propertyAt(index)!;
  return price >= valueTo(s, me.playerId, tile) * 1.15 * taste(s, me.playerId, index);
}

function beforeRolling(s: MonopolyState, me: MonopolyPlayer): MonopolyAction {
  const { turn } = s;
  if (me.inJail && me.pardons > 0) return { type: 'bail', turn, pay: 'card' };
  const spare = me.cash - reserve(s, me.playerId);
  if (me.inJail && spare > MONOPOLY_BAIL * 2) return { type: 'bail', turn, pay: 'cash' };
  if (!s.extraUsed) {
    const extra = tryOffer(s, me, spare) ?? tryBuilding(s, me, spare);
    if (extra) return extra;
  }
  return { type: 'roll', turn };
}

function tryBuilding(s: MonopolyState, me: MonopolyPlayer, spare: number): MonopolyAction | null {
  const gain = (tile: MonopolyProperty): number => {
    if (tile.kind !== 'street' || !canBuildOn(s.properties, me, tile)) return 0;
    const { floors } = s.properties[tile.index];
    const whole = groupTiles(tile.group).every((t) => s.properties[t.index].ownerId === me.playerId);
    const rent = (n: number) => streetRent(tile, n, whole, s.options.partyTurboRent);
    return tile.floorCost <= spare ? (rent(floors + 1) - rent(floors)) / tile.floorCost : 0;
  };
  const [best] = [...MONOPOLY_PROPERTIES].sort((a, b) => gain(b) - gain(a));
  return gain(best) > 0 ? { type: 'build', turn: s.turn, tile: best.index } : null;
}

/** Tries to complete a set by buying the missing street from its owner. */
function tryOffer(s: MonopolyState, me: MonopolyPlayer, spare: number): MonopolyAction | null {
  const id = me.playerId;
  for (const tile of ownedTiles(s.properties, id)) {
    if (tile.kind !== 'street') continue;
    const missing = groupTiles(tile.group).filter((t) => s.properties[t.index].ownerId !== id);
    if (missing.length !== 1 || !s.properties[missing[0].index].ownerId) continue;
    const [wanted] = missing;
    const refused = s.refusals[`${id}:${wanted.index}`];
    if (refused && refused.times >= MAX_REFUSALS) continue;
    const most = Math.min(valueTo(s, id, wanted) * 0.95, spare);
    const start = Math.max(worthOf(s.properties, wanted) * 1.2, (refused?.price ?? 0) * 1.25);
    const price = roundTo100(start + ((most - start) * randomInt(60)) / 100);
    if (most >= start && price > 0) return { type: 'offer', turn: s.turn, tile: wanted.index, price };
  }
  return null;
}
