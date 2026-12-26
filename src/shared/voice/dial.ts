import type { VoiceClipDefinition } from './clip.js';

export const DIAL_VOICE: VoiceClipDefinition[] = [
  {
    key: 'dial_start',
    zhText: '一个人看得到目标，给一句提示。其他人转动指针，猜猜目标在刻度的哪儿。',
    enText: 'One of you sees the target on the scale and gives one hint. Everyone else, turn your needle to where you think it is.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'dial_reveal',
    zhText: '指针就位，揭晓！',
    enText: 'Needles in place. Let us see!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'dial_bullseye',
    zhText: '正中目标！',
    enText: 'Spot on!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'dial_nobody',
    zhText: '哎呀，全都跑偏了。',
    enText: 'Oh dear, not even close.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'dial_end',
    zhText: '题目都出完了。来看看，谁最懂谁。',
    enText: 'That was the last round. Let us see who understands whom.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
