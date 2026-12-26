import {
  ISLES_MAPS,
  ISLES_RESOURCES,
  pipsOf,
  type IslesChanceKind,
  type IslesHarbour,
  type IslesIsland,
  type IslesSize,
  type IslesTerrain,
} from '../../shared/types/isles.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';

const times = <T>(count: number, item: T): T[] => Array.from({ length: count }, () => item);

interface Supply {
  terrain: Record<IslesTerrain, number>;
  numbers: number[];
  /** Paths along the coast from one harbour to the next. */
  harbourGaps: number[];
  anyHarbours: number;
  bankPerKind: number;
  deck: Record<IslesChanceKind, number>;
}

export const ISLES_SUPPLY: Record<IslesSize, Supply> = {
  small: {
    terrain: { wood: 4, wool: 4, grain: 4, brick: 3, ore: 3, desert: 1 },
    numbers: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
    harbourGaps: [3, 3, 4, 3, 3, 4, 3, 3, 4],
    anyHarbours: 4,
    bankPerKind: 19,
    deck: { guard: 14, landmark: 5, roads: 2, harvest: 2, corner: 2 },
  },
  large: {
    terrain: { wood: 6, wool: 6, grain: 6, brick: 5, ore: 5, desert: 2 },
    numbers: [2, 2, 12, 12, ...[3, 4, 5, 6, 8, 9, 10, 11].flatMap((n) => times(3, n))],
    harbourGaps: [3, 3, 4, 3, 4, 3, 4, 3, 4, 3, 4],
    anyHarbours: 5,
    bankPerKind: 24,
    deck: { guard: 20, landmark: 5, roads: 3, harvest: 3, corner: 3 },
  },
};

const unpack = <K extends string>(counts: Record<K, number>): K[] =>
  (Object.keys(counts) as K[]).flatMap((kind) => times(counts[kind], kind));

export const shuffledDeck = (size: IslesSize): IslesChanceKind[] => shuffle(unpack(ISLES_SUPPLY[size].deck));

const isRed = (n: number) => n === 6 || n === 8;
/** No corner of the island may be worth much more than any other good one. */
const MOST_PIPS_AT_A_SPOT = 12;
/** Likely numbers of one kind, per hex: between a drought and a flood. */
const FAIR_PIPS = [2.3, 4.2] as const;

/** No corner surrounded by three hexes of the same kind. */
const isMixed = (size: IslesSize, terrain: IslesTerrain[]) =>
  ISLES_MAPS[size].spots.every(({ hexes }) => new Set(hexes.map((h) => terrain[h])).size > 1 || hexes.length < 3);

/** How many things are wrong with these numbers. */
function unfairness(size: IslesSize, terrain: IslesTerrain[], numbers: number[]): number {
  const map = ISLES_MAPS[size];
  const clashes = map.paths.filter(({ hexes: [a, b] }) => {
    if (b === undefined || numbers[a] === 0) return false;
    return (isRed(numbers[a]) && isRed(numbers[b])) || numbers[a] === numbers[b];
  });
  const rich = map.spots.filter(
    ({ hexes }) => hexes.reduce((sum, h) => sum + pipsOf(numbers[h]), 0) > MOST_PIPS_AT_A_SPOT,
  );
  const unfairKinds = ISLES_RESOURCES.filter((r) => {
    const pips = numbers.filter((_, h) => terrain[h] === r).map(pipsOf);
    const mean = pips.reduce((a, b) => a + b, 0) / pips.length;
    return mean < FAIR_PIPS[0] || mean > FAIR_PIPS[1];
  });
  return clashes.length + rich.length + unfairKinds.length;
}

function dealHarbours(size: IslesSize): IslesHarbour[] {
  const { harbourGaps, anyHarbours } = ISLES_SUPPLY[size];
  const { coast } = ISLES_MAPS[size];
  const special = harbourGaps.length - anyHarbours;
  // The large island has one more special harbour than there are resources.
  const kinds = shuffle<IslesHarbour['kind']>([
    ...times(anyHarbours, 'any' as const),
    ...ISLES_RESOURCES,
    ...Array.from({ length: special - ISLES_RESOURCES.length }, () => pickOne(ISLES_RESOURCES)),
  ]);
  let at = randomInt(coast.length);
  return kinds.map((kind, i) => {
    const path = coast[at % coast.length];
    at += harbourGaps[i];
    return { path, kind };
  });
}

/** Deals the numbers, then swaps two at a time as long as that makes the island no less fair. */
export function dealIsland(size: IslesSize): IslesIsland {
  const supply = ISLES_SUPPLY[size];
  let terrain = shuffle(unpack(supply.terrain));
  while (!isMixed(size, terrain)) terrain = shuffle(terrain);
  const tokens = shuffle(supply.numbers);
  let numbers = terrain.map((t) => (t === 'desert' ? 0 : tokens.pop()!));
  const land = [...terrain.keys()].filter((h) => terrain[h] !== 'desert');
  let faults = unfairness(size, terrain, numbers);
  while (faults > 0) {
    const [a, b] = [pickOne(land), pickOne(land)];
    const swapped = [...numbers];
    [swapped[a], swapped[b]] = [numbers[b], numbers[a]];
    const after = unfairness(size, terrain, swapped);
    if (after <= faults) [numbers, faults] = [swapped, after];
  }
  return { size, terrain, numbers, harbours: dealHarbours(size) };
}
