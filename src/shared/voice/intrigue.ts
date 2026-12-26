import type { VoiceClipDefinition } from './clip.js';

export const INTRIGUE_VOICE: VoiceClipDefinition[] = [
  {
    key: 'intrigue_start',
    zhText: '宫门已闭。看清你手里的两张牌，然后，说什么都行。',
    enText: 'The palace gates are shut. Look at your two cards. After that, say whatever you like.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'intrigue_challenge',
    zhText: '有人不信！请亮牌。',
    enText: 'Somebody does not believe it! Show the card.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'intrigue_out',
    zhText: '又一位离开了宫廷。',
    enText: 'Another one leaves the court.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'intrigue_final_two',
    zhText: '宫里只剩两个人了。',
    enText: 'Only two are left at court.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'intrigue_winner',
    zhText: '尘埃落定。从今天起，宫里只听一个人的。',
    enText: 'It is settled. From today on, the court obeys one voice.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
];
