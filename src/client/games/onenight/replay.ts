import type { OnenightPlace, OnenightRole, OnenightTruth } from '../../../shared/types/onenight.js';

/** Where every dealt card lies after so many steps of the night: by the place it was dealt to. */
export function cardPositions({ dealt, night }: OnenightTruth, steps: number): Record<OnenightPlace, OnenightPlace> {
  const at = Object.fromEntries(Object.keys(dealt).map((place) => [place, place]));
  for (const { swapped } of night.slice(0, steps)) {
    if (!swapped) continue;
    for (const card of Object.keys(at)) {
      const side = swapped.indexOf(at[card]);
      if (side >= 0) at[card] = swapped[1 - side];
    }
  }
  return at;
}

/** Which card lies at every place after so many steps. */
export function cardsAfter(truth: OnenightTruth, steps: number): Record<OnenightPlace, OnenightRole> {
  const at = cardPositions(truth, steps);
  return Object.fromEntries(Object.entries(at).map(([card, place]) => [place, truth.dealt[card]]));
}
