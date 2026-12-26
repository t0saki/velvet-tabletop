import {
  DERBY_FINISH,
  DERBY_ROLLS,
  DERBY_SPACES,
  DERBY_TORTOISES,
  slipGain,
  type DerbyBoard,
  type DerbyOdds,
  type DerbyPile,
  type DerbySlip,
  type DerbyTortoise,
  type DerbyTrack,
} from '../../shared/types/derby.js';
import { randomInt } from '../lib/random.js';

/** What the future of a race depends on. All of it lies open on the table. */
export interface RaceSituation {
  track: DerbyTrack;
  boards: Readonly<Record<string, DerbyBoard>>;
  diceLeft: readonly DerbyTortoise[];
}

/**
 * The race in numbers, because tens of thousands of moves are played out for one turn. A stack is
 * a single integer, three bits per tortoise with the lowest one in the lowest bits.
 */
interface FastRace {
  stacks: Int32Array;
  spaceOf: Int32Array;
  /** What the board on a space adds to a landing: 1, -1 or, without a board, 0. */
  push: Int32Array;
}

type Random = (max: number) => number;

const COUNT = DERBY_TORTOISES.length;
const ALL_DICE = (1 << COUNT) - 1;

const bitsUsed = (stack: number) => (((34 - Math.clz32(stack)) / 3) | 0) * 3;

function bitsBelow(stack: number, t: number): number {
  let bits = 0;
  while (((stack >> bits) & 7) !== t + 1) bits += 3;
  return bits;
}

function toFast({ track, boards }: Pick<RaceSituation, 'track' | 'boards'>): FastRace {
  const race: FastRace = {
    stacks: new Int32Array(DERBY_FINISH + 1),
    spaceOf: new Int32Array(COUNT),
    push: new Int32Array(DERBY_FINISH + 1),
  };
  track.forEach((stack, space) =>
    stack.forEach((name, level) => {
      const t = DERBY_TORTOISES.indexOf(name);
      race.stacks[space] |= (t + 1) << (3 * level);
      race.spaceOf[t] = space;
    }),
  );
  for (const { space, side } of Object.values(boards)) race.push[space] = side === 'spring' ? 1 : -1;
  return race;
}

const diceMask = (dice: readonly DerbyTortoise[]) =>
  dice.reduce((mask, name) => mask | (1 << DERBY_TORTOISES.indexOf(name)), 0);

const landingFrom = (space: number, roll: number) => Math.min(DERBY_FINISH, space + roll);

/** Moves a tortoise with its riders and returns the space the die took them to. */
function step({ stacks, spaceOf, push }: FastRace, t: number, roll: number): number {
  const from = spaceOf[t];
  const below = bitsBelow(stacks[from], t);
  const group = stacks[from] >> below;
  stacks[from] &= (1 << below) - 1;
  const landed = landingFrom(from, roll);
  const to = landed + push[landed];
  const there = stacks[to];
  stacks[to] = push[landed] < 0 ? group | (there << bitsUsed(group)) : there | (group << bitsUsed(there));
  for (let g = group; g; g >>= 3) spaceOf[(g & 7) - 1] = to;
  return landed;
}

/** The first and the second as the race stands. */
function leaders(stacks: Int32Array): [first: number, second: number] {
  let first = -1;
  for (let space = DERBY_FINISH; space > 0; space--) {
    for (let bits = bitsUsed(stacks[space]) - 3; bits >= 0; bits -= 3) {
      const t = ((stacks[space] >> bits) & 7) - 1;
      if (first >= 0) return [first, t];
      first = t;
    }
  }
  return [first, first];
}

function lastOf(stacks: Int32Array): number {
  let space = 1;
  while (!stacks[space]) space++;
  return (stacks[space] & 7) - 1;
}

const byTortoise = (values: ArrayLike<number>) =>
  Object.fromEntries(DERBY_TORTOISES.map((name, t) => [name, values[t]])) as Record<DerbyTortoise, number>;

