import type { GameCatalogEntry } from './entry.js';

export const CODEWORDS_CATALOG: GameCatalogEntry = {
  id: 'codewords',
  kind: 'words',
  title: { zh: '双城密令', en: 'Cipher Courts' },
  subtitle: {
    zh: '两队对抗，队长用一个词让队友找对暗号',
    en: 'Two teams, one-word clues, twenty-five secrets on the table',
  },
  classicTag: { zh: '队长给提示', en: 'Team word clues' },
  minPlayers: 4,
  maxPlayers: 10,
  bestPlayers: [4, 8],
  durationMins: [10, 20],
  coverImage: '/images/cover-codewords.webp',
  stageImage: '/images/stage-codewords.webp',
  bgmTrack: '/audio/bgm/suspense.mp3',
  accentColor: '#3B82F6',
  quickRules: {
    zh: [
      '分成绯红、湛蓝两队，各有一名队长。只有队长知道 25 张词卡各属于谁。',
      '轮到你们时，队长给一个词和一个数字，例如「海洋 3」：有 3 张卡跟海洋有关。桌上还没翻的词，里面的字都不能用。',
      '队友点卡片来商量，多数人指着同一张就能翻。不到多数的话，等 5 秒没人指别的，也能翻。',
      '翻到自己的卡可以继续，最多比数字多翻一张，也可以见好就收。翻到路人或对方的卡，或者时间到了，就换对方。',
      '先找齐自己所有卡的队获胜，对方帮你翻开的也算。翻到刺客，立刻输。赢的队每人加 2 分。',
    ],
    en: [
      'Ruby against Sapphire. Only the two captains know who owns each of the 25 words.',
      'On your turn, the captain gives one word and a number: “ocean, 3” means three cards relate to ocean. Words still open on the table are off limits, and so are parts of them.',
      'Teammates tap cards to discuss. Once most of you point at the same card, you can turn it. With fewer, wait 5 seconds: if nobody points elsewhere, you can turn it too.',
      'Your own card: keep going, up to one card more than the number, or stop while it is good. A bystander, a rival card or the clock ends your turn.',
      'The first team with all its cards found wins, even if the rivals turned the last one. Turn the assassin and you lose at once. Everyone on the winning team gets 2 points.',
    ],
  },
};
