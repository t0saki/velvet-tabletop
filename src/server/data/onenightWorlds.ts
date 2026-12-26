import {
  ONENIGHT_ROLES,
  onenightIsMiddle,
  onenightTeamOf,
  type OnenightClaim,
  type OnenightPlace,
  type OnenightRole,
  type OnenightStory,
} from '../../shared/types/onenight.js';

/** What somebody at the table can go by. */
export interface Evidence {
  playerIds: readonly string[];
  deck: readonly OnenightRole[];
  claims: Record<string, OnenightClaim>;
  /** The observer's own night, which needs no proof. Left out: how it looks to an outsider. */
  self?: { id: string; story: OnenightStory };
}

/** How likely it is, from 0 to 1, that a player holds this card at the end of the night. */
export interface Suspicion {
  wolf: Record<string, number>;
  tanner: Record<string, number>;
  /** That no werewolf is among the players. */
  noWolf: number;
}

/** That a liar picks this role. Seer and robber count half, for a card has to be made up as well. */
const LIE_CHANCE: Partial<Record<OnenightRole, number>> = {
  seer: 0.1,
  robber: 0.1,
  troublemaker: 0.2,
  insomniac: 0.2,
  drunk: 0.2,
  hunter: 0.2,
  villager: 0.2,
};
/**
 * That somebody who was dealt the inner card says to be the outer one. Whoever admits to something
 * bad mostly has another bad card: the tanner wants to go out, the others would rather be spared.
 */
const OWNS_UP: Partial<Record<OnenightRole, Partial<Record<OnenightRole, number>>>> = {
  werewolf: { werewolf: 0.05, minion: 0.1, tanner: 0.1 },
  minion: { werewolf: 0.06, minion: 0.03, tanner: 0.05 },
  tanner: { werewolf: 0.06, minion: 0.05, tanner: 0.09 },
};
/** That an honest player says so all the same, for a joke. */
const JOKE = 0.002;
/** A story that replaced another one is less often the true one. */
const TRUE_AFTER_CHANGE = 0.3;
/** Even an honest player may mix something up, or keep a part to himself. */
const MISTAKE = 0.03;
const HONEST_SILENCE = 0.4;
const GUILTY_SILENCE = 0.5;

const MIDDLE = -1;
/** A village card that nobody can name. */
type Card = OnenightRole | 'unknown';

/**
 * Goes through every way the cards may have been dealt and weighs it by how well it explains the
 * claims, taking it that werewolves, minion and tanner lie and everybody else tells the truth.
 */
