import type { GameCatalogEntry } from './entry.js';

export const ONEWORD_CATALOG: GameCatalogEntry = {
  id: 'oneword',
  kind: 'words',
  title: { zh: '一字灵犀', en: 'One Word Apart' },
  subtitle: {
    zh: '全员合作猜词，提示撞车就作废',
    en: 'Everyone on one team. Matching clues cancel out.',
  },
  classicTag: { zh: '合作猜词', en: 'Co-op word guessing' },
  minPlayers: 3,
  maxPlayers: 10,
  bestPlayers: [4, 8],
  durationMins: [15, 25],
  coverImage: '/images/cover-oneword.webp',
  stageImage: '/images/stage-oneword.webp',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#14B8A6',
  quickRules: {
    zh: [
      '每轮一个人猜，其他人的手机上都有谜底，别让猜的人看到。',
      '写的人各写一个词当提示，不能用谜底里的字。三个人玩时每人写两个。',
      '写得一样的提示全部作废。意思相同的，写的人过半数同意也作废。一条都不剩，这轮就跳过。',
      '猜的人看剩下的提示，只猜一次，也可以跳过。答案差一点点，写的人过半数同意就算对。',
      '猜对加 1 分，猜错扣 1 分（最低 0 分），跳过不加不扣。全队同一个分数。',
    ],
    en: [
      'One player guesses each round. Everyone else has the answer on their phone, so keep it hidden.',
      'Each writer gives one clue word that is no part of the answer. With three players, write two each.',
      'Identical clues are all cancelled. So are clues that mean the same, if most writers agree. No clue left: the round is skipped.',
      'The guesser sees what is left and gets one guess, or passes. A near miss counts if most writers agree.',
      'Right: plus 1. Wrong: minus 1, never below 0. Passing costs nothing. The whole table shares one score.',
    ],
  },
};
