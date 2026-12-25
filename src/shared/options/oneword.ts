import type { LocalizedText } from '../types/common.js';
import { numberChoices, secondsChoices, type OptionSpec } from './spec.js';

/** The first is what a new room plays: words that children and grandparents both know. */
export const ONEWORD_CATEGORIES: Record<string, LocalizedText> = {
  classic: { zh: '日常百科', en: 'Everyday' },
  acg: { zh: '二次元', en: 'Anime & manga' },
  games: { zh: '电子游戏', en: 'Video games' },
  film: { zh: '影视', en: 'Film & TV' },
  music: { zh: '流行音乐', en: 'Pop music' },
  internet: { zh: '网络文化', en: 'Internet culture' },
  campus: { zh: '校园职场', en: 'Campus & work' },
  cs: { zh: '计算机', en: 'Computing' },
  math: { zh: '数学', en: 'Maths' },
  physics: { zh: '物理', en: 'Physics' },
  chem: { zh: '化学', en: 'Chemistry' },
  bio: { zh: '生物医学', en: 'Biology & medicine' },
  astro: { zh: '天文航天', en: 'Space' },
  engineering: { zh: '电子工程', en: 'Electronics & engineering' },
  humanities: { zh: '历史地理', en: 'History & geography' },
};

export const ONEWORD_DEFAULT_CATEGORIES = ['classic'];

export const ONEWORD_OPTIONS: OptionSpec[] = [
  {
    kind: 'multi',
    key: 'categories',
    label: { zh: '词库（可多选）', en: 'Words (pick any)' },
    choices: Object.entries(ONEWORD_CATEGORIES).map(([value, label]) => ({ value, label })),
  },
  { kind: 'choice', key: 'rounds', label: { zh: '几轮', en: 'Rounds' }, choices: numberChoices(7, 10, 13) },
  { kind: 'choice', key: 'clueSeconds', label: { zh: '写提示', en: 'Clue time' }, choices: secondsChoices(30, 45, 60) },
  { kind: 'choice', key: 'guessSeconds', label: { zh: '猜词', en: 'Guess time' }, choices: secondsChoices(45, 60, 90) },
];
