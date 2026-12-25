import type { Language } from '../../shared/types.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { clueProblem, formsOf, sameWord, wordKey, type OnewordAnswer } from '../../shared/types/oneword.js';
import { randomInt } from '../lib/random.js';
import { ONEWORDS, type OnewordEntry } from './oneword.js';
import { toSimplified } from '../lib/hanzi.js';

/** Picks an index with a chance in proportion to its weight. */
function pickWeighted(weights: number[]): number {
  const PRECISION = 1_000_000;
  let left = (randomInt(PRECISION) / PRECISION) * weights.reduce((a, b) => a + b, 0);
  const at = weights.findIndex((weight) => (left -= weight) < 0);
  return at < 0 ? weights.length - 1 : at;
}

/**
 * One clue for an AI writer. It leans towards what comes to mind first, and less so when many
 * others are writing too.
 */
export function thinkOfClue(answer: OnewordAnswer, lang: Language, writers: number, own: string[]): string {
  const options = (ONEWORDS.find((e) => e.en === answer.en)?.clues ?? [])
    .map((clue) => clue[lang])
    .filter((clue) => !own.some((mine) => sameWord(mine, clue)));
  return options[pickWeighted(options.map((_, i) => 1 / (i + writers)))];
}

// ---------------------------------------------------------------- guessing

/** The first idea for a word points at it more strongly than the last one. */
const LAST_IDEA_WEIGHT = 0.6;
const RELATED_WEIGHT = 0.35;
/** 护士 has 医院 among its clues, so 护士 also hints a little at 医院. */
const REVERSE_WEIGHT = 0.6;
/** Below this the clues say nothing to an AI player, and it passes. */
const ENOUGH_EVIDENCE = 2.4;
/** How far off an AI player may be in weighing one word against another. */
const DOUBT = 0.6;
/** A clue that means nothing to an AI player, one time in so many. */
const MISSED_ONE_IN = 4;

interface Idea {
  key: string;
  entry: OnewordEntry;
  strength: number;
}

const ideas: Idea[] = ONEWORDS.flatMap((entry) =>
  entry.clues.flatMap(({ zh, en }, at) => {
    const strength = 1 - ((1 - LAST_IDEA_WEIGHT) * at) / entry.clues.length;
    return [zh, en].map((text) => ({ key: wordKey(text), entry, strength }));
  }),
);

/** Every word a name may stand for: Mouse is an animal in one category and a device in another. */
const byName = new Map<string, OnewordEntry[]>();
for (const entry of ONEWORDS) {
  for (const key of [entry.zh, entry.en, ...entry.also].map(wordKey)) byName.set(key, [...(byName.get(key) ?? []), entry]);
}
ideas.push(
  ...ideas.flatMap(({ key, entry }) =>
    (byName.get(key) ?? []).flatMap((hinted) =>
      [entry.zh, entry.en].map((name) => ({ key: wordKey(name), entry: hinted, strength: REVERSE_WEIGHT })),
    ),
  ),
);

const ideasByForm = new Map<string, Idea[]>();
for (const idea of ideas) {
  for (const form of formsOf(idea.key)) ideasByForm.set(form, [...(ideasByForm.get(form) ?? []), idea]);
}

/** One is part of the other, such as 雪 and 下雪 or sun and sunny. */
function isRelated(a: string, b: string): boolean {
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= (/^[a-z]+$/.test(short) ? 4 : 2) && long.includes(short);
}

/**
 * How strongly a clue points at each word in play; a clue that fits many of them says little
 * about any.
 */
function evidence(clue: string, categories: readonly string[]): Map<OnewordEntry, number> {
  const key = wordKey(clue);
  const inPlay = ({ entry }: Idea) => categories.includes(entry.categoryId);
  const exact = formsOf(key)
    .flatMap((form) => ideasByForm.get(form) ?? [])
    .filter(inPlay);
  const fitting = exact.length > 0 ? exact : ideas.filter((idea) => inPlay(idea) && isRelated(key, idea.key));
  const weight = exact.length > 0 ? 1 : RELATED_WEIGHT;
  const found = new Map<OnewordEntry, number>();
  for (const { entry, strength } of fitting) {
    found.set(entry, Math.max(found.get(entry) ?? 0, strength * weight));
  }
  const words = ONEWORDS.filter(({ categoryId }) => categories.includes(categoryId)).length;
  const rarity = Math.log(words / Math.max(1, found.size));
  for (const [entry, strength] of found) found.set(entry, strength * rarity);
  return found;
}

/**
 * What an AI guesser makes of the clues on the table, or null when it would rather pass. Like
 * everybody at the table it knows which categories the words come from.
 */
export function guessFrom(
  clues: string[],
  lang: Language,
  alreadyPlayed: LocalizedText[],
  categories: readonly string[],
): string | null {
  const total = new Map<OnewordEntry, number>();
  const readable = clues.map(toSimplified);
  for (const clue of readable) {
    if (randomInt(MISSED_ONE_IN) === 0) continue;
    for (const [entry, points] of evidence(clue, categories)) total.set(entry, (total.get(entry) ?? 0) + points);
  }
  const best = [...total]
    .filter(([entry, points]) => points >= ENOUGH_EVIDENCE && !alreadyPlayed.some((a) => a.en === entry.en))
    .map(([entry, points]) => ({ entry, points: points * (1 - DOUBT / 2 + (DOUBT * randomInt(1_000)) / 1_000) }))
    .sort((a, b) => b.points - a.points)
    // Nobody may write a clue that is part of the answer.
    .find(({ entry }) => readable.every((clue) => clueProblem(clue, entry) === null));
  return best?.entry[lang] ?? null;
}

/** An AI writer lets a small slip pass: one letter too many, too few or wrong in a longer word. */
export function isSlipOf(guess: string, answer: OnewordAnswer): boolean {
  const said = toSimplified(guess).toLowerCase();
  return [answer.zh, answer.en, ...answer.also].some((name) => {
    const word = name.toLowerCase();
    return word.length >= 5 && oneEditApart(said, word);
  });
}

function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end += 1;
  return Math.max(a.length, b.length) - start - end <= 1;
}
