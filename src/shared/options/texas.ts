import { numberChoices, secondsChoices, type OptionSpec } from './spec.js';

const hands = (value: number) => ({ value, label: { zh: `${value} 手`, en: `${value} hands` } });

export const TEXAS_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'sessionHands',
    label: { zh: '打多久', en: 'Session length' },
    choices: [
      hands(10),
      hands(20),
      hands(30),
      { value: 0, label: { zh: '打到只剩一人', en: 'Until one player is left' } },
    ],
  },
  { kind: 'choice', key: 'startingChips', label: { zh: '起始筹码', en: 'Starting chips' }, choices: numberChoices(1000, 2000, 5000) },
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每次行动', en: 'Turn time' }, choices: secondsChoices(15, 25, 40) },
  { kind: 'toggle', key: 'allowRebuy', label: { zh: '输光可以重新买入', en: 'Players who run out may buy in again' } },
];
