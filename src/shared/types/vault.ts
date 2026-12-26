export interface VaultOptions {
  expeditions: number;
  choiceSeconds: number;
  /** Show how likely the next door ends the expedition. */
  showRisk: boolean;
}

export type VaultDanger = 'snakes' | 'spiders' | 'rocks' | 'fire' | 'mummy';

export const VAULT_DANGERS: readonly VaultDanger[] = ['snakes', 'spiders', 'rocks', 'fire', 'mummy'];
const CARDS_PER_DANGER = 3;
/**
 * How deep the vault is. Behind the last door is the way out, so an expedition fails about every
 * second time, however many people play and however long somebody dares to stay.
 */
export const VAULT_DOORS = 8;
/** The relic that is added in the first expedition, in the second, and so on. */
export const RELIC_WORTH: readonly number[] = [4, 6, 8, 10, 12, 14, 16];

export type VaultFind =
  | { kind: 'gems'; value: number }
  | { kind: 'danger'; danger: VaultDanger }
  | { kind: 'relic'; value: number };

/** A door that has been opened in this expedition. */
export interface VaultRoom {
  find: VaultFind;
  /** Gems everybody inside picked up here. */
  share: number;
  /** Gems still lying here. */
  floor: number;
  /** Who carried the relic of this room home. */
  relicTo?: string;
}

/**
 * `enter`: everybody walks in. `door`: the next door is about to open. `choose`: on, or home?
 * `turn`: all choices are shown at once, or everybody walks out behind the last door.
 * `collapse`: the second danger of a kind. `camp`: the chests are counted.
 */
export type VaultPhase = 'enter' | 'door' | 'choose' | 'turn' | 'collapse' | 'camp' | 'game_over';

export type VaultChoice = 'on' | 'home';

export interface VaultChest {
  gems: number;
  /** What each relic brought home is worth. */
  relics: number[];
}

/** What everybody decided behind one door. Behind the last one they all go home. */
export interface VaultTurn {
  onIds: string[];
  homeIds: string[];
  /** Sent home because their time ran out. */
  timedOutIds: string[];
  /** Gems from the floor for each of those going home. */
  floorShare: number;
  /** What each of them carries into the chest, the share of the floor included. */
  hauls: Record<string, number>;
  /** Relics carried home by the only one to leave. */
  relics: number[];
  /** Those at home who guessed right how many would turn back. */
  goodGuessIds: string[];
}

export interface VaultCollapse {
  danger: VaultDanger;
  losses: Record<string, number>;
}

/** Things worth a laugh when the match is over. */
export interface VaultMemories {
  /** Most gems brought home from one expedition. */
  bestHaul: Record<string, number>;
  /** Gems left behind in collapses. */
  buried: Record<string, number>;
  goodGuesses: Record<string, number>;
}

export interface VaultPlace {
  playerId: string;
  place: number;
  total: number;
}

export interface VaultRanking extends VaultPlace {
  points: number;
}

export interface VaultPublicState {
  phase: VaultPhase;
  seatOrder: string[];
  expedition: number;
  expeditions: number;
  showRisk: boolean;
  /** Goes up with every choice; sent back with a move so that a late tap cannot count twice. */
  step: number;
  /** Finds hidden in the vault when this expedition began. */
  vaultSize: number;
  /** One card for every collapse so far. These have left the vault for good. */
  removed: VaultDanger[];
  rooms: VaultRoom[];
  insideIds: string[];
  /** What everybody inside carries. */
  bags: Record<string, number>;
  chests: Record<string, VaultChest>;
  /** What those at home brought back from this expedition, relics included. */
  brought: Record<string, number>;
  /** Who has chosen, never what. */
  chosenIds: string[];
  turn: VaultTurn | null;
  collapse: VaultCollapse | null;
  /** Only when the match is over. */
  memories: VaultMemories | null;
  rankings: VaultRanking[] | null;
  phaseDeadline?: number;
}

export interface VaultPrivateState {
  playerId: string;
  choice: VaultChoice | null;
  /** For those at home: how many they think will turn back. */
  guess: number | null;
  goodGuesses: number;
}

/** The highest guess stands for this many or more. */
export const VAULT_MAX_GUESS = 3;

export const chestTotal = ({ gems, relics }: VaultChest): number =>
  relics.reduce((sum, worth) => sum + worth, gems);

