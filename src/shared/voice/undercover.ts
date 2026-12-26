import type { VoiceClipDefinition } from './clip.js';

export const UNDERCOVER_VOICE: VoiceClipDefinition[] = [
  {
    key: 'undercover_vote',
    zhText: '描述完毕！谁在浑水摸鱼？请投票指认你心中的卧底或白板！',
    enText: 'Clues are in! Who is faking it? Vote to unmask the Undercover!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_discuss',
    zhText: '都说完了。谁的话最可疑？大家聊一聊。',
    enText: 'Everyone has spoken. Whose clue sounded wrong? Talk it over.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_pk',
    zhText: '平票！请平票的几位各补一句，其他人重新投票。',
    enText: 'It is a tie! The tied players each add one clue, then the others vote again.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_guess',
    zhText: '白板还有一次机会：猜中平民的词，就独自获胜。',
    enText: 'The Blank gets one chance: name the civilians’ word and win alone.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'blank_wins',
    zhText: '猜对了！白板独自赢下这一局！',
    enText: 'That is the word! The Blank wins alone!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'civilians_win',
    zhText: '火眼金睛！所有潜伏卧底已被识破，平民阵营大获全胜！',
    enText: 'Sharp eyes! Every infiltrator has been unmasked—Civilians win!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'undercover_wins',
    zhText: '完美伪装！卧底成功潜伏至终局，夺得假面晚宴的胜利！',
    enText: 'Masterful deception! The Undercover team outlasted the salon and claims victory!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
