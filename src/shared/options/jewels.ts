import { numberChoices, secondsChoices, type OptionSpec } from './spec.js';

export const JEWELS_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'target',
    label: { zh: '几分结束', en: 'Points to win' },
    choices: [{ value: 0, label: { zh: '按人数', en: 'By table size' } }, ...numberChoices(13, 15, 18)],
  },
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每回合', en: 'Turn time' }, choices: secondsChoices(30, 40, 60) },
];
