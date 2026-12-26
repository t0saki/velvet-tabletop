import type { LocalizedText } from './common.js';

export interface DreamsOptions {
  /** How often everybody tells. 0: by table size. */
  laps: number;
  clueSeconds: number;
}

/**
 * clue → pick → show → vote → reveal → result, once per round. A storyteller who never chose a
 * picture ends the round in `skipped`.
 */
export type DreamsPhase = 'clue' | 'pick' | 'show' | 'vote' | 'reveal' | 'result' | 'skipped' | 'game_over';

export const DREAMS_HAND_SIZE = 6;
export const DREAMS_POINTS = {
  /** For the storyteller and each finder, when some found the picture. */
  found: 3,
  /** For everybody who voted but the storyteller, when all or none did. */
  spoiled: 2,
  /** For the owner of another picture, per vote. */
  fooled: 1,
};
/** Each is a file, public/images/dreams/<id>.webp */
export const DREAMS_PICTURE_IDS = Array.from({ length: 96 }, (_, i) => String(i + 1).padStart(3, '0'));
/** Twenty Chinese characters or sixty letters. */
const CLUE_MAX_WIDTH = 60;
const HAN_WIDTH = 3;

export interface DreamsClue {
  /** Missing when the storyteller says, sings or acts it. */
  text?: string;
  /** Time ran out after the picture was chosen, so these are not the storyteller's words. */
  written?: 'for_them';
}

export interface DreamsPicture {
  id: string;
  ownerId: string;
  voterIds: string[];
  /** Time ran out, so this one was drawn from the owner's hand. */
  drawn?: boolean;
}

/** `some` found it; when `all` or `none` did, the storyteller gets nothing. */
export type DreamsOutcome = 'some' | 'all' | 'none' | 'skipped';

/** A round once its secret is out. */
export interface DreamsRound {
  tellerId: string;
  outcome: DreamsOutcome;
  /** Missing in a round that was skipped. */
  clue?: DreamsClue;
  /** In the order they hung on the wall. */
  pictures: DreamsPicture[];
  points: Record<string, number>;
}

export interface DreamsRanking {
  playerId: string;
  place: number;
  score: number;
  /** Party points for the evening. */
  points: number;
}

export interface DreamsPublicState {
  phase: DreamsPhase;
  round: number;
  rounds: number;
  playerIds: string[];
  tellerId: string;
  /** Who tells after this round; missing in the last one. */
  nextTellerId?: string;
  picksEach: number;
  clue: DreamsClue | null;
  /** The pictures on the wall, nobody knows whose; empty until all are in. */
  wall: string[];
  /** Who has chosen a picture (`pick`), voted (`vote`) or wants to go on (`result`). */
  doneIds: string[];
  scores: Record<string, number>;
  /** All rounds whose secret is out. From `reveal` on this includes the current one. */
  history: DreamsRound[];
  rankings: DreamsRanking[] | null;
  phaseDeadline?: number;
}

export interface DreamsPrivateState {
  playerId: string;
  hand: string[];
  /** The storyteller's choice while the clue is being written. */
  held?: string;
  /** Your own pictures of this round. */
  mine: string[];
  vote?: string;
}

/** The storyteller's own picture in a round that was not skipped. */
export const dreamsTellerPicture = (round: DreamsRound): DreamsPicture | undefined =>
  round.pictures.find((p) => p.ownerId === round.tellerId);

/**
 * The wrong pictures in the order their owners are named: first those nobody fell for. Never from
 * left to right, where the first gap would give the answer away. The wall is hung at random, so
 * ids say nothing about places.
 */
export const dreamsDecoyOrder = (round: DreamsRound): DreamsPicture[] =>
  round.pictures
    .filter((p) => p.ownerId !== round.tellerId)
    .sort((a, b) => a.voterIds.length - b.voterIds.length || a.id.localeCompare(b.id));

// ------------------------------------------------------------------- clues

/** Characters without a shape, and those that turn the direction of the text around. */
const UNSEEN = /[\u00ad\u115f\u1160\u200b\u202a-\u202e\u2060\u2066-\u2069\u3164\ufeff\uffa0]/g;

export const cleanDreamsClue = (text: string): string =>
  text
    .normalize('NFC')
    .replace(UNSEEN, '')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

const clueWidth = (text: string): number =>
  [...text].reduce((sum, char) => sum + (/[\u2e80-\uffef]|\p{Extended_Pictographic}/u.test(char) ? HAN_WIDTH : 1), 0);

/** What is wrong with a written clue, or null. */
export function dreamsClueProblem(text: string): LocalizedText | null {
  const clue = cleanDreamsClue(text);
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(clue)) return { zh: '先写一句谜面', en: 'Write a clue first' };
  if (clueWidth(clue) > CLUE_MAX_WIDTH) {
    return { zh: '太长了，最多 20 个字', en: 'Too long: 60 letters at most' };
  }
  return null;
}

// --------------------------------------------------------------- timelines

/** When the pictures go up one after the other. */
export function dreamsHangTimeline(pictures: number) {
  const leadMs = 1_400;
  const stepMs = pictures > 6 ? 550 : 700;
  return { leadMs, stepMs, totalMs: leadMs + pictures * stepMs + 900 };
}

/** The votes arrive, then the owners of the wrong pictures, then the storyteller's picture turns gold. */
export function dreamsRevealTimeline(votes: number, others: number) {
  const votesAt = 900;
  const voteMs = votes > 4 ? 380 : 520;
  const ownersAt = votesAt + votes * voteMs + 600;
  const ownerMs = others > 4 ? 380 : 480;
  const answerAt = ownersAt + others * ownerMs + 900;
  return { votesAt, voteMs, ownersAt, ownerMs, answerAt, totalMs: answerAt + 1_900 };
}
