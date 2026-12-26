import {
  KAIJU_CARDS,
  KAIJU_MONSTERS,
  KAIJU_RULES,
  isKaijuUp,
  kaijuAttackersBefore,
  kaijuCardObstacle,
  kaijuDamage,
  kaijuFreePlace,
  kaijuHas,
  kaijuPrice,
  kaijuRivals,
  kaijuTargets,
  readKaijuDice,
  type KaijuCardId,
  type KaijuFace,
  type KaijuPlayer,
} from '../../shared/types/kaiju.js';
import type { PlayerSeat } from '../../shared/types.js';
import type { KaijuAction, KaijuState } from '../games/kaiju.js';
import { pickOne, randomInt } from '../lib/random.js';
import { MOST_DICE, chooseKeep, type FaceCounts } from './kaijuDice.js';

/** What a player cares about, measured against one fame. */
interface Temperament {
  damage: number;
  energy: number;
  life: number;
  /** Life points it wants to have, in the city, for every attacker still to come before its own turn. */
  caution: number;
}

const TEMPERAMENTS: readonly Temperament[] = [
  /** The brawler. */
  { damage: 0.35, energy: 0.6, life: 1.4, caution: 1.6 },
  /** The collector. */
  { damage: 0.15, energy: 0.85, life: 1.6, caution: 2.1 },
  /** The fame hunter. */
  { damage: 0.2, energy: 0.6, life: 1.5, caution: 1.9 },
  /** The careful one. */
  { damage: 0.2, energy: 0.7, life: 2, caution: 2.5 },
];

