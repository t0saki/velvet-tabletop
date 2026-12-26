import { LIFTS_LIMIT, LIFTS_MAX_DEALS } from '../types/lifts.js';
import { secondsChoices, type OptionSpec } from './spec.js';

export const LIFTS_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'deals',
    label: { zh: '玩几轮', en: 'Match length' },
    choices: [
      { value: 1, label: { zh: '1 轮', en: '1 deal' } },
      { value: 2, label: { zh: '2 轮', en: '2 deals' } },
      { value: 3, label: { zh: '3 轮', en: '3 deals' } },
      { value: 0, label: { zh: `满 ${LIFTS_LIMIT} 张罚单或 ${LIFTS_MAX_DEALS} 轮`, en: `${LIFTS_LIMIT} fines or ${LIFTS_MAX_DEALS} deals` } },
    ],
  },
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每次选牌', en: 'Turn time' }, choices: secondsChoices(15, 25, 40) },
  { kind: 'toggle', key: 'smallDeck', label: { zh: '只用小号牌', en: 'Low numbers only' } },
];
