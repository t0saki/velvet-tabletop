import type { LocalizedText } from '../types/common.js';

interface OptionBase {
  key: string;
  label: LocalizedText;
}

export interface ToggleOption extends OptionBase {
  kind: 'toggle';
}

export interface ChoiceOption extends OptionBase {
  kind: 'choice';
  choices: ReadonlyArray<{ value: string | number; label: LocalizedText }>;
}

/** Any number of the choices, but never none. */
export interface MultiOption extends OptionBase {
  kind: 'multi';
  choices: ReadonlyArray<{ value: string; label: LocalizedText }>;
}

export type OptionSpec = ToggleOption | ChoiceOption | MultiOption;

const seconds = (value: number) => ({ value, label: { zh: `${value} 秒`, en: `${value}s` } });
const plain = (value: number) => ({ value, label: { zh: String(value), en: String(value) } });

export const secondsChoices = (...values: number[]) => values.map(seconds);
export const numberChoices = (...values: number[]) => values.map(plain);

function accepts(spec: OptionSpec, value: unknown): boolean {
  if (spec.kind === 'toggle') return typeof value === 'boolean';
  if (spec.kind === 'choice') return spec.choices.some((c) => c.value === value);
  return Array.isArray(value) && value.length > 0 && value.every((v) => spec.choices.some((c) => c.value === v));
}

/** The chosen values of a multi option in the order the lobby lists them, each once. */
const inListedOrder = (spec: MultiOption, chosen: unknown[]) =>
  spec.choices.map((c) => c.value).filter((value) => chosen.includes(value));

/** Merge only known keys holding allowed values; anything else a client sends is dropped. */
export function applyOptionPatch(
  specs: readonly OptionSpec[],
  current: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...current };
  for (const spec of specs) {
    const value = patch[spec.key];
    if (!Object.hasOwn(patch, spec.key) || !accepts(spec, value)) continue;
    next[spec.key] = spec.kind === 'multi' ? inListedOrder(spec, value as unknown[]) : value;
  }
  return next;
}