function temperamentOf(seatId: string): Temperament {
  let hash = 0;
  for (const ch of seatId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TEMPERAMENTS[hash % TEMPERAMENTS.length];
}

const WINNING = 40;
/** Damage a monster in the city takes from one attacker's turn, on average. */
const DAMAGE_PER_TURN = 1.1;

const fameWorth = (p: KaijuPlayer, gain: number) => (p.fame + gain >= KAIJU_RULES.fameToWin ? WINNING : gain);

/** Falling costs fame, so the last points of life are worth the most. */
function lifeWorth(p: KaijuPlayer, life: number, out: boolean): number {
  if (life <= 0) return 0;
  const stake = out ? 22 + p.cards.length : 3 + Math.min(p.fame, KAIJU_RULES.fallFame);
  return stake * (1 - Math.exp(-life / 2.6)) + life * 0.25;
}

const energyWorth = (energy: number) => Math.min(energy, 9) + Math.max(0, energy - 9) * 0.3;

const attackersOutside = (s: KaijuState) => s.players.filter((p) => isKaijuUp(p) && p.place === null).length;

const holdWorth = (me: KaijuPlayer) =>
  fameWorth(me, KAIJU_RULES.holdFame + (kaijuHas(me, 'landlord') ? KAIJU_CARDS.landlord.n : 0));

/** What it is worth to walk into the city now and stand there until one's next turn. */
function cityWorth(s: KaijuState, me: KaijuPlayer, attackers: number): number {
  const t = temperamentOf(me.playerId);
  const expected = attackers * (kaijuHas(me, 'iron_scales') ? DAMAGE_PER_TURN * 0.7 : DAMAGE_PER_TURN);
  const out = s.options.afterKnockout === 'out';
  const loss = (lifeWorth(me, me.life, out) - lifeWorth(me, Math.max(0, me.life - expected), out)) * t.life * 0.6;
  const holds = Math.min(1, Math.max(0.1, me.life / (attackers * t.caution * 2)));
  return holdWorth(me) * holds - loss;
}

/** Whoever cannot come back takes fewer chances. */
const FINAL_CAUTION = 2.2;

/**
 * Simulated matches say: stay with about two points of life for each attacker who still comes before
 * one's own turn. Less is enough when holding the city wins the match.
 */
function wantsToFlee(s: KaijuState, me: KaijuPlayer): boolean {
  let needed = temperamentOf(me.playerId).caution;
  if (s.options.afterKnockout === 'out') needed *= FINAL_CAUTION;
  if (kaijuHas(me, 'iron_scales')) needed *= 0.7;
  if (holdWorth(me) === WINNING) needed /= 2;
  return me.life <= kaijuAttackersBefore(s, me.playerId) * needed;
}

function hitWorth(s: KaijuState, me: KaijuPlayer, target: KaijuPlayer, damage: number): number {
  if (damage <= 0) return 0;
  const t = temperamentOf(me.playerId);
  const rivals = kaijuRivals(s.players, me.playerId).length;
  if (damage >= target.life) {
    const last = s.options.afterKnockout === 'out' && !s.players.some((p) => isKaijuUp(p) && p !== me && p !== target);
    return last ? WINNING : fameWorth(me, KAIJU_RULES.knockoutFame) + (1 + Math.min(target.fame, KAIJU_RULES.fallFame)) / rivals;
  }
  // Hurting one of many rivals mostly helps the others; against a single one it is pure gain.
  const leading = Math.max(0, target.fame - me.fame) * 0.03;
  return damage * (t.damage + leading) * (4 / rivals);
}

/**
 * What the dice in hand are worth to this player if it stops now. The faces do not influence each
 * other, so each one is valued once per number of dice and a handful is a sum of six table entries.
 */
function diceWorth(s: KaijuState, me: KaijuPlayer): (counts: FaceCounts) => number {
  const t = temperamentOf(me.playerId);
  const out = s.options.afterKnockout === 'out';
  const outcomes = (face: KaijuFace) =>
    Array.from({ length: MOST_DICE + 1 }, (_, n) => readKaijuDice(s.players, me.playerId, Array<KaijuFace>(n).fill(face)));
  const [ones, twos, threes] = ([1, 2, 3] as const).map((face) => outcomes(face).map((o) => o.fame));
  const claws = outcomes('claw').map((o) => clawWorth(s, me, o.hits));
  const hearts = outcomes('heart').map((o) => (lifeWorth(me, me.life + o.heal, out) - lifeWorth(me, me.life, out)) * t.life);
  const bolts = outcomes('bolt').map((o) => (energyWorth(me.energy + o.energy) - energyWorth(me.energy)) * t.energy);
  return ([one, two, three, claw, heart, bolt]) =>
    fameWorth(me, ones[one] + twos[two] + threes[three]) + claws[claw] + hearts[heart] + bolts[bolt];
}

/** Damage and what it leads to: a monster driven out of the city leaves its place to the attacker. */
function clawWorth(s: KaijuState, me: KaijuPlayer, hits: Record<string, number>): number {
  let worth = 0;
  let leaves = kaijuFreePlace(s.players) === null ? 0 : 1;
  for (const target of kaijuTargets(s.players, me)) {
    const damage = hits[target.playerId] ?? 0;
    if (damage <= 0) continue;
    worth += hitWorth(s, me, target, damage) - (kaijuHas(target, 'back_spikes') ? 0.8 : 0);
    const life = target.life - damage;
    leaves = Math.max(leaves, life <= 0 ? 1 : life <= 3 ? 0.85 : life <= 5 ? 0.5 : 0.15);
  }
  if (me.place !== null) return worth;
  return worth + leaves * (KAIJU_RULES.enterFame + cityWorth(s, me, attackersOutside(s) - 1));
}

/** What a card is worth, in fame, before looking at the price. */
function cardWorth(s: KaijuState, me: KaijuPlayer, card: KaijuCardId): number {
  const { n } = KAIJU_CARDS[card];
  const out = s.options.afterKnockout === 'out';
  const everyone = kaijuRivals(s.players, me.playerId);
  const standing = everyone.filter(isKaijuUp);
  const turnsLeft = Math.min(KAIJU_RULES.lastRound - s.round, (KAIJU_RULES.fameToWin + 2 - Math.max(...s.players.map((p) => p.fame))) / 2);
  const lifeGain = (life: number) => lifeWorth(me, Math.min(me.maxLife, me.life + life), out) - lifeWorth(me, me.life, out);
  const strike = (targets: KaijuPlayer[]) => targets.reduce((sum, p) => sum + hitWorth(s, me, p, kaijuDamage(p, n)), 0);
  const top = (of: KaijuPlayer[], value: (p: KaijuPlayer) => number) => of.filter((p) => value(p) === Math.max(...of.map(value)));
  switch (card) {
    case 'front_page':
    case 'movie':
    case 'statue':
      return fameWorth(me, n);
    case 'rampage':
      return fameWorth(me, n) + lifeGain(-kaijuDamage(me, n));
    case 'night_market':
    case 'hot_spring':
      return lifeGain(n);
    case 'thunderstorm':
    case 'meteor':
      return strike(standing);
    case 'tail_whip':
      return strike(top(standing, (p) => p.fame));
    case 'earthquake':
      return strike(standing.filter((p) => p.place !== null));
    case 'power_line':
      return everyone.reduce((sum, p) => sum + Math.min(n, p.energy), 0) * 0.6;
    case 'blackout':
      return everyone.reduce((sum, p) => sum + Math.min(n, p.energy), 0) * 0.2;
    case 'scandal':
      return top(everyone, (p) => p.fame).reduce((sum, p) => sum + Math.min(n, p.fame) * (p.fame > me.fame ? 0.5 : 0.2), 0);
    case 'stolen_lunch':
      return strike(top(standing, (p) => p.life)) + lifeGain(n);
    case 'airdrop':
      return KAIJU_RULES.enterFame + cityWorth(s, me, attackersOutside(s));
    case 'encore':
      return 3.5;
    case 'second_head':
      return turnsLeft * 0.7;
    case 'spring_legs':
      return turnsLeft * 0.55;
    case 'iron_scales':
      return turnsLeft * 0.7;
    case 'whetstone':
      return turnsLeft * 0.65;
    case 'back_spikes':
    case 'banana_peel':
      return turnsLeft * 0.35;
    case 'selfie_stick':
      return turnsLeft * 0.4;
    case 'fan_club':
      return turnsLeft * 0.6;
    case 'landlord':
      return turnsLeft * (me.place ? 0.6 : 0.4);
    case 'city_clinic':
      return turnsLeft * (me.place ? 0.5 : 0.3);
    case 'eel_tail':
      return turnsLeft * 0.5;
    case 'big_belly':
      return lifeWorth(me, me.life + n, out) - lifeWorth(me, me.life, out) + turnsLeft * 0.15;
    case 'sticky_paws':
      return turnsLeft * 0.45;
    case 'night_nurse':
      return turnsLeft * 0.5;
    case 'regular':
      return turnsLeft * 0.3;
    case 'spare_egg':
      return lifeWorth(me, 5, out) * (1 - Math.min(0.8, me.life / 14)) + 1;
  }
}

const jitter = () => 0.85 + randomInt(31) / 100;

function shop(s: KaijuState, me: KaijuPlayer): KaijuAction {
  const { turn, offerNo } = s;
  const t = temperamentOf(me.playerId);
  let best: { card: KaijuCardId; gain: number } | null = null;
  for (const card of s.offer) {
    if (kaijuCardObstacle(s.players, me, card)) continue;
    const gain = cardWorth(s, me, card) * jitter() - kaijuPrice(me, card) * (0.35 + t.energy * 0.2);
    if (gain > 0 && (!best || gain > best.gain)) best = { card, gain };
  }
  if (best) return { type: 'buy', turn, offerNo, card: best.card };
  // Plenty of energy and nothing to spend it on: look for something better.
  const saving = s.offer.some((card) => cardWorth(s, me, card) > kaijuPrice(me, card) * 0.6);
  if (!saving && me.energy >= KAIJU_RULES.sweepCost + 4) return { type: 'sweep', turn, offerNo };
  return { type: 'done', turn };
}

/** The guests choose first; what they leave is shared out among the AI players. */
function chooseMonster(s: KaijuState, me: KaijuPlayer, seats: readonly PlayerSeat[]): KaijuAction | null {
  if (me.monster) return null;
  const choosing = (id: string) => s.players.some((p) => p.playerId === id && !p.monster);
  if (seats.some((seat) => !seat.isBot && !seat.botTakeover && seat.connected && choosing(seat.id))) return null;
  const free = KAIJU_MONSTERS.filter((m) => s.players.every((p) => p.monster !== m));
  return { type: 'choose', monster: pickOne(free) };
}

export function kaijuBotAction(s: KaijuState, botId: string, seats: readonly PlayerSeat[]): KaijuAction | null {
  const me = s.players.find((p) => p.playerId === botId);
  if (!me) return null;
  if (s.phase === 'choose') return chooseMonster(s, me, seats);
  if (s.phase === 'flee') {
    const asked = s.flight!.askedIds.includes(botId) && !(botId in s.flight!.answers);
    return asked ? { type: 'flee', turn: s.turn, flee: wantsToFlee(s, me) } : null;
  }
  if (s.activeId !== botId) return null;
  const { turn, rollsMade } = s;
  switch (s.phase) {
    case 'ready':
      return { type: 'roll', turn, roll: rollsMade, keep: [] };
    case 'decide': {
      const keep = chooseKeep(s.dice, s.rollsLeft, diceWorth(s, me));
      return keep.length === s.dice.length ? { type: 'stop', turn, roll: rollsMade } : { type: 'roll', turn, roll: rollsMade, keep };
    }
    case 'shop':
      return shop(s, me);
    default:
      return null;
  }
}
