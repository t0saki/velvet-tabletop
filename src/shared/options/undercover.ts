import type { LocalizedText } from '../types/common.js';
import { secondsChoices, type OptionSpec } from './spec.js';

export const UNDERCOVER_CATEGORIES: Record<string, LocalizedText> = {
  food: { zh: '美食饮品', en: 'Food & drinks' },
  life: { zh: '生活用品', en: 'Everyday things' },
  pop: { zh: '影视娱乐', en: 'Entertainment' },
  tech: { zh: '数码出行', en: 'Tech & travel' },
  nature: { zh: '动物自然', en: 'Nature' },
  party: { zh: '人情世故', en: 'People & life' },
};

export const UNDERCOVER_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'category',
    label: { zh: '词库', en: 'Words' },
    choices: [
      { value: 'all', label: { zh: '全部混抽', en: 'All categories' } },
      ...Object.entries(UNDERCOVER_CATEGORIES).map(([value, label]) => ({ value, label })),
    ],
  },
  {
    kind: 'choice',
    key: 'undercovers',
    label: { zh: '卧底人数', en: 'Undercovers' },
    choices: [
      { value: 0, label: { zh: '按人数定', en: 'By table size' } },
      { value: 1, label: { zh: '1', en: '1' } },
      { value: 2, label: { zh: '2（5 人以上）', en: '2 (5+ players)' } },
      { value: 3, label: { zh: '3（7 人以上）', en: '3 (7+ players)' } },
    ],
  },
  {
    kind: 'choice',
    key: 'blank',
    label: { zh: '白板', en: 'Blank' },
    choices: [
      { value: 'auto', label: { zh: '按人数定', en: 'By table size' } },
      { value: 'on', label: { zh: '有（5 人以上）', en: 'Yes (5+ players)' } },
      { value: 'off', label: { zh: '没有', en: 'No' } },
    ],
  },
  {
    kind: 'choice',
    key: 'clueSeconds',
    label: { zh: '每人描述', en: 'Clue time' },
    choices: secondsChoices(20, 30, 45, 60),
  },
  {
    kind: 'choice',
    key: 'discussSeconds',
    label: { zh: '讨论时间', en: 'Discussion' },
    choices: secondsChoices(30, 60, 90, 120, 180),
  },
];
