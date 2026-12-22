import { secondsChoices, type OptionSpec } from './spec.js';

export const CODEWORDS_OPTIONS: OptionSpec[] = [
  { kind: 'choice', key: 'clueSeconds', label: { zh: '队长思考', en: 'Clue time' }, choices: secondsChoices(60, 90, 150) },
  { kind: 'choice', key: 'guessSeconds', label: { zh: '队员翻卡', en: 'Guess time' }, choices: secondsChoices(60, 90, 150) },
];
