import type { GameCatalogEntry } from './entry.js';

export const JEWELS_CATALOG: GameCatalogEntry = {
  id: 'jewels',
  kind: 'strategy',
  title: { zh: '琢玉坊', en: 'The Gem Cutters' },
  subtitle: {
    zh: '收宝石，开作坊，雪球越滚越大',
    en: 'Collect gems, open workshops, and let it snowball',
  },
  classicTag: { zh: '收宝石滚雪球', en: 'Engine building' },
  minPlayers: 2,
  maxPlayers: 6,
  bestPlayers: [3, 5],
  durationMins: [15, 45],
  coverImage: '/images/cover-jewels.webp',
  stageImage: '/images/stage-jewels.webp',
  bgmTrack: '/audio/bgm/lobby.mp3',
  accentColor: '#2F9E6E',
  quickRules: {
    zh: [
      '轮到你，四件事选一件：拿最多三颗不同颜色的宝石；拿两颗同色的（桌上至少有 4 颗）；买一张牌；预订一张牌。手里最多留 10 颗，多的自己选着还。',
      '牌的左下角是价钱，金子可以顶任何颜色；左上角是分数。买下的每张牌，以后都替你省一颗右上角那种宝石。',
      '预订：留下一张亮着的牌，或牌堆最上面那张（只有你看得到），以后再买，最多留 3 张。桌上有金子就送你一颗。',
      '回合结束时，你买下的牌凑齐了一位贵客想看的颜色，贵客就上门，带来 3 分。一回合只来一位，几位都想来就由你选。',
      '有人到 15 分（5–6 人时 13 分，也可以自己定），打完这一轮就结束，最晚第 40 轮。分多的赢，同分时牌少的赢。',
      '一堆牌发完了，空位用下一级的牌补上。超时会替你拿有用的宝石；连着超时就跳过，回合也变短，碰一下手机就恢复。',
    ],
    en: [
      'On your turn do one thing: take up to three gems of different colours, take two of one colour (if at least 4 are on the table), buy a card, or reserve a card. You may keep 10 gems and choose which extra ones go back.',
      'The price is at the bottom left of a card; gold stands in for any colour. The points are at the top left. Every card you buy saves you one gem on all later cards, in the colour at its top right.',
      'Reserve: put an open card, or the top card of a deck that only you see, aside to buy later. You can hold 3. You also get a gold if there is one on the table.',
      'If your cards show the colours a guest wants at the end of your turn, the guest visits you and brings 3 points. One guest per turn; if several want to come, you choose.',
      'Once someone reaches 15 points (13 with 5–6 players, or what you set), the round is finished and the match ends, after round 40 at the latest. Most points win; on a tie, fewer cards.',
      'When a deck runs out, cards of the next level fill its gaps. If your time runs out you are given useful gems. Miss again and you are skipped, with shorter turns until you touch your phone.',
    ],
  },
};
