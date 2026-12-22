import type { Language } from '../../shared/types.js';
import type {
  UndercoverClue,
  UndercoverPrivateState,
  UndercoverPublicState,
} from '../../shared/types/undercover.js';
import { pickOne, randomInt, shuffle } from '../lib/random.js';
import { SMALL_TALK, TRAITS } from './undercoverTraits.js';
import { UNDERCOVER_WORD_PAIRS, type UndercoverWord } from './undercoverWords.js';

/**
 * AI players. They get exactly what a phone gets, the public table and their own card, so they
 * cannot know more than a person in their seat. That also means an AI holding the odd word does
 * not know it.
 */

/** How far gut feeling outweighs the evidence when voting; tuned so that both sides win about half. */
const GUT_FEELING = 5;
/** A Blank that weighed every clue would guess the word almost every time. */
const REMEMBERED_CLUES = 2;
const SMALL_TALK_PERCENT = 20;

interface Vocabulary {
  words: UndercoverWord[];
  /** Trait ids by the exact line an AI says. */
  lines: Map<string, string[]>;
  hints: Array<{ id: string; latin: string[]; han: string[] }>;
}

function buildVocabulary(categoryId: string): Vocabulary {
  const lines = new Map<string, string[]>();
  const hints: Vocabulary['hints'] = [];
  for (const [id, [zh, en, hinted = '']] of Object.entries(TRAITS[categoryId])) {
    for (const line of [zh, en]) lines.set(line, [...(lines.get(line) ?? []), id]);
    const all = hinted.split(' ').filter(Boolean);
    const isLatin = (h: string) => /^[a-z]+$/.test(h);
    hints.push({ id, latin: all.filter(isLatin), han: all.filter((h) => !isLatin(h)) });
  }
  const pairs = UNDERCOVER_WORD_PAIRS.filter((p) => p.categoryId === categoryId);
  return { words: pairs.flatMap((p) => p.words), lines, hints };
}

const VOCABULARY = Object.fromEntries(Object.keys(TRAITS).map((id) => [id, buildVocabulary(id)]));

const wordsIn = (categoryId: string): UndercoverWord[] => VOCABULARY[categoryId].words;

/** The word behind a card, looked up by its text. */
const wordOnCard = (categoryId: string, priv: UndercoverPrivateState): UndercoverWord | null =>
  wordsIn(categoryId).find((w) => w.zh === priv.word?.zh) ?? null;

function weightedPick<T>(items: readonly T[], weight: (item: T) => number): T {
  const total = items.reduce((sum, item) => sum + weight(item), 0);
  let at = randomInt(total);
  return items.find((item) => (at -= weight(item)) < 0) ?? items[0];
}

interface Heard {
  traits: string[];
  /** One of our own lines, so there is no doubt what was meant. */
  certain: boolean;
}

/** What a clue says about the word behind it, as far as an AI can tell. */
function understand(categoryId: string, clue: UndercoverClue): Heard {
  const { lines, hints } = VOCABULARY[categoryId];
  const exact = lines.get(clue.text);
  if (exact) return { traits: exact, certain: true };
  const words: string[] = clue.text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hinted = hints.filter(
    ({ latin, han }) => latin.some((h) => words.includes(h)) || han.some((h) => clue.text.includes(h)),
  );
  return { traits: hinted.map((h) => h.id), certain: false };
}

/** 0 when a clue could be about this word, up to 1 when it clearly is not. */
function misfit(word: UndercoverWord, heard: Heard): number {
  if (heard.traits.length === 0 || heard.traits.some((t) => word.traits.includes(t))) return 0;
  return heard.certain ? 1 : 0.4;
}

/** The words of the category that fit best with these clues. */
function likelyWords(categoryId: string, clues: readonly UndercoverClue[]): UndercoverWord[] {
  const heard = clues.map((c) => understand(categoryId, c));
  const scored = wordsIn(categoryId).map((word) => ({
    word,
    score: heard.filter((h) => h.traits.some((t) => word.traits.includes(t))).length,
  }));
  const best = Math.max(...scored.map((s) => s.score));
  return scored.filter((s) => s.score === best).map((s) => s.word);
}

