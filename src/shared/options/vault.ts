import { numberChoices, secondsChoices, type OptionSpec } from './spec.js';

export const VAULT_OPTIONS: OptionSpec[] = [
  { kind: 'choice', key: 'expeditions', label: { zh: '探险次数', en: 'Expeditions' }, choices: numberChoices(3, 5, 7) },
  { kind: 'choice', key: 'choiceSeconds', label: { zh: '每次考虑', en: 'Time to choose' }, choices: secondsChoices(10, 15, 25) },
  { kind: 'toggle', key: 'showRisk', label: { zh: '显示危险概率', en: 'Show the risk' } },
];
