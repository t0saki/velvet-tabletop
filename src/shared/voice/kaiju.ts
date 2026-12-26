import type { VoiceClipDefinition } from './clip.js';

export const KAIJU_VOICE: VoiceClipDefinition[] = [
  {
    key: 'kaiju_start',
    zhText: '夜深了，海面上有东西站了起来。挑好你的怪兽，今晚这座城归谁，掷骰子说话！',
    enText: 'Night falls, and something rises from the sea. Pick your monster, and let the dice decide who rules this city!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'kaiju_knockout',
    zhText: '轰的一声，倒下一只！整条街都震了一下。',
    enText: 'Boom, one of them is down! The whole street felt that.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'kaiju_close',
    zhText: '小心，有一只快要称霸全城了！再不拦住它，就来不及了。',
    enText: 'Careful, one monster is about to rule the city! Stop it now, or it will be too late.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'kaiju_last_round',
    zhText: '天边发白了，这是最后一轮。天一亮，名声最高的赢！',
    enText: 'The sky is turning pale. This is the last round: at dawn, the most fame wins!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'kaiju_winner',
    zhText: '打完收工！城里的新老大站在楼顶，朝大家挥了挥爪子。',
    enText: 'The fight is over! The new boss of the city stands on the rooftops and waves a claw.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
];
