import { secondsChoices, type OptionSpec } from './spec.js';

export const DERBY_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'turnSeconds',
    label: { zh: '每次行动', en: 'Turn time' },
    choices: [{ value: 0, label: { zh: '按人数', en: 'By table size' } }, ...secondsChoices(20, 30, 45)],
  },
  { kind: 'toggle', key: 'showOdds', label: { zh: '提示胜率', en: 'Show the odds' } },
];
