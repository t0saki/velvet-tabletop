import type { LocalizedText } from './common.js';

/** A secret word with every other name it goes by. */
export interface OnewordAnswer extends LocalizedText {
  also: string[];
  /** A key of ONEWORD_CATEGORIES. Writers are told only when the match mixes several. */
  categoryId?: string;
}

export interface OnewordClue {
  playerId: string;
  text: string;
  /** Somebody else wrote the same, so the guesser may not see it. */
  cancelled: boolean;
}

/** A card on the table while the guesser is looking: face down when there is no text. */
export interface OnewordTableCard {
  playerId: string;
  text?: string;
}

export type OnewordOutcome = 'correct' | 'wrong' | 'passed' | 'no_clues';

export interface OnewordRound {
  guesserId: string;
  answer: LocalizedText;
  clues: OnewordClue[];
  outcome: OnewordOutcome;
  /** What this round did to the team's score. */
  points: number;
  guess?: string;
  /** The writers let a near miss count. */
  closeEnough?: boolean;
  timedOut?: boolean;
}

export type OnewordPhase =
  /** Writers think of a clue. */
  | 'write'
  /** Writers look for clues that mean the same. */
  | 'review'
  /** The cards are put on the table one by one. */
  | 'show'
  | 'guess'
  /** The guess has been said; hold the breath for a moment. */
  | 'answer'
  /** The guess is not the exact word: the writers decide whether it counts. */
  | 'judge'
  | 'result'
  | 'game_over';

export interface OnewordPublicState {
  phase: OnewordPhase;
  /** From 1. */
  round: number;
  rounds: number;
  score: number;
  guesserId: string;
  nextGuesserId?: string;
  /** In table order, starting next to the guesser. */
  writers: Array<{ playerId: string; written: number }>;
  cluesPerWriter: number;
  /** From `show` until the round is over. */
  table: OnewordTableCard[];
  /** `review` and `judge`: whose opinion counts, and who has given it. */
  voterIds: string[];
  votedIds: string[];
  guess?: string;
  /** `result`: who is ready for the next round. */
  readyIds: string[];
  /** Finished rounds; in `result` the last one is the round everybody is looking at. */
  history: OnewordRound[];
  /** Party points for everybody, at the end. */
  partyPoints?: number;
  phaseDeadline?: number;
}

export interface OnewordReviewClue extends OnewordClue {
  /** Writers who say this one means the same as another. */
  markedBy: string[];
}

export interface OnewordPrivateState {
  playerId: string;
  /** Writers only, like everything below. */
  word?: OnewordAnswer;
  /** My own clues, by slot. */
  mine?: Array<string | null>;
  /** From `review` on. */
  clues?: OnewordReviewClue[];
  /** `judge`: what I said about the guess. */
  myVote?: boolean;
}

// ------------------------------------------------------------------ timing

/** How the clue cards land on the table. */
export function showTimeline(cards: number) {
  const leadMs = 900;
  const stepMs = cards > 5 ? 800 : 1_050;
  return { leadMs, stepMs, totalMs: leadMs + cards * stepMs + 500 };
}

// ----------------------------------------------------------------- scoring

export type OnewordVerdict = 'perfect' | 'great' | 'good' | 'fair' | 'zero';

export function finalVerdict(score: number, rounds: number): { verdict: OnewordVerdict; partyPoints: number } {
  if (score >= rounds) return { verdict: 'perfect', partyPoints: 3 };
  if (score >= rounds * 0.7) return { verdict: 'great', partyPoints: 2 };
  if (score >= rounds * 0.4) return { verdict: 'good', partyPoints: 1 };
  return { verdict: score > 0 ? 'fair' : 'zero', partyPoints: 0 };
}

// --------------------------------------------------------- comparing words

export const MAX_CHINESE_CLUE = 6;
export const MAX_LATIN_CLUE = 20;
export const MAX_GUESS = 30;
const HAN = /\p{Script=Han}/u;

