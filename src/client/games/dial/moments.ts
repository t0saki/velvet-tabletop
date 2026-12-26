import type { DialRound } from '../../../shared/types/dial.js';

export interface HintMoment {
  round: DialRound;
  /** What it brought: for the table together, or for each needle on average. To one decimal. */
  points: number;
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const distances = ({ needles, mark }: DialRound) => needles.map((needle) => Math.abs(needle.value - mark));

/** Nothing for a round without needles. */
export function pointsOf({ tableNeedle, needles }: DialRound): number | undefined {
  if (needles.length === 0) return undefined;
  return tableNeedle?.points ?? Math.round(mean(needles.map((needle) => needle.points)) * 10) / 10;
}

/** The hint that was understood best and the one that led everybody astray. */
export function hintMoments(history: DialRound[]): { best?: HintMoment; worst?: HintMoment } {
  const ranked = history
    .flatMap((round) => {
      const points = pointsOf(round);
      return points === undefined ? [] : [{ round, points, off: mean(distances(round)) }];
    })
    .sort((a, b) => b.points - a.points || a.off - b.off);
  return { best: ranked[0], worst: ranked.length > 1 ? ranked.at(-1) : undefined };
}

/** The two whose needles and hints were closest to each other: two people, or a person and an AI player when there is only one. */
export function closestPair(history: DialRound[], people: string[]): [string, string] | undefined {
  const byPair = new Map<string, number[]>();
  for (const { hinterId, mark, needles } of history) {
    for (const { playerId, value } of needles) {
      const known = [hinterId, playerId].filter((id) => people.includes(id)).length;
      if (known < Math.min(2, people.length)) continue;
      const pair = [hinterId, playerId].sort().join(' ');
      byPair.set(pair, [...(byPair.get(pair) ?? []), Math.abs(value - mark)]);
    }
  }
  const [closest] = [...byPair].sort(([, a], [, b]) => mean(a) - mean(b));
  return closest?.[0].split(' ') as [string, string] | undefined;
}
