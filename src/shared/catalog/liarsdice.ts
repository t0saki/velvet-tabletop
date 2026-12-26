import type { GameCatalogEntry } from './entry.js';

export const LIARSDICE_CATALOG: GameCatalogEntry = {
  id: 'liarsdice',
  kind: 'hidden',
  title: { zh: '红绒骰局：大话骰', en: 'Velvet Liar’s Dice' },
  subtitle: {
    zh: '摇骰、吹牛、开！输光骰子就出局',
    en: 'Shake, bluff, call. Lose your dice and you are out.',
  },
  classicTag: { zh: '大话骰', en: 'Liar’s Dice' },
  minPlayers: 2,
  maxPlayers: 10,
  bestPlayers: [3, 8],
  durationMins: [5, 15],
  coverImage: '/images/cover-liarsdice.webp',
  stageImage: '/images/stage-liarsdice.webp',
  bgmTrack: '/audio/bgm/lobby.mp3',
  accentColor: '#F43F5E',
  quickRules: {
    zh: [
      '每人一个骰盅，摇好只看自己的。2–4 人各 5 颗骰子，5–6 人各 4 颗，7–10 人各 3 颗，也可以自己选。',
      '轮流叫数，比如「6 个 4」：全场至少有 6 个 4。每次都要叫得更大：个数更多，或者个数一样、点数更大。第一次叫有最少个数，屏幕上会写。',
      '1 点万能，可以当任何点数；这一轮有人叫了 1，1 就不再万能。',
      '不信就「开」，掀盅一起数。叫多了，叫的人丢骰子；没叫多，开的人丢。输家先叫下一轮，出局了就由下一位先叫。',
      '每次丢 1 颗；满 5 人开局时，差 2 个或更多丢 2 颗。从第 10 轮起（满 8 人是第 5 轮），输一次就出局。',
      '骰子丢光就出局，最后剩下的人赢。超时会替你叫最小的数；如果那样太悬，就替你开。',
    ],
    en: [
      'Everyone shakes a cup and looks only at their own dice: 5 each for 2–4 players, 4 for 5–6, 3 for 7–10, or as many as you choose.',
      'Take turns bidding, for example “six fours”: at least 6 fours on the whole table. Every bid must be higher: more dice, or as many of a higher face. The screen shows the lowest first bid.',
      'Ones are wild and count as any face. Once somebody bids ones, they stop being wild for that round.',
      'Don’t believe it? Call, and all cups are lifted. Too high: the bidder loses dice. Otherwise the caller does. The loser starts the next round, or the next player if the loser is out.',
      'You lose 1 die each time, or 2 if the bid was off by 2 or more and 5 or more people started. From round 10 (round 5 if 8 or more started) losing once puts you out.',
      'No dice left and you are out. The last one with dice wins. If your time runs out, the lowest bid is made for you, or a call if that bid is too unlikely.',
    ],
  },
};
