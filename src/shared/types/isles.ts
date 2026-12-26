// ------------------------------------------------------------------ resources and prices

export const ISLES_RESOURCES = ['wood', 'brick', 'wool', 'grain', 'ore'] as const;
export type IslesResource = (typeof ISLES_RESOURCES)[number];
export type IslesTerrain = IslesResource | 'desert';
export type IslesCards = Record<IslesResource, number>;

export const noCards = (): IslesCards => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 });
export const cardCount = (cards: IslesCards): number => ISLES_RESOURCES.reduce((sum, r) => sum + cards[r], 0);
export const holdsCards = (hand: IslesCards, cards: IslesCards): boolean =>
  ISLES_RESOURCES.every((r) => hand[r] >= cards[r]);
/** `hand` with `cards` added, or taken away with `sign` -1. */
export const mergeCards = (hand: IslesCards, cards: IslesCards, sign: 1 | -1 = 1): IslesCards => {
  const sum = noCards();
  for (const r of ISLES_RESOURCES) sum[r] = hand[r] + sign * cards[r];
  return sum;
};

export type IslesBuildable = 'road' | 'village' | 'town' | 'chance';
export const ISLES_COSTS: Record<IslesBuildable, IslesCards> = {
  road: { ...noCards(), wood: 1, brick: 1 },
  village: { ...noCards(), wood: 1, brick: 1, wool: 1, grain: 1 },
  town: { ...noCards(), grain: 2, ore: 3 },
  chance: { ...noCards(), wool: 1, grain: 1, ore: 1 },
};
export const ISLES_PIECES = { road: 15, village: 5, town: 4 } as const;
/** With more cards than this, a seven costs half of them. */
export const ISLES_HAND_LIMIT = 7;
export const ISLES_ROAD_TITLE_FROM = 5;
export const ISLES_GUARD_TITLE_FROM = 3;
export const ISLES_TITLE_POINTS = 2;
export const ISLES_OFFERS_PER_TURN = 4;

export const missingCards = (hand: IslesCards, cost: IslesCards): IslesCards => {
  const missing = noCards();
  for (const r of ISLES_RESOURCES) missing[r] = Math.max(0, cost[r] - hand[r]);
  return missing;
};

export type IslesChanceKind = 'guard' | 'roads' | 'harvest' | 'corner' | 'landmark';

// ------------------------------------------------------------------ the map: what touches what

/** All coordinates count half hexagon widths to the right and half side lengths down. */
interface Point {
  id: number;
  x: number;
  y: number;
}
export interface IslesHex extends Point {
  /** Clockwise from the top. */
  spots: number[];
}
/** A corner, where villages and towns stand. */
export interface IslesSpot extends Point {
  hexes: number[];
  paths: number[];
  next: number[];
}
/** A side between two corners, where roads run. */
export interface IslesPath {
  id: number;
  ends: [number, number];
  hexes: number[];
}
export interface IslesMap {
  width: number;
  height: number;
  hexes: IslesHex[];
  spots: IslesSpot[];
  paths: IslesPath[];
  /** The paths along the sea, in order around the island. */
  coast: number[];
}

const CORNERS = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]] as const;

function layOut(rows: readonly number[]): IslesMap {
  const widest = Math.max(...rows);
  const hexes: IslesHex[] = [];
  const spots: IslesSpot[] = [];
  const paths: IslesPath[] = [];
  const spotAt = (x: number, y: number) => {
    const known = spots.find((s) => s.x === x && s.y === y);
    if (known) return known;
    const spot: IslesSpot = { id: spots.length, x, y, hexes: [], paths: [], next: [] };
    spots.push(spot);
    return spot;
  };
  const pathBetween = (a: IslesSpot, b: IslesSpot) => {
    const known = a.paths.map((id) => paths[id]).find((p) => p.ends.includes(b.id));
    if (known) return known;
    const path: IslesPath = { id: paths.length, ends: [a.id, b.id], hexes: [] };
    paths.push(path);
    for (const [from, to] of [[a, b], [b, a]]) {
      from.paths.push(path.id);
      from.next.push(to.id);
    }
    return path;
  };
  rows.forEach((count, row) => {
    for (let i = 0; i < count; i++) {
      const x = widest - count + 1 + 2 * i;
      const y = 2 + 3 * row;
      const corners = CORNERS.map(([dx, dy]) => spotAt(x + dx, y + dy));
      const hex: IslesHex = { id: hexes.length, x, y, spots: corners.map((c) => c.id) };
      hexes.push(hex);
      corners.forEach((corner, k) => {
        corner.hexes.push(hex.id);
        pathBetween(corner, corners[(k + 1) % corners.length]).hexes.push(hex.id);
      });
    }
  });

  const seaside = paths.filter((p) => p.hexes.length === 1);
  const coast = [seaside[0]];
  let end = seaside[0].ends[1];
  while (coast.length < seaside.length) {
    const next = seaside.find((p) => p !== coast.at(-1) && p.ends.includes(end))!;
    coast.push(next);
    end = next.ends[0] === end ? next.ends[1] : next.ends[0];
  }
  return { width: widest * 2, height: rows.length * 3 + 1, hexes, spots, paths, coast: coast.map((p) => p.id) };
}

