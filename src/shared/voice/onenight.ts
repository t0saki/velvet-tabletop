import type { VoiceClipDefinition } from './clip.js';

export const ONENIGHT_VOICE: VoiceClipDefinition[] = [
  {
    key: 'onenight_night',
    zhText: '夜深了。各位，拿起手机，悄悄做出你的选择。今晚，只有这一次机会。',
    enText: 'The night is deep. Everyone, take your phone and quietly make your choice. There is only one night.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'onenight_dawn',
    zhText: '天亮了。看一看昨晚发生的事。你面前的牌，也许已经不是原来那张。',
    enText: 'Morning has come. See what the night has brought you. The card in front of you may no longer be your own.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'onenight_vote',
    zhText: '话已经说完了。所有人同时投票：谁是狼人？',
    enText: 'The talking is over. Everyone, vote at once: who is the werewolf?',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'onenight_village',
    zhText: '真相大白，这一夜，村民赢了！',
    enText: 'The truth is out. This night belongs to the village!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'onenight_wolves',
    zhText: '你们都被骗了。这一夜，狼人一边赢了！',
    enText: 'You have all been fooled. This night belongs to the werewolves!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
];
