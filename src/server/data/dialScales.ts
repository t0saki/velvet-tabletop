import type { DialEnds } from '../../shared/types/dial.js';
import { LIFE_SCALES } from './dialScalesLife.js';
import { PEOPLE_SCALES } from './dialScalesPeople.js';
import { WORLD_SCALES } from './dialScalesWorld.js';

/** Something that stands at this place of the scale, 0 to 100. */
export type DialExample = [position: number, zh: string, en: string];

export interface DialScale extends DialEnds {
  id: string;
  /** What AI players say, and how they place what others say. */
  examples: DialExample[];
}

/** One scale from left to right, as it stands in the lists. */
export type DialScaleRow = [
  id: string,
  zh: [left: string, right: string],
  en: [left: string, right: string],
  examples: DialExample[],
];

export const DIAL_SCALES: DialScale[] = [...LIFE_SCALES, ...WORLD_SCALES, ...PEOPLE_SCALES].map(
  ([id, zh, en, examples]) => ({
    id,
    left: { zh: zh[0], en: en[0] },
    right: { zh: zh[1], en: en[1] },
    examples,
  }),
);
