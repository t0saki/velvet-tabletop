import type { LocalizedText } from './common.js';

export interface DialOptions {
  /** Every needle for itself, or one needle for the whole table: the one in the middle. */
  mode: DialMode;
  /** How often everybody gives a hint. 0 means: decided by the number of players. */
  turnsEach: number;
  guessSeconds: number;
}

export type DialMode = 'solo' | 'together';

/** The two opposites a scale runs between: 0 is the left end, 100 the right end. */
export interface DialEnds {
  left: LocalizedText;
  right: LocalizedText;
}

export type DialPhase =
  /** The hinter picks one of two scales and gives a hint for the mark. */
  | 'hint'
  /** Everybody else turns a needle. */
  | 'guess'
  /** The needles swing in, then the cover opens. */
  | 'reveal'
  /** What it was worth. */
  | 'result'
  | 'game_over';

export interface DialNeedle {
  playerId: string;
  value: number;
}

export interface DialScoredNeedle extends DialNeedle {
  /** From the distance alone. */
  points: number;
  /** Nobody was closer, and it scored: one point more. */
  closest: boolean;
}

export interface DialRound {
  hinterId: string;
  scale: DialEnds;
  mark: number;
  /** Missing when it was said aloud, or when there was none. */
  hint?: string;
  /** The hinter's time ran out: no hint, no needles, no points. */
  skipped?: boolean;
  /** In table order, starting next to the hinter. */
  needles: DialScoredNeedle[];
  /** `solo`: what the hinter gets. */
  hinterPoints: number;
  /** `together`: the needle in the middle and what it brings the table. */
  tableNeedle?: { value: number; points: number };
}

export interface DialRanking {
  playerId: string;
  place: number;
  score: number;
  /** Party points. */
  points: number;
}

export interface DialPublicState {
  phase: DialPhase;
  mode: DialMode;
  /** From 1. */
  round: number;
  rounds: number;
  seatOrder: string[];
  hinterId: string;
  /** `result`: who gives the next hint, unless this was the last round. */
  nextHinterId?: string;
  offered: DialEnds[];
  /** Which of the two is played. It can still change until the hint is out. */
  picked: number | null;
  /** From `guess` on; without a text it was said aloud. */
  hint?: { text?: string };
  lockedIds: string[];
  /** `together`, while guessing: all needles as they move. */
  liveNeedles: DialNeedle[];
  readyIds: string[];
  /** `solo`: points so far. They move when the result is shown. */
  scores: Record<string, number>;
  /** `together`: the same for the whole table. */
  teamScore: number;
  /** Finished rounds; from `reveal` on the last one is the round everybody is looking at. */
  history: DialRound[];
  rankings?: DialRanking[];
  /** `together`, at the end. */
  verdict?: DialVerdict;
  phaseDeadline?: number;
}

export interface DialPrivateState {
  playerId: string;
  /** The hinter only, until everybody sees it. */
  mark?: number;
  /** The hinter only: the others' needles as they move. */
  watched?: DialNeedle[];
  /** My own needle, once I have touched it. */
  needle?: number;
}

// ----------------------------------------------------------------- scoring

/** The mark keeps this distance from both ends. */
export const DIAL_EDGE = 4;

/** The bands around the mark, from the inside out: up to this distance, that many points. */
export const DIAL_BANDS = [
  { reach: 4, points: 4 },
  { reach: 9, points: 3 },
  { reach: 15, points: 2 },
  { reach: 22, points: 1 },
] as const;

export const DIAL_TOP_POINTS = DIAL_BANDS[0].points;

export function dialPoints(value: number, mark: number): number {
  const distance = Math.abs(value - mark);
  return DIAL_BANDS.find((band) => distance <= band.reach)?.points ?? 0;
}

/** The needle in the middle; between two of them, halfway. */
export function dialMedian(values: readonly number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return Number.isInteger(half) ? Math.round((sorted[half - 1] + sorted[half]) / 2) : sorted[Math.floor(half)];
}

export interface DialVerdict {
  level: 'in_tune' | 'close' | 'apart';
  /** Out of this many, not counting rounds that were skipped. */
  best: number;
  partyPoints: number;
}

export function dialVerdict(teamScore: number, playedRounds: number): DialVerdict {
  const best = playedRounds * DIAL_TOP_POINTS;
  if (teamScore > 0 && teamScore >= best * 0.7) return { level: 'in_tune', best, partyPoints: 3 };
  if (teamScore > 0 && teamScore >= best * 0.5) return { level: 'close', best, partyPoints: 2 };
  return { level: 'apart', best, partyPoints: 1 };
}

// ------------------------------------------------------------------ timing

/** The staging of a reveal, shared so that the clock and every screen agree on it. */
export interface DialRevealTimeline {
  leadMs: number;
  /** One needle after the other. */
  stepMs: number;
  /** All needles are in: hold the breath. */
  opensAtMs: number;
  /** The cover folds away. */
  openMs: number;
  totalMs: number;
}

