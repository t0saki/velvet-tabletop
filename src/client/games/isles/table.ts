import type { ClientEvent } from '../../../shared/protocol.js';
import {
  ISLES_MAPS,
  isFreeSpot,
  noCards,
  rankFirstRoads,
  rankStarts,
  roadPaths,
  townSpots,
  villageSpots,
  type IslesBuildable,
  type IslesCards,
  type IslesMap,
  type IslesMove,
  type IslesPhase,
  type IslesPlayerPublic,
  type IslesPrivateState,
  type IslesPublicState,
} from '../../../shared/types/isles.js';
import type { RoomPublicState } from '../../../shared/types.js';
import type { Seats } from '../../ui/useSeats.js';
import type { Ghost, IslandChoices } from './Island.js';
import type { FinaleStage } from './useFinale.js';
import type { ThrowView } from './useThrow.js';

/** What this person has chosen on the phone but not sent yet. */
export interface Draft {
  placing: IslesBuildable | null;
  /** The corner, path or hexagon tapped on the island. */
  chosen: number | null;
  drop: IslesCards;
}
export const noDraft = (placing: IslesBuildable | null = null): Draft => ({ placing, chosen: null, drop: noCards() });

export type OpenSheet =
  | { kind: 'trade'; wanted: IslesCards }
  | { kind: 'counter' }
  | { kind: 'chance' }
  | { kind: 'info'; what: IslesBuildable };

/** Everything the controls need to know, gathered once per render. */
export interface Table extends Seats {
  room: RoomPublicState;
  pub: IslesPublicState;
  priv: IslesPrivateState | null;
  me: IslesPlayerPublic | undefined;
  dice: ThrowView;
  finale: FinaleStage;
  map: IslesMap;
  isHost: boolean;
  onEmit: (event: ClientEvent, payload?: object) => unknown;
  act: (move: IslesMove) => void;
  draft: Draft;
  chosen: number | null;
  setDraft: (change: Partial<Draft>) => void;
  setSheet: (sheet: OpenSheet | null) => void;
}

const STARS = 3;

interface Choosing {
  choices?: IslandChoices;
  /** The tapped place if it can be chosen, or the obvious one. */
  chosen: number | null;
  ghost: Ghost | null;
}
const NOTHING: Choosing = { chosen: null, ghost: null };

/** What can be tapped on the island right now, and the piece that shows the current choice. */
export function choicesFor(pub: IslesPublicState, me: IslesPlayerPublic | undefined, draft: Draft): Choosing {
  if (!me) return NOTHING;
  const map = ISLES_MAPS[pub.island.size];
  const { players, island } = pub;
  const among = (ids: readonly number[], kind: Ghost['kind'], choices: IslandChoices, obvious?: number): Choosing => {
    const chosen = draft.chosen !== null && ids.includes(draft.chosen) ? draft.chosen : (obvious ?? null);
    return { choices, chosen, ghost: chosen === null ? null : { kind, at: chosen } };
  };
  /** Free corners that these paths lead to, or that are one more path away. */
  const goals = (paths: readonly number[]) => {
    const near = paths.flatMap((path) => map.paths[path].ends.flatMap((spot) => [spot, ...map.spots[spot].next]));
    return [...new Set(near)].filter((spot) => isFreeSpot(map, players, spot));
  };
  const onlyOne = (ids: readonly number[]) => (ids.length === 1 ? ids[0] : undefined);

  if (me.playerId === pub.activeId) {
    if (pub.phase === 'settle_village') {
      const spots = map.spots.filter((s) => isFreeSpot(map, players, s.id)).map((s) => s.id);
      return among(spots, 'village', { spots, stars: rankStarts(map, island, players, me).slice(0, STARS) });
    }
    if (pub.phase === 'settle_road') {
      const paths = rankFirstRoads(map, island, players, pub.newVillage!);
      return among(paths, 'road', { paths, goals: goals(paths) }, paths[0]);
    }
    if (pub.phase === 'pirate') {
      const hexes = map.hexes.filter((h) => h.id !== pub.pirate).map((h) => h.id);
      return among(hexes, 'pirate', { hexes });
    }
  }
  switch (draft.placing) {
    case 'road': {
      const paths = roadPaths(map, players, me);
      return among(paths, 'road', { paths, goals: goals(paths) }, onlyOne(paths));
    }
    case 'village': {
      const spots = villageSpots(map, players, me);
      return among(spots, 'village', { spots }, onlyOne(spots));
    }
    case 'town': {
      const homes = townSpots(me);
      return among(homes, 'town', { homes }, onlyOne(homes));
    }
    default:
      return NOTHING;
  }
}

/** Phases in which everybody only watches; a clock would ask for something. */
export const isStaged = (phase: IslesPhase): boolean => phase === 'opening' || phase === 'rolled' || phase === 'finale';

/** The hexagons that pay out, once the dice have come to rest. */
export function litHexes(pub: IslesPublicState, { stage }: ThrowView): ReadonlySet<number> | null {
  if ((stage !== 'light' && stage !== 'fly') || !pub.throw) return null;
  const sum = pub.throw.dice[0] + pub.throw.dice[1];
  if (sum === 7) return null;
  return new Set(pub.island.numbers.flatMap((n, hex) => (n === sum && hex !== pub.pirate ? [hex] : [])));
}

/** Who lives next to a hexagon. */
export const neighboursOf = (pub: IslesPublicState, map: IslesMap, hex: number): IslesPlayerPublic[] =>
  pub.players.filter((p) => map.hexes[hex].spots.some((spot) => p.villages.includes(spot) || p.towns.includes(spot)));

/** Who has cards next to a hexagon, except `me`. */
export const victimsOn = (pub: IslesPublicState, map: IslesMap, hex: number, me: IslesPlayerPublic): IslesPlayerPublic[] =>
  neighboursOf(pub, map, hex).filter((p) => p !== me && p.cards > 0);
