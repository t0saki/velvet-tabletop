import { secondsChoices, type OptionSpec } from './spec.js';

export const ISLES_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'opening',
    label: { zh: '开局', en: 'Start' },
    choices: [
      { value: 'pick', label: { zh: '自己选位置', en: 'Choose your spots' } },
      { value: 'quick', label: { zh: '快速开局', en: 'Quick start' } },
    ],
  },
  {
    kind: 'choice',
    key: 'target',
    label: { zh: '几分赢', en: 'Points to win' },
    choices: [
      { value: 0, label: { zh: '按人数', en: 'By table size' } },
      { value: 8, label: { zh: '8 分', en: '8' } },
      { value: 10, label: { zh: '10 分', en: '10' } },
    ],
  },
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每回合', en: 'Turn time' }, choices: secondsChoices(60, 90, 120) },
];
