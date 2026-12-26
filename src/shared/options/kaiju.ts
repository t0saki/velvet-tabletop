import { secondsChoices, type OptionSpec } from './spec.js';

export const KAIJU_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'afterKnockout',
    label: { zh: '倒下之后', en: 'After a knockout' },
    choices: [
      { value: 'comeback', label: { zh: '下回合回场', en: 'Back next turn' } },
      { value: 'out', label: { zh: '直接出局', en: 'Out for good' } },
    ],
  },
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每次考虑', en: 'Time to think' }, choices: secondsChoices(15, 25, 40) },
];
