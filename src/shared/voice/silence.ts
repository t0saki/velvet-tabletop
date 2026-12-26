import type { VoiceClipDefinition } from './clip.js';

export const SILENCE_VOICE: VoiceClipDefinition[] = [
  {
    key: 'silence_start',
    zhText: '从现在起，谁也别出声。看好自己的牌，按住手机，静下心来。',
    enText: 'From now on, not a word. Look at your cards, hold a finger on your phone, and become calm.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'silence_last_level',
    zhText: '最后一关。深呼吸，相信彼此。',
    enText: 'The last level. Breathe deeply, and trust each other.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'silence_won',
    zhText: '全部通关。一句话都没说，你们却什么都懂。',
    enText: 'Every level is done. Not a word was spoken, and yet you understood each other.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'silence_lost',
    zhText: '最后一支蜡烛熄灭了。现在，可以说话了。',
    enText: 'The last candle has gone out. Now you may speak.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
];
