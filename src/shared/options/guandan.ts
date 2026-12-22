import { secondsChoices, type OptionSpec } from './spec.js';

export const GUANDAN_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'matchLength',
    label: { zh: '打多久', en: 'Match length' },
    choices: [
      { value: 'single', label: { zh: '只打一副', en: 'One deal' } },
      { value: 'short', label: { zh: '半小时 · 10 到 A', en: '30 min, 10 to A' } },
      { value: 'full', label: { zh: '1 小时多 · 2 到 A', en: '1 hour+, 2 to A' } },
    ],
  },
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每手出牌', en: 'Turn time' }, choices: secondsChoices(30, 45, 60) },
];
