import { numberChoices, secondsChoices, type OptionSpec } from './spec.js';

export const ONEWORD_OPTIONS: OptionSpec[] = [
  { kind: 'choice', key: 'rounds', label: { zh: '几轮', en: 'Rounds' }, choices: numberChoices(7, 10, 13) },
  { kind: 'choice', key: 'clueSeconds', label: { zh: '写提示', en: 'Clue time' }, choices: secondsChoices(30, 45, 60) },
  { kind: 'choice', key: 'guessSeconds', label: { zh: '猜词', en: 'Guess time' }, choices: secondsChoices(45, 60, 90) },
];
