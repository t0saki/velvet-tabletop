export interface KaijuOptions {
  /** What happens to a knocked-out monster: it returns on its next turn, or it is out for good. */
  afterKnockout: 'comeback' | 'out';
  /** Time for each decision about the dice. */
  turnSeconds: number;
}

export type KaijuMonsterId = 'saurian' | 'kong' | 'squid' | 'mecha' | 'bunny' | 'moth';

export const KAIJU_MONSTERS: readonly KaijuMonsterId[] = ['saurian', 'kong', 'squid', 'mecha', 'bunny', 'moth'];

export type KaijuFace = 1 | 2 | 3 | 'claw' | 'heart' | 'bolt';

export const KAIJU_FACES: readonly KaijuFace[] = [1, 2, 3, 'claw', 'heart', 'bolt'];

export const KAIJU_RULES = {
  life: 10,
  fameToWin: 25,
  dice: 6,
  /** Rolls in a turn, the first one included. */
  rolls: 3,
  enterFame: 1,
  holdFame: 3,
  /** For knocking somebody out, and what that monster loses. */
  knockoutFame: 2,
  fallFame: 5,
  comebackLife: 6,
  sweepCost: 2,
  offerSize: 3,
  /** The harbour is a second place in the city while at least this many monsters are in the match. */
  harbourFrom: 5,
  /** Without an answer, a monster with this much life or less runs from the city. */
  panicLife: 3,
  /** The sun rises after this round, and whoever has the most fame wins. */
  lastRound: 12,
} as const;

/**
 * `n` is the number in the card's sentence, so that the engine and the text cannot disagree.
 * A card that lasts stays with its monster; the others work at once and are gone.
 */
interface KaijuCardRule {
  cost: number;
  lasts: boolean;
  n: number;
}

const once = (cost: number, n = 0): KaijuCardRule => ({ cost, lasts: false, n });
const lasting = (cost: number, n = 1): KaijuCardRule => ({ cost, lasts: true, n });

export const KAIJU_CARDS = {
  front_page: once(3, 2),
  movie: once(5, 3),
  statue: once(6, 4),
  rampage: once(3, 4),
  night_market: once(3, 3),
  hot_spring: once(5, 6),
  thunderstorm: once(2, 1),
  meteor: once(6, 2),
  tail_whip: once(3, 3),
  earthquake: once(2, 5),
  power_line: once(2, 1),
  blackout: once(2, 3),
  scandal: once(2, 4),
  stolen_lunch: once(3, 2),
  airdrop: once(3),
  encore: once(7),

  second_head: lasting(6),
  spring_legs: lasting(4),
  iron_scales: lasting(5),
  back_spikes: lasting(3),
  selfie_stick: lasting(3, 3),
  fan_club: lasting(4),
  landlord: lasting(3),
  city_clinic: lasting(2),
  eel_tail: lasting(3),
  whetstone: lasting(4),
  big_belly: lasting(3, 2),
  sticky_paws: lasting(4),
  night_nurse: lasting(4),
  regular: lasting(3),
  spare_egg: lasting(3, 4),
  banana_peel: lasting(2, 2),
} satisfies Record<string, KaijuCardRule>;

export type KaijuCardId = keyof typeof KAIJU_CARDS;

export type KaijuPlace = 'city' | 'harbour';

export interface KaijuPlayer {
  playerId: string;
  /** null until it is chosen. */
  monster: KaijuMonsterId | null;
  life: number;
  maxLife: number;
  fame: number;
  energy: number;
  /** null: outside the city. */
  place: KaijuPlace | null;
  /** `down` returns on its next turn, `out` does not return. */
  status: 'up' | 'down' | 'out';
  cards: KaijuCardId[];
  /** For the end screen. */
  damageDealt: number;
  knockouts: number;
}

/** `landed`: everybody reads the last roll of a turn for a moment before it takes effect. */
export type KaijuPhase = 'choose' | 'ready' | 'rolling' | 'decide' | 'landed' | 'resolve' | 'flee' | 'shop' | 'game_over';

