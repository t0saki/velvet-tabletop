import { KAIJU_FACES, type KaijuFace } from '../../shared/types/kaiju.js';

/**
 * Which dice to keep, worked out exactly. Dice are looked at as counts per face: there are only
 * 1716 different handfuls of up to seven dice, so every possible future of a turn can be valued
 * in well under a millisecond.
 */
export const MOST_DICE = 7;
const FACES = KAIJU_FACES.length;

/** How many dice show each face, in the order of KAIJU_FACES. */
export type FaceCounts = readonly number[];

interface Handfuls {
  counts: FaceCounts[];
  size: number[];
  /** Index of the handful with one more, or one fewer, die of that face; -1 when there is none. */
  plus: number[][];
  minus: number[][];
  indexOf: Map<string, number>;
}

function listHandfuls(): Handfuls {
  const counts: number[][] = [];
  const grow = (prefix: number[], left: number) => {
    if (prefix.length === FACES) counts.push(prefix);
    else for (let n = 0; n <= left; n++) grow([...prefix, n], left - n);
  };
  grow([], MOST_DICE);
  const indexOf = new Map(counts.map((c, i) => [c.join(), i]));
  const neighbours = (step: number) =>
    counts.map((c) => KAIJU_FACES.map((_, f) => indexOf.get(c.map((n, i) => (i === f ? n + step : n)).join()) ?? -1));
  return {
    counts,
    size: counts.map((c) => c.reduce((a, b) => a + b, 0)),
    plus: neighbours(1),
    minus: neighbours(-1),
    indexOf,
  };
}

const HANDFULS = listHandfuls();
/** From full hands down to the empty one, and the other way round. */
const BY_SIZE_DOWN = HANDFULS.size.map((_, i) => i).sort((a, b) => HANDFULS.size[b] - HANDFULS.size[a]);
const BY_SIZE_UP = [...BY_SIZE_DOWN].reverse();

const countsOf = (dice: readonly KaijuFace[]) => KAIJU_FACES.map((face) => dice.filter((d) => d === face).length);

/** For every handful of kept dice, what it is worth to roll the others with `after` as the value of the result. */
function valueOfKeeping(total: number, after: Float64Array, stopping: Float64Array): Float64Array {
  const expected = Float64Array.from(after);
  const value = new Float64Array(after.length);
  for (const i of BY_SIZE_DOWN) {
    const size = HANDFULS.size[i];
    if (size > total) continue;
    if (size < total) {
      let sum = 0;
      for (const next of HANDFULS.plus[i]) sum += expected[next];
      expected[i] = sum / FACES;
    }
    value[i] = size === total ? stopping[i] : expected[i];
  }
  return value;
}

/** For every handful, the best value among all the ways to keep some of it. */
function bestOfSubsets(total: number, keeping: Float64Array): Float64Array {
  const best = Float64Array.from(keeping);
  for (const i of BY_SIZE_UP) {
    if (HANDFULS.size[i] > total) continue;
    for (const fewer of HANDFULS.minus[i]) if (fewer >= 0 && best[fewer] > best[i]) best[i] = best[fewer];
  }
  return best;
}

/**
 * The places of the dice to keep. All of them means: stop here.
 * `worth` says what a final handful is worth to this player.
 */
export function chooseKeep(dice: readonly KaijuFace[], rollsLeft: number, worth: (counts: FaceCounts) => number): number[] {
  const total = dice.length;
  const stopping = Float64Array.from(HANDFULS.counts, (c, i) => (HANDFULS.size[i] === total ? worth(c) : 0));
  let after: Float64Array = stopping;
  for (let r = 1; r < rollsLeft; r++) after = bestOfSubsets(total, valueOfKeeping(total, after, stopping));
  const keeping = valueOfKeeping(total, after, stopping);
  const best = bestOfSubsets(total, keeping);

  const kept = countsOf(dice);
  let at = HANDFULS.indexOf.get(kept.join())!;
  while (keeping[at] < best[at] - 1e-9) {
    const face = HANDFULS.minus[at].findIndex((fewer) => fewer >= 0 && best[fewer] >= best[at] - 1e-9);
    kept[face] -= 1;
    at = HANDFULS.minus[at][face];
  }
  return dice.flatMap((face, i) => {
    const f = KAIJU_FACES.indexOf(face);
    if (kept[f] === 0) return [];
    kept[f] -= 1;
    return [i];
  });
}
