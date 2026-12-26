import type { Language } from '../../shared/types.js';
import { toSimplified } from '../lib/hanzi.js';
import { pickOne, randomInt } from '../lib/random.js';
import { DREAMS_CARDS } from './dreamsCards.js';
import { DREAMS_KINDRED } from './dreamsKindred.js';

// ------------------------------------------------------------- what a text is made of

/** Words and characters that say nothing about a picture. */
const EMPTY_CHARS = new Set('的了我你他她它们这那是不在一有就都也还和与没很太再又什么怎吗呢吧啊呀个被把给让跟要会能去来到着过为以可只上下里外小大多少好人天点');
const EMPTY_WORDS = new Set(
  'a an the and or but of to in on at is are was were be been it its i me my you your he his she her they them we us our this that there here with for from not no do does did so too very just only one some any all will would can could have has had if as up out by about what who how when where why'.split(' '),
);

/** A single character is a weaker hint than a word. */
const CHAR_WEIGHT = 0.3;

/** 流星 and 星星 share a character, sailing and sail a stem: enough to think of one another. */
const stem = (word: string) => (word.length > 4 ? word.replace(/(?:ies|ing|ed|es|s|y|e)$/, '') : word.replace(/s$/, ''));

/** The pieces two texts can have in common, and how much each says. */
function piecesOf(text: string): Map<string, number> {
  const pieces = new Map<string, number>();
  const plain = toSimplified(text.normalize('NFKC')).toLowerCase();
  for (const [run] of plain.matchAll(/\p{Script=Han}+/gu)) {
    const chars = [...run];
    chars.forEach((char, i) => {
      if (!EMPTY_CHARS.has(char)) pieces.set(char, CHAR_WEIGHT);
      if (i > 0 && !(EMPTY_CHARS.has(chars[i - 1]) && EMPTY_CHARS.has(char))) pieces.set(chars[i - 1] + char, 1);
    });
  }
  for (const [word] of plain.matchAll(/[\p{Script=Latin}\p{N}]+/gu)) {
    if (!EMPTY_WORDS.has(word)) pieces.set(stem(word), 1);
  }
  return pieces;
}

// ---------------------------------------------------------- what the pictures bring to mind

const SEEN = 1;
const IDEA = 0.8;
const LINE = 0.5;

/** Every piece a picture brings to mind in either language, so a guest may write in both. */
const mindOf = new Map(
  DREAMS_CARDS.map(({ id, zh, en }) => {
    const mind = new Map<string, number>();
    const add = (text: string, strength: number) => {
      for (const [piece, weight] of piecesOf(text)) {
        mind.set(piece, Math.max(mind.get(piece) ?? 0, weight * strength));
      }
    };
    for (const words of [zh, en]) {
      for (const term of words.seen.split(',')) add(term, SEEN);
      for (const term of words.ideas.split(',')) add(term, IDEA);
      words.lines.forEach((line) => add(line, LINE));
    }
    return [id, mind];
  }),
);

const pictureCount = new Map<string, number>();
for (const mind of mindOf.values()) {
  for (const piece of mind.keys()) pictureCount.set(piece, (pictureCount.get(piece) ?? 0) + 1);
}

/** 1 for something only one picture has, towards 0 for what is in all of them. */
const rarity = (piece: string) =>
  1 - Math.log(pictureCount.get(piece) ?? 1) / Math.log(DREAMS_CARDS.length);

const cardsById = new Map(DREAMS_CARDS.map((card) => [card.id, card]));
const cardByLine = new Map(
  DREAMS_CARDS.flatMap((card) => [...card.zh.lines, ...card.en.lines].map((line) => [line, card] as const)),
);

/** What has to be there for a word to be meant. Only a word of one character is known by that character. */
const essenceOf = (word: string): string[] =>
  [...piecesOf(word).keys()].filter((piece) => piece.length > 1 || word.length === 1);

const kindred = DREAMS_KINDRED.map((words) => words.map(essenceOf));

/** A related word is a weaker hint than the word itself. */
const RELATED = 0.6;
/** How strongly a saying carries the mood of the picture it was made for. */
const MOOD = 0.45;

/** What a clue brings to mind: its own words, their relatives, and the mood of a saying the AI knows. */
function thoughtsOn(clue: string): Map<string, number> {
  const own = piecesOf(clue);
  const thoughts = new Map(own);
  const add = (piece: string, strength: number) => thoughts.set(piece, Math.max(thoughts.get(piece) ?? 0, strength));
  for (const words of kindred) {
    const isMeant = words.some((pieces) => pieces.length > 0 && pieces.every((piece) => own.has(piece)));
    if (isMeant) words.flat().forEach((piece) => add(piece, RELATED));
  }
  const familiar = cardByLine.get(clue);
  if (familiar) {
    for (const [piece, weight] of piecesOf(`${familiar.zh.ideas},${familiar.en.ideas}`)) add(piece, weight * MOOD);
  }
  return thoughts;
}

/** How much shared meaning it takes until a picture fits well. */
const FITS_WELL = 1.4;

/** For each picture how well it suits the clue. 0: nothing in common; towards 1: made for each other. */
export function fits(clue: string, pictureIds: readonly string[]): number[] {
  const thoughts = [...thoughtsOn(clue)];
  return pictureIds.map((id) => {
    const mind = mindOf.get(id)!;
    const shared = thoughts.reduce((sum, [piece, weight]) => sum + weight * (mind.get(piece) ?? 0) * rarity(piece), 0);
    return 1 - Math.exp(-shared / FITS_WELL);
  });
}

// ------------------------------------------------------------------------------ choices

function pickWeighted<T>(items: readonly T[], weights: number[]): T {
  const PRECISION = 1_000_000;
  let left = (randomInt(PRECISION) / PRECISION) * weights.reduce((a, b) => a + b, 0);
  return items[weights.findIndex((weight) => (left -= weight) < 0)] ?? items[items.length - 1];
}

/** How sure AI players are of their taste: 0 would be a blind guess. */
const CONVICTION = 4;
/** They share one stock of sayings and would see through each other every time. So half are lost on them. */
const LOST_SAYINGS_OUT_OF_10 = 5;

/** The picture that seems to fit, seen through one player's eyes. A spoken clue leaves only a guess. */
export const choosePicture = (clue: string | undefined, pictureIds: readonly string[]): string =>
  clue === undefined
    ? pickOne(pictureIds)
    : pickWeighted(pictureIds, fits(clue, pictureIds).map((f) => Math.exp(CONVICTION * f)));

/** Which picture on the wall the clue was for. */
export function guessPicture(clue: string | undefined, pictureIds: readonly string[]): string {
  const isLost = clue !== undefined && cardByLine.has(clue) && randomInt(10) < LOST_SAYINGS_OUT_OF_10;
  return choosePicture(isLost ? undefined : clue, pictureIds);
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Two clues in three are a whole line, the others a single idea. */
const LINES_OUT_OF_3 = 2;

/** A clue for this picture, if possible one that has not been said in this match. */
export function writeClue(pictureId: string, language: Language, said: readonly string[]): string {
  const { lines, ideas } = cardsById.get(pictureId)![language];
  const shortOnes = ideas.split(',').map(capitalized);
  const likesLines = randomInt(3) < LINES_OUT_OF_3;
  const fresh = (clues: string[]) => clues.filter((clue) => !said.includes(clue));
  const [first, second] = likesLines ? [lines, shortOnes] : [shortOnes, lines];
  return pickOne([fresh(first), fresh(second), lines].find((clues) => clues.length > 0)!);
}
