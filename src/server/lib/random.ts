import crypto from 'node:crypto';

/** Uniform integer in [0, max). */
export type RandomInt = (max: number) => number;

let source: RandomInt = (max) => crypto.randomInt(max);

export function randomInt(max: number): number {
  return max <= 1 ? 0 : source(max);
}

export function pickOne<T>(items: readonly T[]): T {
  return items[randomInt(items.length)];
}

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Test hook: replay the same shuffles and dice from a seed. Returns a restore function. */
export function seedRandom(seed: number): () => void {
  const previous = source;
  let a = seed >>> 0;
  source = (max) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * max);
  };
  return () => {
    source = previous;
  };
}
