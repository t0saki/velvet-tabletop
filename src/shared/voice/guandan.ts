import type { VoiceClipDefinition } from './clip.js';

export const GUANDAN_VOICE: VoiceClipDefinition[] = [
  {
    key: 'guandan_start',
    zhText: '对面坐的就是你的搭档。理好手牌，先出完的赢。',
    enText: 'The player across the table is your partner. Sort your cards, and be the first to play them all.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_double',
    zhText: '头游二游都是自己人，双下！',
    enText: 'First and second for the same side. A double win!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_ace',
    zhText: '这一副打 A。拿下头游，搭档不垫底，就赢下整场。',
    enText: 'This deal is played at the ace. Come first, keep your partner off last place, and the match is yours.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_red_wins',
    zhText: '牌局落定，红方拿下整场，恭喜！',
    enText: 'The match is decided. Red takes it all. Congratulations!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'guandan_blue_wins',
    zhText: '牌局落定，蓝方拿下整场，恭喜！',
    enText: 'The match is decided. Blue takes it all. Congratulations!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
];
