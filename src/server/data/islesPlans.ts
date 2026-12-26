import {
  ISLES_COSTS,
  ISLES_PIECES,
  ISLES_RESOURCES,
  ISLES_ROAD_TITLE_FROM,
  cardCount,
  exchangeRates,
  isFreeSpot,
  mergeCards,
  noCards,
  ownerOfSpot,
  pipsOf,
  roadLengthOf,
  roadPaths,
  townSpots,
  type IslesBuildable,
  type IslesCards,
  type IslesResource,
} from '../../shared/types/isles.js';
import { mapOf, openPoints, totalPoints, type IslesPlayer, type IslesState } from './islesTable.js';

/** How an AI player likes to win. Every seat is a little different. */
export interface IslesCharacter {
  /** Weight of each resource when choosing places. */
  taste: IslesCards;
  roads: number;
  chance: number;
  /** How much better a trade must leave it, as a factor. */
  greed: number;
}

/** Something to save up for, with everything it still costs and the next thing to buy for it. */
export interface IslesPlan {
  value: number;
  cost: IslesCards;
  next: IslesBuildable;
  /** The corner or path of `next`; -1 for a chance card. */
  at: number;
}

/** Points a card is worth in the long run: a village costs four and brings one point and its income. */
const CARD_WORTH = 0.13;
/** Roughly how many throws the leader needs for a point. */
const THROWS_PER_POINT = 7;
const WINS = 50;
/** Beyond this, somebody else is usually there first. */
const MAX_ROADS_AHEAD = 3;
const HORIZON = 60;
/** Weighs a small thing now against a big thing later. */
const PATIENCE = 5;

/** Expected cards per throw. */
export function incomeAt(s: IslesState, spot: number): IslesCards {
  const income = noCards();
  for (const hex of mapOf(s).spots[spot].hexes) {
    const kind = s.island.terrain[hex];
    if (kind !== 'desert') income[kind] += pipsOf(s.island.numbers[hex]) / 36;
  }
  return income;
}

function incomeOf(s: IslesState, p: IslesPlayer): IslesCards {
  let income = noCards();
  for (const spot of [...p.villages, ...p.towns, ...p.towns]) income = mergeCards(income, incomeAt(s, spot));
  return income;
}

export const leadingPoints = (s: IslesState): number => Math.max(...s.players.map((p) => openPoints(s, p)));

/** Throws until this hand can pay, trading what is left over with the bank. */
function throwsUntil(hand: IslesCards, cost: IslesCards, income: IslesCards, rates: IslesCards): number {
  for (let t = 0; t < HORIZON; t++) {
    let missing = 0;
    let spare = 0;
    for (const r of ISLES_RESOURCES) {
      const left = hand[r] + income[r] * t - cost[r];
      if (left < 0) missing -= left;
      else spare += t === 0 ? Math.floor(left / rates[r]) : left / rates[r];
    }
    if (spare >= missing - 1e-9) return t;
  }
  return HORIZON;
}

/** Free roads needed to reach every corner, and the first path on the way. */
function waysOut(s: IslesState, me: IslesPlayer): Map<number, { roads: number; first: number }> {
  const map = mapOf(s);
  const reached = new Map<number, { roads: number; first: number }>();
  const passable = (spot: number) => {
    const owner = ownerOfSpot(s.players, spot);
    return !owner || owner.playerId === me.playerId;
  };
  let edge: number[] = [];
  for (const path of me.roads) {
    for (const spot of map.paths[path].ends) {
      if (reached.has(spot)) continue;
      reached.set(spot, { roads: 0, first: -1 });
      if (passable(spot)) edge.push(spot);
    }
  }
  const taken = new Set(s.players.flatMap((p) => p.roads));
  for (let roads = 1; roads <= MAX_ROADS_AHEAD; roads++) {
    const nextEdge: number[] = [];
    for (const from of edge) {
      for (const path of map.spots[from].paths) {
        const [a, b] = map.paths[path].ends;
        const to = a === from ? b : a;
        if (taken.has(path) || reached.has(to)) continue;
        reached.set(to, { roads, first: roads === 1 ? path : reached.get(from)!.first });
        if (passable(to)) nextEdge.push(to);
      }
    }
    edge = nextEdge;
  }
  return reached;
}

const roadsCost = (count: number): IslesCards => ({ ...noCards(), wood: count, brick: count });

/** The road that brings this player closest to the title, and how many it takes. */
function towardsRoadTitle(s: IslesState, me: IslesPlayer): { roads: number; path: number } | null {
  if (s.longestRoadId === me.playerId) return null;
  const longest = Math.max(ISLES_ROAD_TITLE_FROM - 1, ...s.players.filter((p) => p !== me).map((p) => p.roadLength));
  const need = longest + 1 - me.roadLength;
  if (need > MAX_ROADS_AHEAD || me.roads.length + need > ISLES_PIECES.road) return null;
  const map = mapOf(s);
  const longer = roadPaths(map, s.players, me).find(
    (path) => roadLengthOf(map, s.players, { ...me, roads: [...me.roads, path] }) > me.roadLength,
  );
  return longer === undefined ? null : { roads: need, path: longer };
}

