import type { VoiceClipDefinition } from './clip.js';

export const CODEWORDS_VOICE: VoiceClipDefinition[] = [
  {
    key: 'codewords_teams',
    zhText: '双城对峙，绯红对湛蓝！先看看自己为哪一队效力，准备好了就点一下。',
    enText: 'Two rival courts, Ruby against Sapphire! See which side you serve, and tap when you are ready.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'codewords_assassin',
    zhText: '糟糕，碰上了刺客！',
    enText: 'Oh no. You have found the Assassin!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'codewords_ruby_wins',
    zhText: '密令之战落幕，绯红队夺得胜利！',
    enText: 'The battle of ciphers is over. Ruby claims victory!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'codewords_sapphire_wins',
    zhText: '密令之战落幕，湛蓝队夺得胜利！',
    enText: 'The battle of ciphers is over. Sapphire claims victory!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
