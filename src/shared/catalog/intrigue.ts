import type { GameCatalogEntry } from './entry.js';

export const INTRIGUE_CATALOG: GameCatalogEntry = {
  id: 'intrigue',
  kind: 'hidden',
  title: { zh: '宫墙密谋', en: 'Palace Intrigue' },
  subtitle: {
    zh: '两张暗牌，随便吹牛，被抓就丢一张',
    en: 'Two hidden cards, any claim you like, until somebody calls it',
  },
  classicTag: { zh: '吹牛夺权', en: 'Court bluffing' },
  minPlayers: 3,
  maxPlayers: 6,
  bestPlayers: [4, 6],
  durationMins: [5, 15],
  coverImage: '/images/cover-intrigue.webp',
  stageImage: '/images/stage-intrigue.webp',
  bgmTrack: '/audio/bgm/suspense.mp3',
  accentColor: '#9F5FC0',
  quickRules: {
    zh: [
      '每人 2 张暗牌、2 枚金币。5 种身份各 3 张。牌丢光就出局，最后还有牌的人赢。',
      '轮到你做一件事：领俸，拿 1 枚；求援，拿 2 枚；放逐，付 7 枚让一人丢 1 张牌。满 10 枚必须放逐。',
      '或者自称一种身份，手里没有也行：司库拿 3 枚；刺客付 3 枚，让一人丢 1 张牌；窃贼拿走一人 2 枚；信使抽 2 张牌，再放回 2 张。',
      '阻拦也靠自称：谁都能用司库拦求援；被盯上的人能用护卫拦刺客，用窃贼或信使拦窃贼。刺客被拦下，3 枚不退。',
      '自称的身份谁都能质疑。是假的：吹牛的人丢 1 张牌，自称不算，钱退回。是真的：质疑的人丢 1 张牌，亮出的牌换新，被盯上的人还能拦。',
      '超时算放过；轮到你超时就领俸，满 10 枚则放逐最有钱的人。出局时没有名次分的人，一圈之内可以押谁会赢，押中得 1 分。',
    ],
    en: [
      'Everyone gets 2 hidden cards and 2 coins. There are 5 roles, 3 cards each. Lose both cards and you are out. The last one with a card wins.',
      'On your turn do one thing. Wages: take 1 coin. Aid: take 2. Banish: pay 7, somebody loses a card. With 10 coins you have to banish.',
      'Or claim a role, true or not. Treasurer: take 3. Assassin: pay 3, somebody loses a card. Thief: take 2 from somebody. Envoy: draw 2 cards, put 2 back.',
      'Blocks are claims too. Anybody: Treasurer against aid. The target: Bodyguard against an assassin, Thief or Envoy against a thief. A blocked assassin still costs 3.',
      'Anybody can challenge a claim. A lie: the liar loses a card, the claim is off, coins come back. The truth: the challenger loses a card, the shown one is swapped, and the target may still block.',
      'Too slow to object: you let it go. Too slow on your turn: wages, or with 10 coins the richest is banished. Out without a scoring place, you have one round to bet on the winner for 1 point.',
    ],
  },
};