/** Everything one player could work towards, seen from their seat. */
export class IslesOutlook {
  readonly plans: IslesPlan[] = [];
  readonly rates: IslesCards;
  private readonly income: IslesCards;

  constructor(
    private readonly s: IslesState,
    private readonly me: IslesPlayer,
    private readonly character: IslesCharacter,
  ) {
    this.income = incomeOf(s, me);
    this.rates = exchangeRates(mapOf(s), s.island, me);
    this.planTowns();
    this.planVillages();
    this.planRoadTitle();
    this.planChance();
  }

  private points(gained: number): number {
    return totalPoints(this.s, this.me) + gained >= this.s.target ? WINS : gained;
  }

  /** What more income is worth until the end; new kinds of resources count more. */
  private growth(extra: IslesCards): number {
    const throwsLeft = Math.max(1, this.s.target - leadingPoints(this.s)) * THROWS_PER_POINT;
    const cards = ISLES_RESOURCES.reduce(
      (sum, r) => sum + extra[r] * this.character.taste[r] * (this.income[r] < 0.06 ? 1.5 : 1),
      0,
    );
    return cards * throwsLeft * CARD_WORTH;
  }

  private planTowns(): void {
    for (const spot of townSpots(this.me)) {
      const value = this.points(1) + this.growth(incomeAt(this.s, spot));
      this.plans.push({ value, cost: ISLES_COSTS.town, next: 'town', at: spot });
    }
  }

  private planVillages(): void {
    const { s, me } = this;
    if (me.villages.length >= ISLES_PIECES.village) return;
    const map = mapOf(s);
    for (const [spot, { roads, first }] of waysOut(s, me)) {
      if (!isFreeSpot(map, s.players, spot) || me.roads.length + roads > ISLES_PIECES.road) continue;
      const harbour = s.island.harbours.some((h) => map.paths[h.path].ends.includes(spot)) ? 0.3 : 0;
      const value = (this.points(1) + this.growth(incomeAt(s, spot)) + harbour) * 0.85 ** roads;
      this.plans.push({
        value,
        cost: mergeCards(ISLES_COSTS.village, roadsCost(roads)),
        next: roads === 0 ? 'village' : 'road',
        at: roads === 0 ? spot : first,
      });
    }
  }

  private planRoadTitle(): void {
    const way = towardsRoadTitle(this.s, this.me);
    if (!way) return;
    // Taking it from somebody costs them as much as it brings.
    const value = (this.points(2) + (this.s.longestRoadId ? 0.7 : 0)) * this.character.roads * 0.8 ** (way.roads - 1);
    this.plans.push({ value, cost: roadsCost(way.roads), next: 'road', at: way.path });
  }

  private planChance(): void {
    const { s, me } = this;
    if (s.deck.length === 0) return;
    const nearTitle = s.mostGuardsId !== me.playerId && me.guards >= 1 ? 0.35 : 0;
    const value = (0.55 + nearTitle) * this.character.chance;
    const oneAway = totalPoints(s, me) + 1 >= s.target;
    this.plans.push({ value: oneAway ? value * 4 : value, cost: ISLES_COSTS.chance, next: 'chance', at: -1 });
  }

  private promise(plan: IslesPlan, hand: IslesCards): number {
    return plan.value / (throwsUntil(hand, plan.cost, this.income, this.rates) + PATIENCE);
  }

  best(hand: IslesCards = this.me.cards): IslesPlan | null {
    let best: IslesPlan | null = null;
    let most = 0;
    for (const plan of this.plans) {
      const promise = this.promise(plan, hand);
      if (promise > most) [best, most] = [plan, promise];
    }
    return best;
  }

  /** How good things look with this hand. */
  worth(hand: IslesCards): number {
    const best = this.best(hand);
    return (best ? this.promise(best, hand) : 0) + Math.min(7, cardCount(hand)) * 0.004;
  }

  /** What a thing bought right now adds, on top of what the rest of the hand is worth. */
  gainNow(plan: IslesPlan): number {
    return plan.value / PATIENCE + this.worth(mergeCards(this.me.cards, plan.cost, -1));
  }

  payable(plan: IslesPlan, hand: IslesCards = this.me.cards): boolean {
    return throwsUntil(hand, plan.cost, noCards(), this.rates) === 0;
  }

  /** The kind to give to the bank so that this cost comes closer, and the kind to take. */
  exchangeFor(cost: IslesCards, bank: IslesCards): { give: IslesResource; get: IslesResource } | null {
    const hand = this.me.cards;
    const get = ISLES_RESOURCES.find((r) => hand[r] < cost[r] && bank[r] > 0);
    const spare = ISLES_RESOURCES.filter((r) => hand[r] - cost[r] >= this.rates[r]);
    if (!get || spare.length === 0) return null;
    const give = spare.reduce((a, b) => (this.rates[b] < this.rates[a] ? b : a));
    return { give, get };
  }
}