/** Exact, over every order and roll of the dice that are left: 29,160 cases at most. */
export function legOdds(situation: RaceSituation): DerbyOdds {
  const race = toFast(situation);
  const { stacks, spaceOf, push } = race;
  const lead = new Float64Array(COUNT);
  const second = new Float64Array(COUNT);
  const hit = new Float64Array(DERBY_SPACES + 1);
  let finish = 0;

  const explore = (dice: number, left: number, chance: number, landings: number) => {
    if (left === 0 || stacks[DERBY_FINISH]) {
      const [a, b] = leaders(stacks);
      lead[a] += chance;
      second[b] += chance;
      if (stacks[DERBY_FINISH]) finish += chance;
      return;
    }
    const share = chance / (left * DERBY_ROLLS.length);
    for (let t = 0; t < COUNT; t++) {
      if (!(dice & (1 << t))) continue;
      const from = spaceOf[t];
      const stackBefore = stacks[from];
      for (const roll of DERBY_ROLLS) {
        const landed = landingFrom(from, roll);
        const to = landed + push[landed];
        const targetBefore = stacks[to];
        step(race, t, roll);
        if (landed <= DERBY_SPACES && !(landings & (1 << landed))) hit[landed] += share;
        explore(dice ^ (1 << t), left - 1, share, landings | (1 << landed));

        stacks[to] = targetBefore;
        stacks[from] = stackBefore;
        for (let g = stackBefore >> bitsBelow(stackBefore, t); g; g >>= 3) spaceOf[(g & 7) - 1] = from;
      }
    }
  };
  explore(diceMask(situation.diceLeft), situation.diceLeft.length, 1, 0);
  return { lead: byTortoise(lead), second: byTortoise(second), hit: Array.from(hit), finish };
}

/** A quick generator for the many throws of a rollout; its seed comes from the game's own source. */
function quickRandom(seed: number): Random {
  let a = seed | 1;
  return (max) => {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    return (((a >>> 0) / 4_294_967_296) * max) | 0;
  };
}

/** Draws these dice in random order until all are gone or somebody is over the line. */
function playLeg(race: FastRace, dice: number, random: Random, onLand?: (space: number) => void): void {
  const order: number[] = [];
  for (let t = 0; t < COUNT; t++) if (dice & (1 << t)) order.push(t);
  for (let left = order.length; left > 0 && !race.stacks[DERBY_FINISH]; left--) {
    const i = random(left);
    const t = order[i];
    order[i] = order[left - 1];
    const landed = step(race, t, 1 + random(DERBY_ROLLS.length));
    onLand?.(landed);
  }
}

function copyInto(target: FastRace, source: FastRace): void {
  target.stacks.set(source.stacks);
  target.spaceOf.set(source.spaceOf);
  target.push.set(source.push);
}

/** Plays the rest of the race many times and counts who wins and who comes last. */
export function sampleRace(
  situation: RaceSituation,
  samples: number,
): Record<DerbyPile, Record<DerbyTortoise, number>> {
  const start = toFast(situation);
  const race = toFast(situation);
  const dice = diceMask(situation.diceLeft);
  const random = quickRandom(randomInt(2 ** 31));
  const winner = new Float64Array(COUNT);
  const last = new Float64Array(COUNT);
  for (let i = 0; i < samples; i++) {
    copyInto(race, start);
    playLeg(race, dice, random);
    race.push.fill(0);
    while (!race.stacks[DERBY_FINISH]) playLeg(race, ALL_DICE, random);
    winner[leaders(race.stacks)[0]] += 1 / samples;
    last[lastOf(race.stacks)] += 1 / samples;
  }
  return { winner: byTortoise(winner), last: byTortoise(last) };
}

/**
 * What the rest of the leg brings a player on average: landings on their board plus their slips.
 * The same `seed` gives the same throws, so two boards can be compared with few samples.
 */
export function sampleLegIncome(
  situation: RaceSituation,
  { playerId, slips }: { playerId: string; slips: readonly DerbySlip[] },
  { samples, seed }: { samples: number; seed: number },
): number {
  const start = toFast(situation);
  const race = toFast(situation);
  const dice = diceMask(situation.diceLeft);
  const random = quickRandom(seed);
  const mySpace = situation.boards[playerId]?.space;
  let income = 0;
  for (let i = 0; i < samples; i++) {
    copyInto(race, start);
    playLeg(race, dice, random, (space) => {
      if (space === mySpace) income += 1;
    });
    if (slips.length === 0) continue;
    const order = leaders(race.stacks).map((t) => DERBY_TORTOISES[t]);
    for (const slip of slips) income += slipGain(slip, order);
  }
  return income / samples;
}