export interface KaijuChange {
  life?: number;
  fame?: number;
  energy?: number;
}

/** One thing that just happened, with what it changed: the stage plays these one after the other. */
export interface KaijuBeat {
  no: number;
  kind: 'turn' | 'gain' | 'nothing' | 'claws' | 'knockout' | 'flight' | 'enter' | 'card';
  actorId: string;
  changes: Record<string, KaijuChange>;
  /** Knocked out in this beat. */
  downIds?: string[];
  /** Hit in the city: who left it, and who stood firm. */
  fledIds?: string[];
  stayedIds?: string[];
  /** Asked, but without an answer in time. */
  lateIds?: string[];
  place?: KaijuPlace;
  card?: KaijuCardId;
  /** The actor stands up again. */
  returns?: boolean;
}

export interface KaijuFlight {
  attackerId: string;
  /** Hit in the city and asked whether they leave it. */
  askedIds: string[];
  /** What they chose stays with the server until both have. */
  answeredIds: string[];
}

export type KaijuEnding = 'fame' | 'last' | 'dawn';

export interface KaijuRanking {
  playerId: string;
  place: number;
  points: number;
}

export interface KaijuPublicState {
  phase: KaijuPhase;
  options: KaijuOptions;
  round: number;
  /** Goes up with every turn; comes back with a move so that a late tap cannot count twice. */
  turn: number;
  players: KaijuPlayer[];
  activeId: string | null;
  /** null while the die is in the air. */
  dice: Array<KaijuFace | null>;
  /** Places in `dice` of what the player wants to keep. */
  kept: number[];
  rollsMade: number;
  rollsLeft: number;
  /** The clock ran out during this turn. */
  timedOut: boolean;
  beat: KaijuBeat | null;
  flight: KaijuFlight | null;
  /** The active player has bought one more turn. */
  encore: boolean;
  offer: KaijuCardId[];
  /** Goes up whenever the offer changes. */
  offerNo: number;
  rankings: KaijuRanking[] | null;
  ending: KaijuEnding | null;
  phaseDeadline?: number;
}

export interface KaijuPrivateState {
  playerId: string;
}

export const kaijuHas = (player: KaijuPlayer, card: KaijuCardId): boolean => player.cards.includes(card);

export const isKaijuUp = (player: KaijuPlayer): boolean => player.status === 'up';

/** Everybody else who is still in the match, also those who lie on the ground right now. */
export const kaijuRivals = (players: readonly KaijuPlayer[], id: string): KaijuPlayer[] =>
  players.filter((p) => p.playerId !== id && p.status !== 'out');

export function kaijuHarbourOpen(players: readonly KaijuPlayer[]): boolean {
  return players.filter((p) => p.status !== 'out').length >= KAIJU_RULES.harbourFrom;
}

/** Who plays after the active player, if the match goes on. */
export function kaijuNextUp({ players, activeId, encore }: Pick<KaijuPublicState, 'players' | 'activeId' | 'encore'>): string | undefined {
  if (encore) return activeId ?? undefined;
  const at = players.findIndex((p) => p.playerId === activeId);
  return [...players.slice(at + 1), ...players.slice(0, at)].find((p) => p.status !== 'out')?.playerId;
}

/** How many monsters outside the city still have a turn before this one does: what it faces if it stays in the city. */
export function kaijuAttackersBefore({ players, activeId }: Pick<KaijuPublicState, 'players' | 'activeId'>, id: string): number {
  const at = players.findIndex((p) => p.playerId === activeId);
  const order = [...players.slice(at + 1), ...players.slice(0, at)];
  const until = order.findIndex((p) => p.playerId === id);
  return order.slice(0, until).filter((p) => p.status !== 'out' && p.place === null).length;
}

