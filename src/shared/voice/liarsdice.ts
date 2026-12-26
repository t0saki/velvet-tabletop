import type { VoiceClipDefinition } from './clip.js';

export const LIARSDICE_VOICE: VoiceClipDefinition[] = [
  {
    key: 'dice_start',
    zhText: '骰盅就位。各位摇好骰子，只看自己的，别让旁边的人瞧见。',
    enText: 'Cups on the table. Shake your dice, look at your own, and keep them hidden from your neighbours.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'dice_call',
    zhText: '开！掀起骰盅，一起来数。',
    enText: 'That is a call! Lift the cups, and let us count.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'dice_winner',
    zhText: '尘埃落定！桌上只剩一位还有骰子，恭喜骰王诞生！',
    enText: 'The dust settles! Only one player still has dice. Hail the king of dice!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
];
