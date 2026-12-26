import type { VoiceClipDefinition } from './clip.js';

export const LIFTS_VOICE: VoiceClipDefinition[] = [
  {
    key: 'lifts_start',
    zhText: '各位住客，选好号码，准备进电梯。记住，满员了可别硬挤。',
    enText: 'Dear guests, pick your numbers and step up to the lifts. And please, do not squeeze into a full one.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'lifts_last',
    zhText: '最后一张牌，没得选了。一起翻开！',
    enText: 'The last card. No choice left. Turn them up!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'lifts_deal_over',
    zhText: '这一轮结束，数一数各自的罚单。',
    enText: 'That is the end of the deal. Let us count the fines.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'lifts_end',
    zhText: '电梯停运，罚单最少的人赢了，恭喜！',
    enText: 'The lifts are closed. The fewest fines win. Congratulations!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
];
