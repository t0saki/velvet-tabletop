import type { GameCatalogEntry } from './entry.js';

export const DERBY_CATALOG: GameCatalogEntry = {
  id: 'derby',
  kind: 'dice',
  title: { zh: '龟速大赛', en: 'The Slow Derby' },
  subtitle: {
    zh: '五只乌龟叠着跑，看准了再下注',
    en: 'Five tortoises, one wobbly stack, and your money on it',
  },
  classicTag: { zh: '赛跑下注', en: 'Race betting' },
  minPlayers: 3,
  maxPlayers: 8,
  bestPlayers: [4, 7],
  durationMins: [15, 25],
  coverImage: '/images/cover-derby.webp',
  stageImage: '/images/stage-derby.webp',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#E0A030',
  quickRules: {
    zh: [
      '五只乌龟跑 16 格，不归任何人。每轮五颗骰子，一只乌龟一颗，随机开出，走 1 到 3 步。五颗开完就结算，再开下一轮。',
      '走到有乌龟的格子，就爬到它们背上；下面的一走，背上的都跟着走。叠在一起时，越高越靠前。',
      '轮到你，四件事选一件。开骰：稳拿 1 币。押本轮：拿走一只乌龟最上面的票（依次 5、3、2、2）。轮末它领先，票面多少得多少；第二得 1 币；否则扣 1 币。',
      '放机关：放在空格上，不能是第 1 格，也不能挨着别人的机关。助跑垫让乌龟再进 1 格，烂泥让它退 1 格、垫到最下面。每踩一次你拿 1 币，轮末收回。',
      '押终局：暗押谁夺冠或谁垫底，每只乌龟只能押一次。最后揭晓，押对的按下注先后拿 8、5、3、2、1、1…币，押错扣 1 币。',
      '有乌龟过终点就马上结束：先结算这一轮，再揭晓终局，币最多的赢。最先行动的两人开局 3 币，其他人 4 币，最少 0 币。超时自动开骰，之后每次只等 6 秒，点“我回来了”就恢复。',
    ],
    en: [
      'Five tortoises race over 16 spaces, and nobody owns one. A leg has five dice, one per tortoise, drawn at random; each moves 1 to 3. When all five are out, slips are paid and a new leg begins.',
      'A tortoise that arrives where others stand climbs on their backs. When one below moves, everybody on top rides along. In a stack, the higher one is ahead.',
      'On your turn do one of four things. Roll: 1 coin for sure. This leg: take a tortoise’s top slip (5, 3, 2, 2). It pays its value if that tortoise leads when the leg ends, 1 if it is second, and costs 1 otherwise.',
      'Board: put yours on an empty space, not space 1 and not next to another board. A springboard sends a tortoise one space on; mud sends it one back, under those already there. Each visit pays you 1 coin. Boards come back after the leg.',
      'The race: bet in secret on who wins or who comes last, once per tortoise. At the end the right bets get 8, 5, 3, 2, 1, 1… coins in the order they were placed; wrong ones cost 1.',
      'The first tortoise over the line ends the race: the leg is paid, then the secret bets, and the most coins win. The first two to move start with 3 coins, everybody else with 4, and nobody drops below 0. If your time runs out a die is drawn, and your next turns are 6 seconds until you tap “I am back”.',
    ],
  },
};
