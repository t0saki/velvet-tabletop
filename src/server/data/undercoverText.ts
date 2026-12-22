import type { UndercoverWord } from './undercoverWords.js';

const HAN = /\p{Script=Han}/u;

/** One line without control characters, or null when it is not text at all. */
export function cleanLine(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value
    .slice(0, 400)
    .replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Same letters, whatever the width, case, accents and punctuation. */
const squash = (text: string): string =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Runs of Latin letters and digits; "我爱QQ音乐" gives ["qq"]. */
const latinWords = (text: string): string[] =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];

function mentions(text: string, name: string): boolean {
  if (HAN.test(name)) return squash(text).includes(squash(name));
  // Whole words only, so that "lion" is not found in "million"; a plural still counts.
  const target = latinWords(name).join('');
  const words = latinWords(text);
  return words.some((_, start) => {
    let joined = '';
    for (const word of words.slice(start)) {
      joined += word;
      if (joined === target || joined === `${target}s`) return true;
      if (joined.length > target.length) return false;
    }
    return false;
  });
}

const namesOf = ({ zh, en, also }: UndercoverWord): string[] => [zh, en, ...also];

/** Does this clue give away the speaker's own word, under any of its names? */
export const containsWord = (text: string, word: UndercoverWord): boolean =>
  namesOf(word).some((name) => mentions(text, name));

function isTypo(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (s: string, from: number) => s.slice(from);
  return (
    rest(a, i + 1) === rest(b, i + 1) || rest(a, i) === rest(b, i + 1) || rest(a, i + 1) === rest(b, i)
  );
}

/**
 * Is this the civilians' word, under any of its names? Forgives case, spaces, an article, a plural
 * and one typo in a longer English word. A part of the word is not enough: a pineapple is no jackfruit.
 */
export function isRightGuess(guess: string, word: UndercoverWord): boolean {
  const said = squash(guess.replace(/^\s*(the|an|a)\s+/i, ''));
  if (!said) return false;
  return namesOf(word).some((full) => {
    const name = squash(full).replace(/^the/, '');
    return said === name || said === `${name}s` || (!HAN.test(name) && isTypo(said, name));
  });
}