export function kaijuFreePlace(players: readonly KaijuPlayer[]): KaijuPlace | null {
  const taken = new Set(players.map((p) => p.place));
  if (!taken.has('city')) return 'city';
  return kaijuHarbourOpen(players) && !taken.has('harbour') ? 'harbour' : null;
}

export function kaijuPrice(player: KaijuPlayer, card: KaijuCardId): number {
  const discount = kaijuHas(player, 'regular') ? KAIJU_CARDS.regular.n : 0;
  return Math.max(1, KAIJU_CARDS[card].cost - discount);
}

/** What `amount` damage really takes from a monster. */
export const kaijuDamage = (target: KaijuPlayer, amount: number): number =>
  kaijuHas(target, 'iron_scales') && amount <= KAIJU_CARDS.iron_scales.n ? 0 : amount;

/** What the claws reach: from the city everyone outside, from outside everyone in the city. */
export function kaijuTargets(players: readonly KaijuPlayer[], attacker: KaijuPlayer): KaijuPlayer[] {
  const inCity = attacker.place !== null;
  return players.filter((p) => isKaijuUp(p) && p !== attacker && (p.place !== null) !== inCity);
}

export interface KaijuOutcome {
  fame: number;
  energy: number;
  heal: number;
  /** Damage to each monster the claws reach. */
  hits: Record<string, number>;
}

/** What these dice do for a player. The engine, the AI and the hint on the phone all ask here. */
export function readKaijuDice(
  players: readonly KaijuPlayer[],
  playerId: string,
  dice: ReadonlyArray<KaijuFace | null>,
): KaijuOutcome {
  const me = players.find((p) => p.playerId === playerId);
  if (!me) return { fame: 0, energy: 0, heal: 0, hits: {} };
  const count = (face: KaijuFace) => dice.filter((d) => d === face).length;

  let fame = 0;
  for (const number of [1, 2, 3] as const) {
    if (count(number) >= 3) fame += number + count(number) - 3;
  }
  if (count(1) >= 3 && kaijuHas(me, 'selfie_stick')) fame += KAIJU_CARDS.selfie_stick.n;

  const canHeal = me.place === null || kaijuHas(me, 'city_clinic');
  const claws = count('claw');
  const strength = claws > 0 && kaijuHas(me, 'whetstone') ? claws + KAIJU_CARDS.whetstone.n : claws;
  const targets = strength > 0 ? kaijuTargets(players, me) : [];
  return {
    fame,
    energy: count('bolt'),
    heal: canHeal ? Math.min(count('heart'), me.maxLife - me.life) : 0,
    hits: Object.fromEntries(targets.map((t) => [t.playerId, kaijuDamage(t, strength)])),
  };
}

/** Why a card would do nothing, or hurt too much, for this player right now. */
export type KaijuCardObstacle = 'energy' | 'life' | 'healthy' | 'in_city' | 'nobody_in_city' | 'nothing_to_take';

export function kaijuCardObstacle(
  players: readonly KaijuPlayer[],
  buyer: KaijuPlayer,
  card: KaijuCardId,
): KaijuCardObstacle | null {
  if (kaijuPrice(buyer, card) > buyer.energy) return 'energy';
  const rivals = kaijuRivals(players, buyer.playerId);
  switch (card) {
    case 'rampage':
      return buyer.life <= kaijuDamage(buyer, KAIJU_CARDS.rampage.n) ? 'life' : null;
    case 'night_market':
    case 'hot_spring':
      return buyer.life >= buyer.maxLife ? 'healthy' : null;
    case 'airdrop':
      return buyer.place !== null ? 'in_city' : null;
    case 'earthquake':
      return rivals.some((p) => p.place !== null) ? null : 'nobody_in_city';
    case 'power_line':
    case 'blackout':
      return rivals.some((p) => p.energy > 0) ? null : 'nothing_to_take';
    case 'scandal':
      return rivals.some((p) => p.fame > 0) ? null : 'nothing_to_take';
    default:
      return null;
  }
}