export function cleanText(text: string): string {
  return text
    .normalize('NFKC')
    .trim()
    .replace(/\s+/gu, ' ')
    .replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu, '');
}

/** Case, width, accents, spaces and signs do not make a different word. */
export function wordKey(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .normalize('NFKC')
    .toLowerCase();
}

/** The word itself, and what it is the plural of if it is an English plural. */
export function formsOf(key: string): string[] {
  if (!/^[a-z]{3,}s$/.test(key) || key.endsWith('ss')) return [key];
  const forms = [key, key.slice(0, -1)];
  if (key.endsWith('es')) forms.push(key.slice(0, -2));
  if (key.endsWith('ies')) forms.push(`${key.slice(0, -3)}y`);
  return forms;
}

const sameKey = (a: string, b: string) => formsOf(a).includes(b) || formsOf(b).includes(a);

export function sameWord(a: string, b: string): boolean {
  return sameKey(wordKey(a), wordKey(b));
}

/** swimming, swimmer, swims -> swim */
function stemOf(word: string): string {
  const stem = word.replace(/(?:ing|ers?|ed|es|s|y)$/, '');
  return stem.length < 3 ? word : stem.replace(/([^aeiou])\1$/, '$1');
}

/** "sunny" contains "sun", but "nice" has nothing to do with "ice". */
function contains(clue: string, part: string): boolean {
  if (HAN.test(part)) return part.length >= 2 && clue.includes(part);
  return part.length >= 4 ? clue.includes(part) : part.length === 3 && clue.startsWith(part);
}

const namesOf = (answer: OnewordAnswer) => [answer.zh, answer.en, ...answer.also];

function givesAway(clue: string, answer: OnewordAnswer): boolean {
  const key = wordKey(clue);
  if ([...key].some((char) => HAN.test(char) && answer.zh.includes(char))) return true;
  const names = namesOf(answer).map(wordKey);
  if (names.some((name) => sameKey(key, name) || contains(key, name))) return true;
  if (!/^[a-z]{3,}$/.test(key)) return false;
  return answer.en
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((part) => part.length >= 3)
    .some((part) => contains(key, part) || part.startsWith(key) || part.endsWith(key) || stemOf(key) === stemOf(part));
}

/**
 * Why this clue is not allowed, or null when it is fine.
 * The message is read on an open screen, so it never says which part of the answer it is.
 */
export function clueProblem(text: string, answer: OnewordAnswer): LocalizedText | null {
  const clue = cleanText(text);
  if (!clue) return { zh: '先写一个词', en: 'Write one word first' };
  if (!/^[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*$/u.test(clue)) {
    return { zh: '只能是一个词，不带空格和标点', en: 'One word only, no spaces or signs' };
  }
  if (HAN.test(clue) && [...clue].length > MAX_CHINESE_CLUE) {
    return { zh: `太长了，最多 ${MAX_CHINESE_CLUE} 个字`, en: `Too long: ${MAX_CHINESE_CLUE} characters at most` };
  }
  if ([...clue].length > MAX_LATIN_CLUE) {
    return { zh: `太长了，最多 ${MAX_LATIN_CLUE} 个字母`, en: `Too long: ${MAX_LATIN_CLUE} letters at most` };
  }
  if (givesAway(clue, answer)) {
    return { zh: '不能写谜底，也不能用谜底里的字', en: 'It may not be the answer or a part of it' };
  }
  return null;
}

export function guessProblem(text: string): LocalizedText | null {
  const guess = cleanText(text);
  if (!wordKey(guess)) return { zh: '先写下你的答案', en: 'Write your answer first' };
  if ([...guess].length > MAX_GUESS) return { zh: '答案太长了', en: 'That answer is too long' };
  return null;
}

export function guessMatches(guess: string, answer: OnewordAnswer): boolean {
  const bare = cleanText(guess).replace(/^(?:the|an?)\s+/i, '');
  return namesOf(answer).some((name) => sameWord(bare, name) || sameWord(guess, name));
}
