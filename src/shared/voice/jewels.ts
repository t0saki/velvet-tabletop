import type { VoiceClipDefinition } from './clip.js';

export const JEWELS_VOICE: VoiceClipDefinition[] = [
  {
    key: 'jewels_open',
    zhText: '琢玉坊开门了。收宝石，开作坊，慢慢把生意做大。',
    enText: 'The gem cutters are open. Collect gems, buy workshops, and let your business grow.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'jewels_guest',
    zhText: '贵客上门，里边请！',
    enText: 'A distinguished guest has arrived. Do come in!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'jewels_last_round',
    zhText: '有人已经够分了！打完这一轮就打烊，抓紧最后的机会。',
    enText: 'Someone has reached the target! We close after this round, so make your last move count.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'jewels_winner',
    zhText: '打烊算账，今晚的头号工匠出炉了，恭喜！',
    enText: 'The shop is closed and the books are done. Congratulations to tonight’s master cutter!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
