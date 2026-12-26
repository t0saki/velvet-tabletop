import type { OptionSpec } from './spec.js';

const deals = (value: number) => ({ value, label: { zh: `${value} 副`, en: value === 1 ? '1 deal' : `${value} deals` } });

export const LASTCARD_OPTIONS: OptionSpec[] = [
  { kind: 'choice', key: 'deals', label: { zh: '打几副', en: 'Deals' }, choices: [deals(1), deals(3), deals(5)] },
  { kind: 'toggle', key: 'stacking', label: { zh: '叠加：+2 接 +2，+4 接 +4', en: 'Stacking: +2 on +2, +4 on +4' } },
  { kind: 'toggle', key: 'jumpIn', label: { zh: '抢牌：一模一样的牌随时能出', en: 'Jump in with the very same card' } },
  { kind: 'toggle', key: 'swaps', label: { zh: '7 换牌，0 传牌', en: '7 swaps hands, 0 passes them on' } },
];
