import type { GameCatalogEntry } from './entry.js';

export const UNDERCOVER_CATALOG: GameCatalogEntry = {
  id: 'undercover',
  kind: 'hidden',
  title: { zh: '假面卧底：谍影晚宴', en: 'Masquerade Undercover' },
  subtitle: {
    zh: '大家的词都一样，只有卧底的差一点点',
    en: 'Everyone has the same word, except someone',
  },
  classicTag: { zh: '谁是卧底', en: 'Undercover' },
  minPlayers: 3,
  maxPlayers: 10,
  bestPlayers: [5, 9],
  durationMins: [8, 25],
  coverImage: '/images/cover-undercover.webp',
  stageImage: '/images/stage-undercover.webp',
  backdropVideo: '/videos/stage-undercover.mp4',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#A855F7',
  quickRules: {
    zh: [
      '平民拿到同一个词，卧底的词很接近，但不一样。没人知道自己是不是卧底，白板则没有词。',
      '轮流说一句描述自己的词，不能说出这个词。可以打字，也可以直接说。',
      '讨论后投票，得票最多的人出局并公开身份。不投算弃票。',
      '平票时，平票的人各补一句，由其他人重投；再平就没人出局。',
      '卧底全部出局，平民赢。卧底人数追平平民，或撑过最后一轮，卧底赢。',
      '白板出局，或卧底全部出局时，白板可以猜一次平民的词，猜中就独自获胜。',
    ],
    en: [
      'Civilians share one word. An Undercover has a similar one. Nobody is told if they are Undercover. A Blank has no word.',
      'Take turns saying one thing about your word, without saying the word. Type it or say it out loud.',
      'Talk it over, then vote. Whoever gets the most votes is out and shows their role. No vote counts as abstaining.',
      'After a tie, the tied players add one more clue and the others vote again. Another tie, and nobody leaves.',
      'Civilians win when every Undercover is out. Undercovers win when as many of them as civilians are left, or when one survives the last round.',
      'When voted out, or when every Undercover is out, the Blank gets one guess at the civilians’ word. Right, and the Blank wins alone.',
    ],
  },
};