/** Everybody, the fullest chest first. Of two equal ones, the one with more relics is ahead. */
export function vaultPlaces({ seatOrder, chests }: Pick<VaultPublicState, 'seatOrder' | 'chests'>): VaultPlace[] {
  const totals = seatOrder.map((playerId) => ({
    playerId,
    total: chestTotal(chests[playerId]),
    relics: chests[playerId].relics.length,
  }));
  return totals
    .map(({ playerId, total, relics }) => ({
      playerId,
      total,
      place: 1 + totals.filter((t) => t.total > total || (t.total === total && t.relics > relics)).length,
    }))
    .sort((a, b) => a.place - b.place);
}

/** Relics that have been found in this expedition and still lie where they were. */
export const relicsOnFloor = (rooms: readonly VaultRoom[]): number[] =>
  rooms.flatMap(({ find, relicTo }) => (find.kind === 'relic' && !relicTo ? [find.value] : []));

export const gemsOnFloor = (rooms: readonly VaultRoom[]): number =>
  rooms.reduce((sum, room) => sum + room.floor, 0);

export const dangersMet = (rooms: readonly VaultRoom[]): VaultDanger[] =>
  rooms.flatMap(({ find }) => (find.kind === 'danger' ? [find.danger] : []));

/** Doors between here and the way out. */
export const doorsLeft = (rooms: readonly VaultRoom[]): number => VAULT_DOORS - rooms.length;

export const cardsOfDanger = (danger: VaultDanger, removed: readonly VaultDanger[]): number =>
  CARDS_PER_DANGER - removed.filter((d) => d === danger).length;

/** Everything the danger of the next door depends on. */
type VaultStakes = Pick<VaultPublicState, 'rooms' | 'removed' | 'vaultSize'>;

/** Of the finds still hidden, how many would end the expedition. Everybody can count this. */
export function vaultRisk({ rooms, removed, vaultSize }: VaultStakes): {
  deadly: number;
  hidden: number;
} {
  const deadly = dangersMet(rooms).reduce((sum, d) => sum + cardsOfDanger(d, removed) - 1, 0);
  return { deadly, hidden: vaultSize - rooms.length };
}

type VaultTable = Pick<VaultPublicState, 'rooms' | 'insideIds' | 'bags' | 'chests' | 'brought'>;

/** The gems on the floor are taken from the deepest room outwards. */
function takeFromFloor(rooms: readonly VaultRoom[], gems: number): VaultRoom[] {
  let wanted = gems;
  return rooms
    .toReversed()
    .map((room) => {
      const taken = Math.min(wanted, room.floor);
      wanted -= taken;
      return { ...room, floor: room.floor - taken };
    })
    .toReversed();
}

/** The table once those who turned back are at home. Screens show it as soon as the choices are up. */
export function afterTurn(table: VaultTable, turn: VaultTurn): VaultTable {
  const { homeIds, onIds, hauls, relics, floorShare } = turn;
  const rooms = takeFromFloor(table.rooms, floorShare * homeIds.length);
  const relicWorth = relics.reduce((sum, worth) => sum + worth, 0);
  return {
    rooms:
      relics.length > 0
        ? rooms.map((room) => (room.find.kind === 'relic' ? { relicTo: homeIds[0], ...room } : room))
        : rooms,
    insideIds: onIds,
    bags: Object.fromEntries(onIds.map((id) => [id, table.bags[id]])),
    chests: {
      ...table.chests,
      ...Object.fromEntries(
        homeIds.map((id) => [
          id,
          { gems: table.chests[id].gems + hauls[id], relics: [...table.chests[id].relics, ...relics] },
        ]),
      ),
    },
    brought: { ...table.brought, ...Object.fromEntries(homeIds.map((id) => [id, hauls[id] + relicWorth])) },
  };
}

/** How long the next door rattles: quickly past the first ones, and slower the more there is to fear. */
export function doorMs(stakes: VaultStakes): number {
  const { deadly, hidden } = vaultRisk(stakes);
  if (deadly === 0) return 1_000;
  return deadly / hidden < 0.2 ? 1_500 : 2_100;
}

/** The staging of a turn, shared so that the clock and every screen agree on it. */
export function turnTiming(stakes: VaultStakes, turn: VaultTurn): { suspenseMs: number; totalMs: number } {
  // Behind the last door there is nothing to reveal, but time to see what was found there.
  const suspenseMs = doorsLeft(stakes.rooms) === 0 ? 2_400 : vaultRisk(stakes).deadly > 0 ? 1_200 : 700;
  return { suspenseMs, totalMs: suspenseMs + (turn.homeIds.length > 0 ? 2_600 : 900) };
}
