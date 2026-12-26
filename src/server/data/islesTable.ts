import {
  ISLES_MAPS,
  ISLES_RESOURCES,
  ISLES_TITLE_POINTS,
  buildableNow,
  buildingPoints,
  cardCount,
  noCards,
  type IslesCards,
  type IslesChanceCard,
  type IslesChanceKind,
  type IslesIsland,
  type IslesLogEntry,
  type IslesMap,
  type IslesOffer,
  type IslesOptions,
  type IslesPhase,
  type IslesPieces,
  type IslesRanking,
  type IslesResource,
  type IslesTerms,
  type IslesThrow,
} from '../../shared/types/isles.js';

/** Everything on the table and in people's hands, and what can be read from it. The engine changes it, AI players only look. */

export interface IslesPlayer extends IslesPieces {
  color: number;
  moves: number;
  cards: IslesCards;
  chance: IslesChanceCard[];
  guards: number;
  roadLength: number;
}

export interface IslesState {
  options: IslesOptions;
  phase: IslesPhase;
  phaseDeadline?: number;
  step: number;
  round: number;
  maxRounds: number;
  target: number;
  island: IslesIsland;
  pirate: number;
  /** In turn order. */
  players: IslesPlayer[];
  cursor: number;
  /** First villages placed so far; everybody places two, the second time in reverse order. */
  settled: number;
  newVillage: number | null;
  throw: IslesThrow | null;

  // About the turn that is running
  rolled: boolean;
  /** The active player has tapped since the clock of this phase started. */
  acted: boolean;
  cardPlayed: boolean;
  freeRoads: number;
  offersLeft: number;
  /** What was left of the turn when something else, such as a trade, stopped its clock. */
  actLeftMs: number | null;

  offer: IslesOffer | null;
  discards: Record<string, number>;
  /** Who may still build between two turns. */
  extraIds: string[];
  /** Who does not want to be asked between turns until their own comes. */
  restingIds: string[];
  /** Players whose clock ran out and who have not tapped since. */
  awayIds: string[];
  bank: IslesCards;
  deck: IslesChanceKind[];
  longestRoadId: string | null;
  mostGuardsId: string | null;
  theft: { event: number; fromId: string; toId: string; resource: IslesResource } | null;
  /** The last offer of each player that nobody took, so AI players do not repeat themselves. */
  refused: Record<string, string>;
  /** Who reached the target; still null in the finale if the rounds ran out. */
  winnerId: string | null;
  /** Host lines that are only said once. */
  said: string[];
  log: IslesLogEntry[];
  logSeq: number;
  rankings: IslesRanking[] | null;
}

export const mapOf = (s: IslesState): IslesMap => ISLES_MAPS[s.island.size];
export const activeOf = (s: IslesState): IslesPlayer => s.players[s.cursor];
export const playerOf = (s: IslesState, id: string): IslesPlayer | undefined => s.players.find((p) => p.playerId === id);

/** Points everybody can see. */
export const openPoints = (s: IslesState, p: IslesPlayer): number =>
  buildingPoints(p) +
  (s.longestRoadId === p.playerId ? ISLES_TITLE_POINTS : 0) +
  (s.mostGuardsId === p.playerId ? ISLES_TITLE_POINTS : 0);
export const landmarksOf = (p: IslesPlayer): number => p.chance.filter((c) => c.kind === 'landmark').length;
export const totalPoints = (s: IslesState, p: IslesPlayer): number => openPoints(s, p) + landmarksOf(p);

export const buildsOn = (s: IslesState, p: IslesPieces, hex: number): number =>
  mapOf(s).hexes[hex].spots.reduce((n, spot) => n + (p.villages.includes(spot) ? 1 : p.towns.includes(spot) ? 2 : 0), 0);

/** Who has something to steal next to a hex. */
export const victimsAt = (s: IslesState, hex: number): string[] =>
  s.players
    .filter((p) => p !== activeOf(s) && cardCount(p.cards) > 0 && buildsOn(s, p, hex) > 0)
    .map((p) => p.playerId);

export const canBuildAnything = (s: IslesState, p: IslesPlayer): boolean =>
  buildableNow(mapOf(s), s.players, p, p.cards, s.deck.length).length > 0;

export const offerKey = ({ give, want }: IslesTerms): string =>
  ISLES_RESOURCES.map((r) => `${give[r]}/${want[r]}`).join(' ');

/** `count` cards of a hand, always from the kind there is most of. */
export function mostPlentiful(hand: IslesCards, count: number): IslesCards {
  const rest = { ...hand };
  const picked = noCards();
  for (let i = 0; i < count; i++) {
    const most = ISLES_RESOURCES.reduce((a, b) => (rest[b] > rest[a] ? b : a));
    rest[most] -= 1;
    picked[most] += 1;
  }
  return picked;
}
