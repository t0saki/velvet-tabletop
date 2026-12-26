import type { OptionSpec } from './spec.js';

const minutes = (n: number) => ({ value: n * 60, label: { zh: `${n} 分钟`, en: `${n} min` } });

export const ONENIGHT_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'roleSet',
    label: { zh: '角色', en: 'Roles' },
    choices: [
      { value: 'simple', label: { zh: '简单', en: 'Simple' } },
      { value: 'standard', label: { zh: '标准', en: 'Standard' } },
      { value: 'wild', label: { zh: '热闹', en: 'Wild' } },
    ],
  },
  {
    kind: 'choice',
    key: 'talkSeconds',
    label: { zh: '讨论时间', en: 'Discussion' },
    choices: [{ value: 0, label: { zh: '按人数', en: 'By table size' } }, minutes(2), minutes(4), minutes(6)],
  },
];
