import type { VoiceClipDefinition } from './clip.js';

export const LASTCARD_VOICE: VoiceClipDefinition[] = [
  {
    key: 'lastcard_start',
    zhText: '发牌了。同色同数接着出，手里剩一张的时候，千万别忘了喊。',
    enText: 'Cards are out. Match the colour or the number, and when you are down to one, do not forget to say so.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'lastcard_call',
    zhText: '只剩一张！',
    enText: 'Last card!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'lastcard_caught',
    zhText: '抓到了！忘了喊，罚两张。',
    enText: 'Caught! No call, so take two.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'lastcard_closed',
    zhText: '打得够久了，牌堆封上。从现在起不再摸牌，出不了就过。',
    enText: 'Long enough. The draw pile is closed: from now on, play or pass.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'lastcard_winner',
    zhText: '牌都数完了，分最少的赢。恭喜！',
    enText: 'All cards are counted, and the fewest points win. Congratulations!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
];
