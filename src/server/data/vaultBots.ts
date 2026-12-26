import {
  chestTotal,
  doorsLeft,
  gemsOnFloor,
  relicsOnFloor,
  vaultRisk,
  type VaultChoice,
  type VaultPublicState,
} from '../../shared/types/vault.js';
import { randomInt } from '../lib/random.js';
import { pilesFor } from './vaultFinds.js';

interface Character {
  /** How many gems it is ready to lose, on average, behind a door that holds about one for each. */
  nerve: number;
  /** How much it likes to slip out for what lies on the floor. */
  floorEye: number;
}

/** From careful to reckless. Together they leave no simple rule that beats them all. */
const CHARACTERS: readonly Character[] = [
  { nerve: 1.2, floorEye: 0.1 },
  { nerve: 1.5, floorEye: 0.1 },
  { nerve: 2.2, floorEye: 0.3 },
  { nerve: 3, floorEye: 0.3 },
  { nerve: 5.5, floorEye: 0.35 },
];

/** How far a mood swings from door to door, in gems. */
const MOOD = 2.5;
/** Twice the gems behind a door are worth a little less than twice the risk. */
const GREED = 0.7;
/** The last door tempts a little less: nothing more comes after it. */
const LAST_DOOR = 0.85;

function characterOf(seatId: string): Character {
  let hash = 0;
  for (const ch of seatId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CHARACTERS[hash % CHARACTERS.length];
}

/**
 * In the last expedition going home is wrong while somebody there has more, and going on is
 * wrong for the only one left once that is no longer so.
 */
function settledByRank(pub: VaultPublicState, seatId: string, takesHome: number): VaultChoice | null {
  if (pub.expedition < pub.expeditions) return null;
  const totalOf = (id: string) => chestTotal(pub.chests[id]);
  const atHome = pub.seatOrder.filter((id) => !pub.insideIds.includes(id));
  if (atHome.some((id) => totalOf(id) > totalOf(seatId) + takesHome)) return 'on';
  return pub.insideIds.length === 1 ? 'home' : null;
}

/** Gems for each player behind an average door, going by the piles that have not turned up yet. */
function gemsPerHead({ seatOrder, rooms }: VaultPublicState, hidden: number): number {
  const all = pilesFor(seatOrder.length).reduce((sum, gems) => sum + gems, 0);
  const seen = rooms.reduce((sum, { find }) => sum + (find.kind === 'gems' ? find.value : 0), 0);
  return (all - seen) / hidden / seatOrder.length;
}

export function chooseVaultMove(pub: VaultPublicState, seatId: string): VaultChoice {
  const { nerve, floorEye } = characterOf(seatId);
  const bag = pub.bags[seatId];
  const others = pub.insideIds.length - 1;
  const { deadly, hidden } = vaultRisk(pub);
  const risk = deadly / hidden;
  const gems = gemsOnFloor(pub.rooms);
  const relics = relicsOnFloor(pub.rooms).reduce((sum, worth) => sum + worth, 0);

  const settled = settledByRank(pub, seatId, bag + gems + relics);
  if (settled) return settled;

  // The more there is to lose, the more likely each of the others turns back as well.
  const turnsBack = Math.min(0.6, 0.08 + risk * 1.5);
  const fromFloor = floorEye * (gems / (1 + others * turnsBack) + relics * (1 - turnsBack) ** others);
  const wavers = Math.min(1, risk * 6 + fromFloor * 0.2);
  const whim = (randomInt(2_001) / 1_000 - 1) * MOOD * wavers;
  const temptation = gemsPerHead(pub, hidden) ** GREED * (doorsLeft(pub.rooms) === 1 ? LAST_DOOR : 1);
  const courage = nerve * temptation + whim;
  return courage >= risk * bag + fromFloor ? 'on' : 'home';
}
