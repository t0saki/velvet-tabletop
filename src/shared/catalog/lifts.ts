import type { GameCatalogEntry } from './entry.js';

export const LIFTS_CATALOG: GameCatalogEntry = {
  id: 'lifts',
  kind: 'cards',
  title: { zh: '满员电梯', en: 'One Too Many' },
  subtitle: {
    zh: '同时出牌，谁挤进满员的电梯谁买单',
    en: 'Everyone plays at once, and whoever boards a full lift pays',
  },
  classicTag: { zh: '抢排数字牌', en: 'Number-card chaos' },
  minPlayers: 2,
  maxPlayers: 10,
  bestPlayers: [4, 8],
  durationMins: [8, 15],
  coverImage: '/images/cover-lifts.webp',
  stageImage: '/images/stage-lifts.webp',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#D9573F',
  quickRules: {
    zh: [
      '每人 10 张号码牌，四部电梯里各站着一位客人。每次大家同时选一张牌，一起翻开，号码小的先进电梯。',
      '你的牌进哪部？看每部的最后一位，进号码比你小、又最接近你的那部。',
      '每部限载 5 人（4 人玩时 4 人，2–3 人玩时 3 人）。谁挤进满员的电梯，谁付里面所有人的罚单，然后里面只留下他的牌。',
      '比四部的最后一位都小，就自己选一部清空：付里面的罚单，你的牌进去。',
      '罚单写在牌上：55 有 7 张，其他 11 的倍数 5 张，10 的倍数 3 张，其他 5 的倍数 2 张，其余 1 张。',
      '出完 10 张算一轮，最后一张自动翻开。一般玩 2 轮，罚单最少的人赢。默认只用小号，每个号码都在场上。超时没选，就替你选眼下最省罚单的。',
    ],
    en: [
      'Everyone has 10 numbered cards, and one guest stands in each of the four lifts. All pick a card at the same time and turn it up together. The lowest number boards first.',
      'Which lift does your card take? The one whose last number is below yours and closest to it.',
      'A lift holds 5 (4 with four players, 3 with two or three). Board a full lift and you pay the fines of everyone inside. Then only your card stays in it.',
      'Lower than the last number of all four? Choose a lift to empty: you pay its fines and your card moves in.',
      'The fines are on the cards: 7 for the 55, 5 for other multiples of 11, 3 for multiples of 10, 2 for other multiples of 5, 1 for the rest.',
      'Ten cards make a deal, and the last one turns itself up. A match is normally 2 deals, and the fewest fines win. By default only low numbers are used, so every number is in play. Out of time? The cheapest-looking card or lift is picked for you.',
    ],
  },
};
