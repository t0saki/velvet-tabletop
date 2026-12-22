import { secondsChoices, type OptionSpec } from './spec.js';

export const SKETCH_OPTIONS: OptionSpec[] = [
  { kind: 'choice', key: 'drawSeconds', label: { zh: '作画时间', en: 'Time to draw' }, choices: secondsChoices(60, 80, 120, 180) },
  { kind: 'choice', key: 'guessSeconds', label: { zh: '猜画时间', en: 'Time to guess' }, choices: secondsChoices(30, 45, 70) },
];
