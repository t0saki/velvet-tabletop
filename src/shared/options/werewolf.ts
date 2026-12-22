import { secondsChoices, type OptionSpec } from './spec.js';

export const WEREWOLF_OPTIONS: OptionSpec[] = [
  { kind: 'choice', key: 'speechSeconds', label: { zh: '每人发言', en: 'Speech time' }, choices: secondsChoices(30, 45, 60, 90) },
  {
    kind: 'choice',
    key: 'fifthRole',
    label: { zh: '5 人局加入', en: 'Fifth role at 5 players' },
    choices: [
      { value: 'random', label: { zh: '随机', en: 'Random' } },
      { value: 'witch', label: { zh: '女巫', en: 'Witch' } },
      { value: 'guard', label: { zh: '守卫', en: 'Guard' } },
    ],
  },
  { kind: 'toggle', key: 'enableSheriff', label: { zh: '第一天选警长，1.5 票（6 人以上）', en: 'Elect a sheriff on day 1, 1.5 votes (6+ players)' } },
  { kind: 'toggle', key: 'sameGuardHealDies', label: { zh: '守卫和解药同时救一个人，他仍然出局', en: 'Guard and antidote on the same player: still out' } },
];
