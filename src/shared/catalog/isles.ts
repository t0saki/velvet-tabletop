import type { GameCatalogEntry } from './entry.js';

export const ISLES_CATALOG: GameCatalogEntry = {
  id: 'isles',
  kind: 'strategy',
  title: { zh: '远岸拓荒', en: 'Far Shores' },
  subtitle: {
    zh: '占地、收资源、谈买卖，把荒岛建成家',
    en: 'Settle, gather, haggle, and make an island your own',
  },
  classicTag: { zh: '拓荒交易', en: 'Settle and trade' },
  minPlayers: 3,
  maxPlayers: 6,
  bestPlayers: [3, 5],
  durationMins: [45, 75],
  coverImage: '/images/cover-isles.webp',
  stageImage: '/images/stage-isles.webp',
  bgmTrack: '/audio/bgm/lobby.mp3',
  accentColor: '#C98A3C',
  quickRules: {
    zh: [
      '开局轮流安家：每人两座村庄，各带一段路。第二座马上给你旁边每块地的一张资源。',
      '轮到你先掷骰子。哪块地上的数字被掷出，挨着它的村庄各得 1 张资源，城镇各得 2 张。',
      '然后随意交换和建造：跟大家谈，或者跟银行 4 换 1，有港口更便宜。村庄之间至少隔两段路。',
      '掷出 7，手里超过 7 张的人扔掉一半。你把海盗移到一块地上，那里停产，再偷旁边一个人一张牌。',
      '锦囊买来，下个回合起每回合能用一张：护卫也能移走海盗，别的各有好处，名胜藏着 1 分。',
      '村庄 1 分，城镇 2 分，最长的路（5 段起）和最多的护卫（3 名起）各 2 分。轮到自己时先满 10 分赢；5 人以上是 8 分，回合之间其他人也能建造。',
    ],
    en: [
      'Take turns to settle: two villages each, with a road beside each one. The second pays you one resource for every piece of land around it.',
      'On your turn, roll first. When the number on a piece of land comes up, every village beside it gets 1 resource and every town gets 2.',
      'Then trade and build as you like: haggle with everyone, or swap 4 for 1 with the bank, cheaper with a harbour. Villages must be at least two roads apart.',
      'Roll a 7 and everyone with more than 7 cards drops half. You move the pirate to a piece of land, which stops producing, and steal a card from someone beside it.',
      'Chance cards work from your next turn on, one per turn: a guard also moves the pirate, others help you along, and a landmark hides 1 point.',
      'A village is 1 point, a town 2, the longest road (5 or more) and the most guards (3 or more) 2 each. The first to have 10 on their own turn wins. With 5 or more players it is 8, and the others may build between turns.',
    ],
  },
};
