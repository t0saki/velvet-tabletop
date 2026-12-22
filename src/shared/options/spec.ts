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

export type OptionSpec = ToggleOption | ChoiceOption;

const seconds = (value: number) => ({ value, label: { zh: `${value} 秒`, en: `${value}s` } });
const plain = (value: number) => ({ value, label: { zh: String(value), en: String(value) } });

export const secondsChoices = (...values: number[]) => values.map(seconds);
export const numberChoices = (...values: number[]) => values.map(plain);

function accepts(spec: OptionSpec, value: unknown): boolean {
  return spec.kind === 'toggle'
    ? typeof value === 'boolean'
    : spec.choices.some((c) => c.value === value);
}

/** Merge only known keys holding allowed values; anything else a client sends is dropped. */
export function applyOptionPatch(
  specs: readonly OptionSpec[],
  current: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...current };
  for (const spec of specs) {
    if (Object.hasOwn(patch, spec.key) && accepts(spec, patch[spec.key])) {
      next[spec.key] = patch[spec.key];
    }
  }
  return next;
}
