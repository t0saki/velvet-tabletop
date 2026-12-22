import type { LocalizedText } from './common.js';

export type CodewordsTeam = 'ruby' | 'sapphire';
export type CodewordsOwner = CodewordsTeam | 'bystander' | 'assassin';
/** A card on the table by position, or "let's stop here". */
export type CodewordsTarget = number | 'stop';

export interface CodewordsCard {
  word: LocalizedText;
  turned: boolean;
  /** Only once the card is turned, or for every card when the match is over. */
  owner?: CodewordsOwner;
}

export interface CodewordsClue {
  team: CodewordsTeam;
  word: LocalizedText;
  count: number;
  /** Cards turned for this clue, in order. */
  cards: number[];
}

export interface CodewordsTurnedCard {
  card: number;
  team: CodewordsTeam;
  playerId: string;
}

export type CodewordsWinReason = 'all_found' | 'found_by_opponent' | 'assassin' | 'idle';

export interface CodewordsPublicState {
  /** `turning` holds its breath over a card; `reveal` shows what it was. */
  phase: 'setup' | 'clue' | 'guess' | 'turning' | 'reveal' | 'game_over';
  teams: Record<CodewordsTeam, { memberIds: string[]; captainId: string }>;
  /** Setup: who is happy with the teams, and who would like to change sides. */
  readyIds: string[];
  switchIds: string[];

  turn: CodewordsTeam;
  cards: CodewordsCard[];
  remaining: Record<CodewordsTeam, number>;
  /** Every clue so far; from `guess` to `reveal` the last one is being played. */
  clues: CodewordsClue[];
  guessesLeft: number;
  pointers: Array<{ playerId: string; target: CodewordsTarget }>;
  /** Teammates whose fingers count right now, and how many of them make a majority. */
  voterIds: string[];
  majority: number;
  /** When a target nobody disagrees with may be confirmed without a majority. */
  unopposedAt?: number;
  /** The card being turned in `turning` and `reveal`. */
  lastTurned?: CodewordsTurnedCard;
  /** Why the previous turn ended without a wrong card. */
  lastEnd?: { team: CodewordsTeam; reason: 'clue_timeout' | 'guess_timeout' | 'stopped' };

  winner?: CodewordsTeam;
  winReason?: CodewordsWinReason;
  /** What each player takes into the evening's score, once the match is over. */
  points?: Record<string, number>;
  phaseDeadline?: number;
}

export interface CodewordsPrivateState {
  playerId: string;
  /** Captains only: who owns each card. */
  key?: CodewordsOwner[];
}

export const MAX_CLUE_COUNT = 9;
const MAX_CHINESE_CLUE = 6;
const MAX_LATIN_CLUE = 20;
const HAN = /\p{Script=Han}/u;

export function cleanClue(text: string): string {
  return text.normalize('NFKC').trim();
}

/** Why this clue is not allowed next to the open words, or null when it is fine. */
export function codewordsClueProblem(text: string, openWords: readonly LocalizedText[]): LocalizedText | null {
  const clue = cleanClue(text);
  if (!clue) return { zh: '先写一个词', en: 'Write one word first' };
  if (!/^[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*$/u.test(clue) || !/\p{L}/u.test(clue)) {
    return { zh: '只能是一个词，不带空格和标点', en: 'One word only, no spaces or signs' };
  }
  const chinese = HAN.test(clue);
  if (chinese && [...clue].length > MAX_CHINESE_CLUE) {
    return { zh: `太长了，最多 ${MAX_CHINESE_CLUE} 个字`, en: `Too long: ${MAX_CHINESE_CLUE} characters at most` };
  }
  if (clue.length > MAX_LATIN_CLUE) {
    return { zh: `太长了，最多 ${MAX_LATIN_CLUE} 个字母`, en: `Too long: ${MAX_LATIN_CLUE} letters at most` };
  }
  const lower = clue.toLowerCase();
  for (const word of openWords) {
    const shared = [...clue].find((char) => HAN.test(char) && word.zh.includes(char));
    if (shared) {
      return {
        zh: `「${shared}」字在桌上的「${word.zh}」里，换一个词`,
        en: `“${shared}” is part of “${word.zh}” (${word.en}) on the table`,
      };
    }
    const en = word.en.toLowerCase();
    if (!chinese && (lower.includes(en) || en.includes(lower))) {
      return {
        zh: `和桌上的「${word.zh}」（${word.en}）重复了，换一个词`,
        en: `Too close to “${word.en}” on the table`,
      };
    }
  }
  return null;
}
