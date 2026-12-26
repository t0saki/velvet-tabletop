import type { VoiceClipDefinition } from './clip.js';

export const ONEWORD_VOICE: VoiceClipDefinition[] = [
  {
    key: 'oneword_start',
    zhText: '猜词的人别看大家的手机。其他人，写下你的提示。',
    enText: 'Guesser, keep your eyes off the other phones. Everyone else, write your clue.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'oneword_clues',
    zhText: '提示揭晓！',
    enText: 'The clues are revealed!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'oneword_correct',
    zhText: '心有灵犀，猜对了！',
    enText: 'Perfectly in tune. That is correct!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'oneword_wrong',
    zhText: '可惜，不对。',
    enText: 'Sorry, that is not it.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