export function weighWorlds({ playerIds, deck, claims, self }: Evidence): Suspicion {
  const count = playerIds.length;
  const players = playerIds.map((_, i) => i);
  const selfIndex = self ? playerIds.indexOf(self.id) : MIDDLE;
  const indexOf = (place: OnenightPlace) => playerIds.indexOf(place);
  const inDeck = countCards(deck);
  const villageCards = deck.filter((role) => onenightTeamOf(role) === 'village').length;

  const told = playerIds.map((id) => (id === self?.id ? self.story : (claims[id]?.story ?? null)));
  const lieChance = (i: number, held: OnenightRole) => {
    const role = told[i]?.role;
    return role ? (OWNS_UP[role]?.[held] ?? LIE_CHANCE[role] ?? 0) : GUILTY_SILENCE;
  };
  /** The stories that an honest player could have told. */
  const stories = told.map((s) => (s && onenightTeamOf(s.role) === 'village' ? s : null));
  const truthChance = told.map((s, i) => {
    if (!s) return HONEST_SILENCE;
    if (!stories[i]) return JOKE;
    return i !== selfIndex && claims[playerIds[i]].earlier.length > 0 ? TRUE_AFTER_CHANGE : 1;
  });

  const wolf: number[] = Array(count).fill(0);
  const tanner: number[] = Array(count).fill(0);
  let noWolf = 0;
  let total = 0;

  /** `cards`: what everybody was dealt. `honest`: whose story is true in this world. */
  const weigh = (cards: Card[], honest: boolean[], chance: number) => {
    const left = { ...inDeck };
    let weight = chance;
    let spare = villageCards;
    let unknown = 0;
    // As many ways as there are to deal exactly these cards.
    for (const card of cards) {
      if (card === 'unknown') unknown += 1;
      else if (left[card] === 0) return;
      else {
        if (onenightTeamOf(card) === 'village') {
          weight *= left[card];
          spare -= 1;
        }
        left[card] -= 1;
      }
    }
    for (let k = 0; k < unknown; k++) weight *= spare - k;
    if (weight <= 0) return;

    const isTrue = (place: OnenightPlace, role: OnenightRole) => Math.max(MISTAKE, chanceOf(place, role));
    /** That this card lay there when the night began. */
    const chanceOf = (place: OnenightPlace, role: OnenightRole) => {
      const isVillage = onenightTeamOf(role) === 'village';
      if (onenightIsMiddle(place)) {
        const share = isVillage && spare > 0 ? (spare - unknown) / spare : 1;
        return (left[role] * share) / 3;
      }
      const card = cards[indexOf(place)];
      if (card !== 'unknown') return card === role ? 1 : 0;
      return isVillage ? left[role] / spare : 0;
    };

    /** Whose card lies in front of each player by now. */
    const at = [...players];
    const swap = (a: number, b: number) => ([at[a], at[b]] = [at[b], at[a]]);
    const teller = (role: OnenightRole) => players.find((i) => honest[i] && stories[i]?.role === role);
    const storyOf = (role: OnenightRole) => stories[teller(role) ?? MIDDLE];

    for (const { place, role } of storyOf('seer')?.seen ?? []) weight *= isTrue(place, role);
    const robber = storyOf('robber');
    if (robber?.swapped) {
      weight *= isTrue(robber.swapped[1], robber.seen[0].role);
      swap(indexOf(robber.swapped[0]), indexOf(robber.swapped[1]));
    }
    const pair = storyOf('troublemaker')?.swapped;
    if (pair) swap(indexOf(pair[0]), indexOf(pair[1]));
    const drunk = teller('drunk');
    if (drunk !== undefined && stories[drunk]?.swapped) at[drunk] = MIDDLE;
    const insomniac = teller('insomniac');
    const awake = storyOf('insomniac')?.seen[0]?.role;
    if (insomniac !== undefined && awake) {
      const isUntouched = at[insomniac] === insomniac;
      if (isUntouched !== (awake === 'insomniac')) weight *= MISTAKE;
      else if (!isUntouched) weight *= isTrue(playerIds[at[insomniac]], awake);
    }

    total += weight;
    const holds = (i: number, role: OnenightRole) => {
      if (at[i] === MIDDLE) return left[role] / 3;
      return cards[at[i]] === role ? 1 : 0;
    };
    let nobody = weight;
    for (const i of players) {
      const chanceOfWolf = holds(i, 'werewolf');
      wolf[i] += weight * chanceOfWolf;
      tanner[i] += weight * holds(i, 'tanner');
      nobody *= 1 - chanceOfWolf;
    }
    noWolf += nobody;
  };

  forEachDealOfLiars(count, deck, (liars, ways) => {
    if (liars[selfIndex]) return;
    let chance = ways;
    for (const i of players) {
      const role = liars[i];
      chance *= role ? lieChance(i, role) : truthChance[i];
    }
    const cards = players.map((i): Card => liars[i] ?? stories[i]?.role ?? 'unknown');
    const honest = players.map((i) => !liars[i] && stories[i] !== null);
    if (chance > 0) weigh(cards, honest, chance);
  });

  const share = (sums: number[]) => Object.fromEntries(playerIds.map((id, i) => [id, total > 0 ? sums[i] / total : 0]));
  return { wolf: share(wolf), tanner: share(tanner), noWolf: total > 0 ? noWolf / total : 0 };
}

function countCards(cards: readonly OnenightRole[]): Record<OnenightRole, number> {
  const counts = Object.fromEntries(ONENIGHT_ROLES.map((role) => [role, 0])) as Record<OnenightRole, number>;
  for (const card of cards) counts[card] += 1;
  return counts;
}

/** Who may have been dealt a card worth lying about, and in how many ways. */
function forEachDealOfLiars(
  count: number,
  deck: readonly OnenightRole[],
  visit: (liars: (OnenightRole | undefined)[], ways: number) => void,
): void {
  const cards = deck.filter((role) => onenightTeamOf(role) !== 'village');
  const liars: (OnenightRole | undefined)[] = Array(count).fill(undefined);
  /** Two equal cards are only dealt in seat order, and counted twice instead. */
  const place = (k: number, from: number, ways: number) => {
    if (k === cards.length) return visit(liars, ways);
    const hasTwin = cards[k + 1] === cards[k];
    place(k + 1, hasTwin ? count : 0, ways);
    for (let i = from; i < count; i++) {
      if (liars[i]) continue;
      liars[i] = cards[k];
      place(k + 1, hasTwin ? i + 1 : 0, hasTwin ? ways * 2 : ways);
      liars[i] = undefined;
    }
  };
  place(0, 0, 1);
}
