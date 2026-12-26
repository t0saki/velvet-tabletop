import { DREAMS_CARDS_A } from './dreamsCardsA.js';
import { DREAMS_CARDS_B } from './dreamsCardsB.js';
import { DREAMS_CARDS_C } from './dreamsCardsC.js';

/** What a picture says to an AI player. The lists are separated by commas. */
interface DreamsWords {
  /** What can be seen. Too plain for a clue. */
  seen: string;
  /** What it makes one think of; each is a clue in itself. */
  ideas: string;
  /** Clues the way people would put them. */
  lines: string[];
}

export interface DreamsCardText {
  /** Also the name of the file: public/images/dreams/<id>.webp */
  id: string;
  zh: DreamsWords;
  en: DreamsWords;
}

export const DREAMS_CARDS: DreamsCardText[] = [...DREAMS_CARDS_A, ...DREAMS_CARDS_B, ...DREAMS_CARDS_C];
