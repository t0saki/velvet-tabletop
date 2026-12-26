import { numberChoices, secondsChoices, type OptionSpec } from './spec.js';

export const DREAMS_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'laps',
    label: { zh: '每人出题几次', en: 'Turns as storyteller' },
    choices: [{ value: 0, label: { zh: '按人数', en: 'By table size' } }, ...numberChoices(1, 2, 3)],
  },
  { kind: 'choice', key: 'clueSeconds', label: { zh: '想谜面', en: 'Clue time' }, choices: secondsChoices(60, 75, 120) },
];