export function dialRevealTimeline(needles: number): DialRevealTimeline {
  const leadMs = 700;
  const stepMs = Math.round(Math.min(650, 3_000 / Math.max(1, needles)));
  const opensAtMs = leadMs + stepMs * needles + 900;
  const openMs = 1_500;
  return { leadMs, stepMs, opensAtMs, openMs, totalMs: opensAtMs + openMs + 700 };
}

// ------------------------------------------------------------------- hints

export const DIAL_HINT_MAX_HAN = 16;
export const DIAL_HINT_MAX_LATIN = 40;

const HAN = /\p{Script=Han}/u;
/** 八十, 七成, 三分之二, 大概七十: a number however it is written. */
const HAN_NUMBER =
  /^(?:大概|大约|差不多|接近|超过|不到|约|快|百分之)*[零〇一二两三四五六七八九十百千半几]+(?:[成分点度]|分之[一二两三四五六七八九十]+)?(?:多|左右|上下|出头|吧|了)*$/u;
const NUMBER_WORDS = new Set(
  ('zero one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty sixty seventy ' +
    'eighty ninety hundred half quarter quarters percent').split(' '),
);
/** Little words that say nothing by themselves, so a hint may share them with the scale. */
const HAN_FILLERS = new Set('的了着一不很也都个最太更第才就在是');
const FILLERS = new Set(
  ('a an the to for of in on at is are it its be you your i my me we us not no nobody everyone very too would will ' +
    'can could do does with and or as by from about only just more less one than that this what have has when while s t').split(' '),
);

export function dialCleanHint(text: string): string {
  return text
    .normalize('NFKC')
    .trim()
    .replace(/\s+/gu, ' ')
    .replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu, '');
}

const latinWords = (text: string) => text.toLowerCase().split(/[^\p{Script=Latin}]+/u).filter(Boolean);

/** crowded, crowds -> crowd; noisy, noises, noise -> nois */
const stemOf = (word: string) => {
  const stem = word.replace(/s$/, '').replace(/(?:ing|ed|er|est|ly|e|y)$/, '');
  return stem.length < 3 ? word : stem.replace(/([^aeiou])\1$/, '$1');
};

/** The parts of an end that a hint may not use: a single character, or any two in a row. */
function hanParts(end: string): string[] {
  const runs = end.match(/\p{Script=Han}+/gu) ?? [];
  return runs.flatMap((run) => {
    const chars = [...run];
    if (chars.length === 1) return chars;
    return chars.slice(1).flatMap((char, i) =>
      HAN_FILLERS.has(char) || HAN_FILLERS.has(chars[i]) ? [] : [chars[i] + char],
    );
  });
}

function wordOfTheScale(hint: string, { left, right }: DialEnds): string | undefined {
  const said = new Set(latinWords(hint).map(stemOf));
  return [left, right].flatMap(({ zh, en }) => [
    ...hanParts(zh).filter((part) => hint.includes(part)),
    ...latinWords(`${zh} ${en}`).filter((word) => !FILLERS.has(word) && said.has(stemOf(word))),
  ])[0];
}

function isNumber(hint: string): boolean {
  if (/[\p{N}%]/u.test(hint) || HAN_NUMBER.test(hint)) return true;
  const words = latinWords(hint);
  if (HAN.test(hint) || !words.every((word) => NUMBER_WORDS.has(word) || FILLERS.has(word))) return false;
  return words.some((word) => NUMBER_WORDS.has(word) && !FILLERS.has(word));
}

/** Why this hint is not allowed, or null when it is fine. It is read on an open screen and says nothing about the mark. */
export function dialHintProblem(text: string, scale: DialEnds): LocalizedText | null {
  const hint = dialCleanHint(text);
  if (!/[\p{L}\p{N}]/u.test(hint)) return { zh: '先写一句提示', en: 'Write a hint first' };
  if (isNumber(hint)) return { zh: '提示里不能有数字', en: 'No numbers in the hint' };
  const length = [...hint].length;
  if (HAN.test(hint) && length > DIAL_HINT_MAX_HAN) {
    return { zh: `太长了，最多 ${DIAL_HINT_MAX_HAN} 个字`, en: `Too long: ${DIAL_HINT_MAX_HAN} characters at most` };
  }
  if (length > DIAL_HINT_MAX_LATIN) {
    return { zh: `太长了，最多 ${DIAL_HINT_MAX_LATIN} 个字母`, en: `Too long: ${DIAL_HINT_MAX_LATIN} letters at most` };
  }
  const word = wordOfTheScale(hint, scale);
  if (word) return { zh: `不能用刻度上的字：「${word}」`, en: `“${word}” is on the scale, say it another way` };
  return null;
}
