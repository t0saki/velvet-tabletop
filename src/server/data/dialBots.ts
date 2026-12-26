import type { Language } from '../../shared/types.js';
import { dialCleanHint, dialMedian } from '../../shared/types/dial.js';
import { toSimplified } from '../lib/hanzi.js';
import { randomInt } from '../lib/random.js';
import { DIAL_SCALES, type DialExample } from './dialScales.js';

const examplesById = new Map(DIAL_SCALES.map((scale) => [scale.id, scale.examples]));
const examplesOf = (scaleId: string): DialExample[] => examplesById.get(scaleId) ?? [];

const nearestFirst = (scaleId: string, mark: number) =>
  [...examplesOf(scaleId)].sort((a, b) => Math.abs(a[0] - mark) - Math.abs(b[0] - mark));

// ------------------------------------------------------------------ hinting

/** An AI player mostly takes the scale it has something fitting to say about. */
const TASTE = 7;

export function chooseScale(offeredIds: string[], mark: number): number {
  const effort = offeredIds.map((id) => {
    const [best] = nearestFirst(id, mark);
    return (best ? Math.abs(best[0] - mark) : 100) + randomInt(TASTE);
  });
  return effort.indexOf(Math.min(...effort));
}

/** The second best idea is said now and then, when it fits nearly as well. */
const NEARLY_AS_GOOD = 6;

export function thinkOfDialHint(scaleId: string, mark: number, language: Language): string | null {
  const [best, second] = nearestFirst(scaleId, mark);
  if (!best) return null;
  const offBy = (example: DialExample) => Math.abs(example[0] - mark);
  const chosen = second && offBy(second) <= offBy(best) + NEARLY_AS_GOOD && randomInt(3) === 0 ? second : best;
  return language === 'zh' ? chosen[1] : chosen[2];
}

// ----------------------------------------------------------------- guessing

/** From this likeness on, a hint is taken to mean the same as an example. */
const ALIKE = 0.45;
/** How far people who understand the same hint still disagree: at least, and up to. */
const SPREAD = [9, 17] as const;
const LOOSE_MATCH_SPREAD = 5;
/** The hint says nothing to an AI player: it stays around the middle. */
const CLUELESS_SPREAD = 22;

/** 小奶猫 -> 小奶, 奶猫; "a sleeping cat" -> sleeping, cat; "OK" stays as it is */
function piecesOf(text: string): Set<string> {
  const key = toSimplified(dialCleanHint(text)).toLowerCase();
  const han = [...key].filter((char) => /\p{Script=Han}/u.test(char));
  const pairs = han.length === 1 ? han : han.slice(1).map((char, i) => han[i] + char);
  const words = (key.match(/\p{Script=Latin}{3,}/gu) ?? []).filter((word) => word !== 'the').map((word) => word.replace(/s$/, ''));
  const pieces = [...pairs, ...words];
  return new Set(pieces.length > 0 ? pieces : [key]);
}

function likeness(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  const shared = [...a].filter((piece) => b.has(piece)).length;
  const contained = shared === Math.min(a.size, b.size) ? 0.6 : 0;
  return Math.max(contained, (2 * shared) / (a.size + b.size));
}

/** Where an AI player has seen something like this hint, or null when it means nothing to it. */
export function placeHint(scaleId: string, hint: string): { position: number; likeness: number } | null {
  const pieces = piecesOf(hint);
  const matches = examplesOf(scaleId)
    .map(([position, zh, en]) => ({
      position,
      likeness: Math.max(likeness(pieces, piecesOf(zh)), likeness(pieces, piecesOf(en))),
    }))
    .sort((a, b) => b.likeness - a.likeness);
  return matches[0] && matches[0].likeness >= ALIKE ? matches[0] : null;
}

/** Roughly normal around 0, two thirds of the time within `spread`. */
function wobble(spread: number): number {
  const STEPS = 1_000;
  const sum = [0, 0, 0].reduce((total) => total + randomInt(STEPS) / STEPS - 0.5, 0);
  return sum * 2 * spread;
}

const onDial = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

/** What an AI player makes of a hint. It knows the hint and the scale, never the mark. */
export function guessNeedle(scaleId: string, hint: string | undefined): number {
  const place = hint === undefined ? null : placeHint(scaleId, hint);
  if (!place) return onDial(50 + wobble(CLUELESS_SPREAD));
  const spread = SPREAD[0] + randomInt(SPREAD[1] - SPREAD[0] + 1) + (place.likeness < 1 ? LOOSE_MATCH_SPREAD : 0);
  return onDial(place.position + wobble(spread));
}

export const knowsHint = (scaleId: string, hint: string | undefined) => hint !== undefined && placeHint(scaleId, hint) !== null;

/** With one needle for the table, an AI player comes halfway towards the others, or all the way when it has no idea itself. */
export function comeCloser(own: number, others: number[], hasIdea: boolean): number {
  const middle = dialMedian(others) ?? own;
  return onDial(hasIdea ? (own + middle) / 2 : middle);
}
