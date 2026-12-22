import type { OptionSpec } from './spec.js';

const minutes = (sec: number, zh: string, en: string) => ({ value: sec, label: { zh, en } });

export const AVALON_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'discussionSec',
    label: { zh: '每次组队的讨论时间', en: 'Time to discuss each team' },
    choices: [
      minutes(90, '1 分半', '1½ min'),
      minutes(120, '2 分钟', '2 min'),
      minutes(180, '3 分钟', '3 min'),
      minutes(300, '5 分钟', '5 min'),
      minutes(600, '10 分钟', '10 min'),
    ],
  },
  {
    kind: 'toggle',
    key: 'includePercivalMorgana',
    label: { zh: '派西维尔和莫甘娜', en: 'Percival and Morgana' },
  },
  {
    kind: 'toggle',
    key: 'includeMordred',
    label: {
      zh: '莫德雷德：梅林看不见他（和莫甘娜一起要 7 人）',
      en: 'Mordred, hidden from Merlin (with Morgana: 7+ players)',
    },
  },
  {
    kind: 'toggle',
    key: 'includeOberon',
    label: {
      zh: '奥伯伦：和同伴互不认识（和莫甘娜一起要 7 人，再加莫德雷德要 10 人）',
      en: 'Oberon, unknown to his allies (with Morgana: 7+ players, plus Mordred: 10)',
    },
  },
  {
    kind: 'toggle',
    key: 'includeLadyOfTheLake',
    label: { zh: '湖中仙女：查一个人的阵营（7 人起）', en: 'Lady of the Lake: check one player’s side (7+)' },
  },
];