export type IslesSize = 'small' | 'large';
export const ISLES_MAPS: Record<IslesSize, IslesMap> = {
  small: layOut([3, 4, 5, 4, 3]),
  large: layOut([3, 4, 5, 6, 5, 4, 3]),
};

// ------------------------------------------------------------------ one dealt island

export interface IslesHarbour {
  path: number;
  /** What it takes two of; 'any' takes three of the same. */
  kind: IslesResource | 'any';
}
export interface IslesIsland {
  size: IslesSize;
  /** By hex. */
  terrain: IslesTerrain[];
  /** By hex; 0 on the desert. */
  numbers: number[];
  harbours: IslesHarbour[];
}

/** How many of the 36 throws show this number. */
export const pipsOf = (n: number): number => (n === 0 || n === 7 ? 0 : 6 - Math.abs(7 - n));

// ------------------------------------------------------------------ pieces and where they may go

export interface IslesPieces {
  playerId: string;
  roads: number[];
  villages: number[];
  towns: number[];
}

const livesAt = (p: IslesPieces, spot: number) => p.villages.includes(spot) || p.towns.includes(spot);
export const ownerOfSpot = <P extends IslesPieces>(players: readonly P[], spot: number): P | undefined =>
  players.find((p) => livesAt(p, spot));
const isRival = (players: readonly IslesPieces[], me: IslesPieces, spot: number) => {
  const owner = ownerOfSpot(players, spot);
  return owner !== undefined && owner.playerId !== me.playerId;
};

/** Free, and at least two paths away from every other village. */
export const isFreeSpot = (map: IslesMap, players: readonly IslesPieces[], spot: number): boolean =>
  !ownerOfSpot(players, spot) && map.spots[spot].next.every((n) => !ownerOfSpot(players, n));

export const villageSpots = (map: IslesMap, players: readonly IslesPieces[], me: IslesPieces): number[] =>
  me.villages.length >= ISLES_PIECES.village
    ? []
    : map.spots
        .filter((s) => s.paths.some((p) => me.roads.includes(p)) && isFreeSpot(map, players, s.id))
        .map((s) => s.id);

export const townSpots = (me: IslesPieces): number[] => (me.towns.length >= ISLES_PIECES.town ? [] : me.villages);

/** Roads start at an own village, town or road, but do not run on behind somebody else's village. */
export function roadPaths(map: IslesMap, players: readonly IslesPieces[], me: IslesPieces): number[] {
  if (me.roads.length >= ISLES_PIECES.road) return [];
  const continues = (spot: number) =>
    livesAt(me, spot) ||
    (map.spots[spot].paths.some((p) => me.roads.includes(p)) && !isRival(players, me, spot));
  return map.paths
    .filter((p) => !players.some((q) => q.roads.includes(p.id)) && p.ends.some(continues))
    .map((p) => p.id);
}

/** The longest way over own roads that uses none twice and does not pass through a rival's village. */
export function roadLengthOf(map: IslesMap, players: readonly IslesPieces[], me: IslesPieces): number {
  const left = new Set(me.roads);
  const walk = (spot: number): number => {
    let best = 0;
    for (const id of map.spots[spot].paths) {
      if (!left.delete(id)) continue;
      const [a, b] = map.paths[id].ends;
      const to = a === spot ? b : a;
      best = Math.max(best, 1 + (isRival(players, me, to) ? 0 : walk(to)));
      left.add(id);
    }
    return best;
  };
  const starts = new Set(me.roads.flatMap((id) => map.paths[id].ends));
  return Math.max(0, ...[...starts].map(walk));
}

/** How many cards of a kind the bank takes for one of another. */
export function exchangeRates(map: IslesMap, island: IslesIsland, me: IslesPieces): IslesCards {
  const mine = island.harbours.filter((h) => map.paths[h.path].ends.some((spot) => livesAt(me, spot)));
  const usual = mine.some((h) => h.kind === 'any') ? 3 : 4;
  const rates = noCards();
  for (const r of ISLES_RESOURCES) rates[r] = mine.some((h) => h.kind === r) ? 2 : usual;
  return rates;
}

