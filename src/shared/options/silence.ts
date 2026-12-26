import type { OptionSpec } from './spec.js';

export const SILENCE_OPTIONS: OptionSpec[] = [
  {
    kind: 'choice',
    key: 'difficulty',
    label: { zh: '难度', en: 'Difficulty' },
    choices: [
      { value: 'easy', label: { zh: '轻松', en: 'Relaxed' } },
      { value: 'normal', label: { zh: '标准', en: 'Standard' } },
      { value: 'hard', label: { zh: '硬核', en: 'Hardcore' } },
    ],
  },
];
