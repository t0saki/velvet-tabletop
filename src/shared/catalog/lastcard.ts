import type { GameCatalogEntry } from './entry.js';

export const LASTCARD_CATALOG: GameCatalogEntry = {
  id: 'lastcard',
  kind: 'cards',
  title: { zh: '只剩一张', en: 'Last Card' },
  subtitle: {
    zh: '同色同数接着出，手里剩一张别忘了喊',
    en: 'Match colour or number, and call your last card',
  },
  classicTag: { zh: '变色接龙', en: 'Colour-matching cards' },
  minPlayers: 2,
  maxPlayers: 10,
  bestPlayers: [3, 7],
  durationMins: [8, 20],
  coverImage: '/images/cover-lastcard.webp',
  stageImage: '/images/stage-lastcard.webp',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#E25B4B',
  quickRules: {
    zh: [
      '轮到你，出一张和桌上那张颜色、数字或符号相同的牌；变色牌接什么都行，颜色由你定。出不了，或者不想出，就摸一张，摸到能出的可以马上出。先出完的赢下这一副。',
      '跳过：下家停一轮。反转：换个方向，两个人时等于跳过。+2、+4：下家摸牌，再停一轮。开着「叠加」时，+2 可以接 +2，+4 可以接 +4，张数一路加上去，这时不能出别的；不接的人全部摸走。',
      '出到只剩一张，要喊「只剩一张」：出牌前勾上，或者出完马上按。下家动手之前还没喊，谁都可以抓，抓到罚摸 2 张。',
      '有人出完，其他人数手里的牌：数字按点数，符号 20 分，变色和 +4 各 50 分。最后一张是 +2 或 +4，下家先摸再数。所有副加起来罚分最少的赢；这一副罚分最多的人，下一副先出。',
      '每人发 7 张，5–6 人时 6 张，7 人起 5 张。每手 20 秒，接 +2、+4 和摸完牌时 12 秒；超时替你摸，之后每手只等几秒，点「我回来了」就恢复。一副打满 5 分钟，牌堆就封：每手 12 秒，不再摸牌，出不了就过，+2、+4 只让下家停一轮；一整圈没人出，直接数牌。',
      '还有两样可以打开。抢牌：手里有和桌上一模一样的牌，不用等轮到就能出，变色牌不算。7 换牌，0 传牌：出 7 和一个人换手牌，出 0 大家把手牌传给下一位。',
    ],
    en: [
      'On your turn, play a card with the same colour, number or sign as the one on the table. A wild card fits on anything, and you choose the colour. If you cannot or would rather not, draw one; if it fits you may play it at once. The first to run out wins the deal.',
      'Skip: the next player misses a turn. Reverse: play goes the other way; with two players it is a skip. +2 and +4: the next player draws and misses a turn. With stacking on, a +2 can be answered with a +2 and a +4 with a +4, and nothing else. The cards add up, and whoever does not answer takes them all.',
      'When a play leaves you with one card, call “last card”: tick the box before you play, or press the button right after. If you have not called before the next player moves, anyone may catch you, and you draw 2.',
      'When somebody is out, the others count their cards: numbers at face value, signs 20, wild cards and +4 cards 50. If the last card was a +2 or +4, the next player draws first. The fewest points over all deals win. Whoever got the most in a deal starts the next one.',
      'Everyone gets 7 cards; 6 with 5–6 players, 5 with 7 or more. You have 20 seconds a turn, 12 to answer a +2 or +4 or after drawing. If time runs out you draw, and your turns are short until you tap “I am back”. After 5 minutes the pile is closed: 12 seconds a turn, no more drawing, you pass if you cannot play, and +2 and +4 only cost a turn. If nobody plays for a whole round, you count.',
      'Two extras. Jump in: with the very same card as on the table, except a wild one, you need not wait for your turn. 7 and 0: a 7 swaps hands with a player you choose, a 0 passes every hand to the next player.',
    ],
  },
};
