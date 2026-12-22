import type { LocalizedText } from '../../shared/types/common.js';
import { CODEWORDS, type CodewordEntry } from './codewords.js';
import { CODEWORD_CONCEPTS } from './codewordsConcepts.js';
import { CODEWORD_TAGS } from './codewordsTags.js';
import { toSimplified } from '../lib/hanzi.js';

/** What a clue is about: how strongly it calls up each idea, from 0 to 1. */
export type ClueSense = ReadonlyMap<string, number>;

const STRONG = 1;
const WEAK = 0.5;
/** Characters that appear in too many names to connect anything. */
const FILLER = new Set('子的大小头人机水上下一色');

const entryByZh = new Map(CODEWORDS.map((entry) => [entry.zh, entry]));

/** A famous name or a moment, such as "Titanic", calls up all of its ideas. */
const conceptSense = ({ strong, weak }: { strong: string[]; weak: string[] }): Array<[string, number]> => [
  ...strong.map((tag): [string, number] => [tag, 0.75]),
  ...weak.map((tag): [string, number] => [tag, 0.35]),
];

interface NamedSense {
  name: string;
  /** What people call an idea, rather than the name of a card. */
  isIdea: boolean;
  tags: Array<[string, number]>;
}

const tagSize = new Map<string, number>();
for (const { strong, weak } of CODEWORDS) {
  for (const tag of [...strong, ...weak]) tagSize.set(tag, (tagSize.get(tag) ?? 0) + 1);
}

/**
 * A word as a clue stands for its own ideas. Broad ones hardly count: nobody says "hospital" to
 * mean just any building.
 */
function entrySense({ strong, weak }: CodewordEntry): Array<[string, number]> {
  const focus = (tag: string) => (tagSize.get(tag)! > 24 ? 0.45 : 1);
  return [
    ...strong.map((tag): [string, number] => [tag, 0.8 * focus(tag)]),
    ...weak.map((tag): [string, number] => [tag, 0.35 * focus(tag)]),
  ];
}

const NAMES: NamedSense[] = [
  ...CODEWORD_TAGS.flatMap((tag) =>
    [tag.zh, tag.en].flatMap(({ spoken, understood }) =>
      understood.map((name) => ({
        name: name.toLowerCase(),
        isIdea: true,
        tags: [[tag.id, spoken.includes(name) ? 1 : 0.85] as [string, number]],
      })),
    ),
  ),
  ...CODEWORD_CONCEPTS.flatMap((concept) =>
    [...concept.zh, ...concept.en].map((name) => ({ name, isIdea: true, tags: conceptSense(concept) })),
  ),
  ...CODEWORDS.flatMap((entry) =>
    [entry.zh, entry.en].map((name) => ({ name: name.toLowerCase(), isIdea: false, tags: entrySense(entry) })),
  ),
];

const exactNames = new Map<string, NamedSense[]>();
for (const named of NAMES) exactNames.set(named.name, [...(exactNames.get(named.name) ?? []), named]);

/** "wolves" and "swimming" should find "wolf" and "swim". */
function wordForms(clue: string): string[] {
  const forms = [clue];
  const add = (ending: RegExp, ...replacements: string[]) => {
    if (ending.test(clue)) forms.push(...replacements.map((r) => clue.replace(ending, r)));
  };
  add(/ies$/, 'y');
  add(/ves$/, 'f', 'fe');
  add(/es$/, '', 'e');
  add(/s$/, '');
  add(/(.)\1ing$/, '$1');
  add(/ing$/, '', 'e');
  add(/(.)\1ers?$/, '$1');
  add(/ers?$/, '', 'e');
  add(/y$/, '');
  return forms;
}

function merge(found: Array<{ named: NamedSense; factor: number }>): ClueSense {
  const sense = new Map<string, number>();
  for (const { named, factor } of found) {
    for (const [tag, weight] of named.tags) {
      sense.set(tag, Math.max(sense.get(tag) ?? 0, weight * factor));
    }
  }
  return sense;
}

function sharedStart(a: string, b: string): number {
  let length = 0;
  while (length < a.length && a[length] === b[length]) length += 1;
  return length;
}

/** "Snowball" is about snow and "sunlight" about light, but "spring" has nothing to do with a ring. */
function latinResemblance(clue: string, name: string): number {
  const [short, long] = clue.length < name.length ? [clue, name] : [name, clue];
  if (short.length >= 4 && long.startsWith(short)) return 0.7;
  if (short.length >= 5 && long.endsWith(short)) return 0.7;
  const shared = sharedStart(short, long);
  return shared >= 5 && shared >= short.length * 0.75 ? 0.5 : 0;
}

function resemblance(clue: string, { name, isIdea }: NamedSense): number {
  if (!/\p{Script=Han}/u.test(clue)) return latinResemblance(clue, name);
  if ([...name].length >= 2 && clue.includes(name)) return 0.8;
  if ([...clue].length >= 2 && name.includes(clue)) return 0.7;
  const sharesCharacter = [...clue].some((char) => !FILLER.has(char) && name.includes(char));
  return sharesCharacter ? (isIdea ? 0.4 : 0.3) : 0;
}

/** Read a clue the way a person would: known names first, then anything that looks related. */
export function senseOf(clue: string): ClueSense {
  const text = toSimplified(clue).toLowerCase();
  for (const form of wordForms(text)) {
    const exact = exactNames.get(form);
    if (exact) return merge(exact.map((named) => ({ named, factor: 1 })));
  }
  const similar = NAMES.map((named) => ({ named, factor: resemblance(text, named) }));
  const best = Math.max(...similar.map(({ factor }) => factor));
  return best === 0 ? new Map() : merge(similar.filter(({ factor }) => factor === best));
}

export function senseOfClue(clue: LocalizedText): ClueSense {
  const zh = senseOf(clue.zh);
  if (clue.en === clue.zh) return zh;
  const both = new Map(zh);
  for (const [tag, weight] of senseOf(clue.en)) both.set(tag, Math.max(both.get(tag) ?? 0, weight));
  return both;
}

export interface ClueIdea {
  /** Ways to say it, most natural first. */
  zh: string[];
  en: string[];
  sense: ClueSense;
}

/** Everything an AI captain can think of: an idea by its name, a famous name, or a word that is not on the table. */
export const CLUE_IDEAS: readonly ClueIdea[] = [
  ...CODEWORD_TAGS.map((tag) => ({
    zh: tag.zh.spoken,
    en: tag.en.spoken,
    sense: new Map([[tag.id, 1]]),
  })),
  ...CODEWORD_CONCEPTS.map((concept) => ({ zh: concept.zh, en: concept.en, sense: new Map(conceptSense(concept)) })),
  ...CODEWORDS.map((entry) => ({ zh: [entry.zh], en: [entry.en], sense: new Map(entrySense(entry)) })),
];

/** How well a word on the table fits a clue, from 0 to 1. */
export function fit(word: LocalizedText, sense: ClueSense): number {
  const entry = entryByZh.get(word.zh);
  if (!entry) return 0;
  let miss = 1;
  for (const tag of entry.strong) miss *= 1 - STRONG * (sense.get(tag) ?? 0);
  for (const tag of entry.weak) miss *= 1 - WEAK * (sense.get(tag) ?? 0);
  return 1 - miss;
}