/** How good a corner is to start on: likely numbers, different resources, and a bit for a harbour. */
export function spotValue(map: IslesMap, island: IslesIsland, spot: number, me?: IslesPieces): number {
  const kindsAt = (s: number) => map.spots[s].hexes.map((h) => island.terrain[h]).filter((t) => t !== 'desert');
  const had = new Set((me?.villages ?? []).flatMap(kindsAt));
  const kinds = new Set(kindsAt(spot));
  const pips = map.spots[spot].hexes.reduce((sum, h) => sum + pipsOf(island.numbers[h]), 0);
  const fresh = [...kinds].filter((k) => !had.has(k)).length;
  const harbour = island.harbours.find((h) => map.paths[h.path].ends.includes(spot));
  const harbourValue = !harbour ? 0 : harbour.kind === 'any' ? 0.8 : kinds.has(harbour.kind) ? 1.4 : 0.5;
  return pips + kinds.size * 0.6 + fresh * 0.9 + harbourValue;
}

/** Free corners for a first village, best first. */
export const rankStarts = (map: IslesMap, island: IslesIsland, players: readonly IslesPieces[], me?: IslesPieces): number[] =>
  map.spots
    .filter((s) => isFreeSpot(map, players, s.id))
    .map((s) => ({ id: s.id, value: spotValue(map, island, s.id, me) }))
    .sort((a, b) => b.value - a.value)
    .map((s) => s.id);

/** Ways out of a village, best first: towards the corner behind it that is worth most. */
export function rankFirstRoads(map: IslesMap, island: IslesIsland, players: readonly IslesPieces[], spot: number): number[] {
  const promise = (path: number) => {
    const [a, b] = map.paths[path].ends;
    const to = map.spots[a === spot ? b : a];
    const behind = to.next.filter((n) => n !== spot && isFreeSpot(map, players, n));
    return Math.max(0, ...behind.map((n) => spotValue(map, island, n)));
  };
  return map.spots[spot].paths
    .filter((p) => !players.some((q) => q.roads.includes(p)))
    .sort((a, b) => promise(b) - promise(a));
}

/** What this hand can pay for and the island has room for. */
export function buildableNow(
  map: IslesMap,
  players: readonly IslesPieces[],
  me: IslesPieces,
  hand: IslesCards,
  deckLeft: number,
): IslesBuildable[] {
  const room: Record<IslesBuildable, () => boolean> = {
    road: () => roadPaths(map, players, me).length > 0,
    village: () => villageSpots(map, players, me).length > 0,
    town: () => townSpots(me).length > 0,
    chance: () => deckLeft > 0,
  };
  return (Object.keys(ISLES_COSTS) as IslesBuildable[]).filter((k) => holdsCards(hand, ISLES_COSTS[k]) && room[k]());
}

// ------------------------------------------------------------------ the match

export interface IslesOptions {
  /** 'pick': everybody chooses their first two villages. 'quick': they are dealt out. */
  opening: 'pick' | 'quick';
  /** 0 means: decided by the number of players. */
  target: number;
  turnSeconds: number;
}

export type IslesPhase =
  | 'opening'
  | 'settle_village'
  | 'settle_road'
  | 'roll'
  | 'rolled'
  | 'discard'
  | 'pirate'
  | 'act'
  | 'trade'
  | 'extra'
  | 'finale'
  | 'game_over';

/** The staging of a throw, shared so that the clock and every screen agree on it. */
export const ISLES_THROW = {
  tumbleMs: 1_100,
  /** The hexes light up, then the resources travel to their owners. */
  lightMs: 600,
  flyMs: 1_100,
  /** Nothing to hand out, or a seven. */
  idleMs: 1_300,
} as const;
export const throwMs = ({ gains }: IslesThrow): number =>
  ISLES_THROW.tumbleMs + (gains.length > 0 ? ISLES_THROW.lightMs + ISLES_THROW.flyMs : ISLES_THROW.idleMs);

/** The end, likewise: first the last piece on the island, then, if anybody has one, the landmarks. */
export const ISLES_FINALE = { holdMs: 2_200, landmarksMs: 3_000 } as const;
export const finaleMs = (hasLandmarks: boolean): number =>
  ISLES_FINALE.holdMs + (hasLandmarks ? ISLES_FINALE.landmarksMs : 0);

export interface IslesGain {
  playerId: string;
  hex: number;
  resource: IslesResource;
  count: number;
}
export interface IslesThrow {
  seq: number;
  playerId: string;
  dice: [number, number];
  /** What everybody gets; it arrives when the phase 'rolled' ends. */
  gains: IslesGain[];
  /** The bank could not serve everyone with these: nobody got any, or the only claimant got the rest. */
  short: IslesResource[];
}

/** Seen from the player whose turn it is. */
export interface IslesTerms {
  give: IslesCards;
  want: IslesCards;
}
export interface IslesOffer extends IslesTerms {
  replies: Record<string, 'yes' | 'no' | IslesTerms>;
}