/**
 * The word the others seem to have, once most of what they say does not fit our own card. From
 * then on an AI does what a person would: play along with them.
 */
function wordOfTheOthers(
  pub: UndercoverPublicState,
  priv: UndercoverPrivateState,
  own: UndercoverWord,
): UndercoverWord | null {
  const theirs = pub.clues.filter((c) => c.playerId !== priv.playerId);
  const heard = theirs.map((c) => understand(pub.categoryId, c)).filter((h) => h.traits.length > 0);
  const odd = heard.filter((h) => misfit(own, h) > 0).length;
  if (odd < 2 || odd * 5 < heard.length * 2) return null;
  const likely = likelyWords(pub.categoryId, theirs).filter((w) => w !== own);
  return likely.length > 0 ? pickOne(likely) : null;
}

export function chooseClue(
  pub: UndercoverPublicState,
  priv: UndercoverPrivateState,
  language: Language,
): string {
  const traits = TRAITS[pub.categoryId];
  const say = ([zh, en]: readonly [string, string, string?]) => (language === 'zh' ? zh : en);
  const said = (text: string, by?: string) =>
    pub.clues.some((c) => c.text === text && (!by || c.playerId === by));

  // The Blank borrows a word that fits what it has heard and talks about that one.
  const word = wordOnCard(pub.categoryId, priv) ?? pickOne(likelyWords(pub.categoryId, pub.clues));
  const theirs = wordOfTheOthers(pub, priv, word);
  const unsaid = word.traits.filter((t) => !said(say(traits[t])));
  const safe = unsaid.filter((t) => theirs?.traits.includes(t));
  const fresh = safe.length > 0 ? safe : unsaid;
  const vague = SMALL_TALK.filter((line) => !said(say(line)));
  if (vague.length > 0 && (fresh.length === 0 || randomInt(100) < SMALL_TALK_PERCENT)) {
    return say(pickOne(vague));
  }
  if (fresh.length > 0) {
    // Start broad and get specific later, as people do.
    const all = wordsIn(pub.categoryId);
    const reach = (t: string) => all.filter((w) => w.traits.includes(t)).length;
    return say(traits[weightedPick(fresh, (t) => (pub.round === 1 ? reach(t) : 1))]);
  }
  const mine = [...word.traits.map((t) => traits[t]), ...SMALL_TALK].map(say);
  return mine.find((text) => !said(text, priv.playerId)) ?? pickOne(mine);
}

export function chooseVote(pub: UndercoverPublicState, priv: UndercoverPrivateState): string | null {
  const targets = pub.candidateIds.filter((id) => id !== priv.playerId);
  if (targets.length === 0) return null;
  const own = wordOnCard(pub.categoryId, priv);
  const word = own && (wordOfTheOthers(pub, priv, own) ?? own);
  const roleOf = new Map(pub.eliminated.map((e) => [e.playerId, e.role]));

  const suspicion = (id: string): number => {
    const clues = pub.clues.filter((c) => c.playerId === id);
    const words = clues.reduce(
      (sum, c) =>
        sum + (c.kind === 'timeout' ? 0.4 : word ? misfit(word, understand(pub.categoryId, c)) : 0),
      0,
    );
    // Whoever helped to throw out a civilian looks worse; whoever caught someone looks better.
    const record = pub.ballots.reduce((sum, b) => {
      const role = b.votes[id] === b.eliminatedId ? roleOf.get(b.votes[id]) : undefined;
      return role ? sum + (role === 'civilian' ? 0.3 : -0.3) : sum;
    }, 0);
    return words + record + (randomInt(1_000) / 1_000) * GUT_FEELING;
  };
  const scored = targets.map((id) => ({ id, score: suspicion(id) }));
  return scored.reduce((a, b) => (b.score > a.score ? b : a)).id;
}

export function chooseGuess(
  pub: UndercoverPublicState,
  priv: UndercoverPrivateState,
  language: Language,
): string {
  const theirs = pub.clues.filter((c) => c.playerId !== priv.playerId);
  const remembered = shuffle(theirs).slice(0, REMEMBERED_CLUES);
  return pickOne(likelyWords(pub.categoryId, remembered))[language];
}
