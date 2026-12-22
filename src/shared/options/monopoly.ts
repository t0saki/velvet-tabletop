import type { OptionSpec } from './spec.js';

export const MONOPOLY_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'length',
    label: { zh: '打多久', en: 'Match length' },
    choices: [
      { value: 'short', label: { zh: '短局', en: 'Short' } },
      { value: 'standard', label: { zh: '标准', en: 'Standard' } },
      { value: 'long', label: { zh: '长局', en: 'Long' } },
    ],
  },
  { kind: 'toggle', key: 'partyTurboRent', label: { zh: '所有租金加 25%', en: 'All rents +25%' } },
];
