import { secondsChoices, type OptionSpec } from './spec.js';

export const INTRIGUE_OPTIONS: OptionSpec[] = [
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每个回合', en: 'Turn time' }, choices: secondsChoices(20, 30, 45) },
  { kind: 'choice', key: 'objectionSeconds', label: { zh: '质疑时间', en: 'Time to object' }, choices: secondsChoices(8, 12, 20) },
  { kind: 'toggle', key: 'outSeesAll', label: { zh: '出局后可看所有底牌', en: 'See all cards once out' } },
];