export type IslesEvent = { playerId: string } & (
  | { kind: 'settled'; what: 'village' | 'road'; timedOut?: boolean }
  | { kind: 'quick_start' }
  | { kind: 'threw'; sum: number; gains: IslesGain[]; short: IslesResource[]; timedOut?: boolean }
  | { kind: 'discarded'; count: number; timedOut?: boolean }
  | { kind: 'pirate'; hex: number; victimId: string | null; byGuard: boolean; timedOut?: boolean }
  | { kind: 'banked'; give: IslesResource; count: number; get: IslesResource }
  | { kind: 'traded'; withId: string; give: IslesCards; want: IslesCards }
  | { kind: 'no_deal' }
  | { kind: 'built'; what: IslesBuildable }
  | { kind: 'played_roads'; count: number }
  | { kind: 'played_harvest'; cards: IslesCards }
  | { kind: 'played_corner'; resource: IslesResource; count: number }
  | { kind: 'title'; title: 'road' | 'guards'; count: number }
  | { kind: 'title_lost'; title: 'road' }
  | { kind: 'time_up' }
);
export type IslesLogEntry = IslesEvent & { seq: number };

export interface IslesPlayerPublic extends IslesPieces {
  /** The seat number, which picks colour and emblem. */
  color: number;
  cards: number;
  chance: number;
  /** Without landmarks. */
  points: number;
  /** Null until the match is decided. */
  landmarks: number | null;
  guards: number;
  roadLength: number;
  /** Let the clock run out and has not touched the phone since, so the table stops waiting for them. */
  away: boolean;
}

export interface IslesRanking {
  playerId: string;
  place: number;
  /** For the evening's score. */
  points: number;
  total: number;
  villages: number;
  towns: number;
  road: boolean;
  guards: boolean;
  landmarks: number;
}

export interface IslesPublicState {
  phase: IslesPhase;
  phaseDeadline?: number;
  /** Goes up with every phase; sent back with a move, so a late tap cannot count for the next one. */
  step: number;
  round: number;
  /** After this round whoever leads wins. */
  maxRounds: number;
  target: number;
  island: IslesIsland;
  pirate: number;
  /** In turn order. */
  players: IslesPlayerPublic[];
  activeId: string;
  /** Who reached the target, once somebody has. */
  winnerId: string | null;
  /** The village that still needs its first road. */
  newVillage: number | null;
  throw: IslesThrow | null;
  /** Only the player whose turn it is; free roads left from a card. */
  freeRoads: number;
  cardPlayed: boolean;
  offersLeft: number;
  offer: IslesOffer | null;
  /** Who still has to drop how many cards. */
  discards: Record<string, number>;
  bank: IslesCards;
  deckLeft: number;
  longestRoadId: string | null;
  mostGuardsId: string | null;
  log: IslesLogEntry[];
  rankings: IslesRanking[] | null;
}

export interface IslesChanceCard {
  kind: IslesChanceKind;
  /** Bought in this turn, so it has to wait. */
  fresh: boolean;
}
export interface IslesPrivateState {
  playerId: string;
  /** Goes up with everything this player does; sent back with a move, so a repeated tap cannot count twice. */
  moves: number;
  cards: IslesCards;
  chance: IslesChanceCard[];
  /** Points including landmarks. */
  total: number;
  /** The last card this player stole or lost; `event` is the entry in the log it belongs to. */
  theft: { event: number; resource: IslesResource } | null;
  /** The building time between turns is still waiting for this player. */
  extraOpen: boolean;
}

export const buildingPoints = (p: IslesPieces): number => p.villages.length + 2 * p.towns.length;

export type IslesMove =
  | { type: 'village'; spot: number }
  | { type: 'road'; path: number }
  | { type: 'town'; spot: number }
  | { type: 'chance' }
  | { type: 'roll' }
  | { type: 'discard'; cards: IslesCards }
  | { type: 'pirate'; hex: number; victimId: string | null }
  | { type: 'bank'; give: IslesResource; get: IslesResource }
  | ({ type: 'offer' } & IslesTerms)
  | ({ type: 'counter' } & IslesTerms)
  | { type: 'reply'; yes: boolean }
  | { type: 'deal'; withId: string }
  | { type: 'withdraw' }
  | { type: 'play'; card: 'guard' | 'roads' }
  | { type: 'play'; card: 'harvest'; cards: IslesCards }
  | { type: 'play'; card: 'corner'; resource: IslesResource }
  | { type: 'end' }
  /** No building between turns; with `rest`, not until the next own turn either. */
  | { type: 'pass'; rest: boolean }
  | { type: 'back' };
export type IslesAction = IslesMove & { step: number; move: number };
