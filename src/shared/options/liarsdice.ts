import { numberChoices, secondsChoices, type OptionSpec } from './spec.js';

export const LIARSDICE_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'dicePerPlayer',
    label: { zh: '每人骰子', en: 'Dice each' },
    choices: [{ value: 0, label: { zh: '按人数', en: 'By table size' } }, ...numberChoices(3, 4, 5)],
  },
  { kind: 'choice', key: 'turnSeconds', label: { zh: '每次叫数', en: 'Turn time' }, choices: secondsChoices(20, 30, 45) },
  { kind: 'toggle', key: 'wildOnes', label: { zh: '1 点万能', en: 'Ones are wild' } },
];
