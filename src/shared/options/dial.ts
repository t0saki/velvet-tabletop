import { secondsChoices, type OptionSpec } from './spec.js';

export const DIAL_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'mode',
    label: { zh: '玩法', en: 'Mode' },
    choices: [
      { value: 'solo', label: { zh: '各猜各的', en: 'Everyone for themselves' } },
      { value: 'together', label: { zh: '全场一根针', en: 'One needle together' } },
    ],
  },
  {
    kind: 'choice',
    key: 'turnsEach',
    label: { zh: '每人出题', en: 'Hints each' },
    choices: [
      { value: 0, label: { zh: '按人数', en: 'By table size' } },
      ...[1, 2, 3].map((n) => ({ value: n, label: { zh: `${n} 次`, en: String(n) } })),
    ],
  },
  { kind: 'choice', key: 'guessSeconds', label: { zh: '转针时间', en: 'Time to guess' }, choices: secondsChoices(30, 45, 60, 90) },
];
