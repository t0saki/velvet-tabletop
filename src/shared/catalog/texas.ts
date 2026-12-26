import type { GameCatalogEntry } from './entry.js';

export const TEXAS_CATALOG: GameCatalogEntry = {
  id: 'texas',
  kind: 'cards',
  title: { zh: '皇家德州：丝绒牌桌', en: "Royal Hold'em: Velvet Stakes" },
  subtitle: {
    zh: '无限注德州，多人全下边池自动算清，手机实时提示牌型',
    en: 'No-limit Hold’em with exact side pots and your best hand shown live on the phone',
  },
  classicTag: { zh: '德州扑克', en: "Texas Hold'em" },
  minPlayers: 2,
  maxPlayers: 10,
  bestPlayers: [4, 8],
  durationMins: [15, 45],
  coverImage: '/images/cover-texas.webp',
  stageImage: '/images/stage-texas.webp',
  backdropVideo: '/videos/stage-texas.mp4',
  bgmTrack: '/audio/bgm/lobby.mp3',
  accentColor: '#10B981',
  quickRules: {
    zh: [
      '每人两张底牌，只有自己能看。桌上翻开五张公共牌，从这七张里挑最好的五张比大小，手机会告诉你现在是什么牌。',
      '一手牌下注四轮：看完底牌、翻三张后、第四张后、第五张后。没人下注可以免费过牌，有人下注就跟注、加注或弃牌。',
      '全下以后不用再决定。所有人都没得选时，底牌翻开，公共牌慢慢发完。筹码少的人只能赢自己跟得起的那部分。',
      '每隔几手盲注就涨。打满选好的手数就结算，按输赢排名，输得一样多时撑得久的在前。也可以选打到只剩一人，按出局先后排名。',
      '筹码输光会问你要不要再买一份，买入的钱算进输赢。最后一手之前都可以买；打到只剩一人时，只有前 10 手可以。',
      '超时会替你过牌，要花钱就弃牌，之后每次只有 6 秒，点一下手机就恢复。',
    ],
    en: [
      'You get two cards only you can see. Five more are turned up on the table. The best five of those seven count, and your phone tells you what you have.',
      'There are four rounds of betting: on your two cards, after three on the table, after the fourth and after the fifth. With no bet you may check for free; facing a bet you call, raise or fold.',
      'After going all-in you have nothing more to decide. Once nobody can bet any more, all hands are turned up and the board is dealt slowly. A short stack can only win what it could match.',
      'The blinds go up every few hands. The session ends after the chosen number of hands, and places go by chips won or lost; if equal, whoever lasted longer is ahead. Or play until one player is left, and places go by who lasted longest.',
      'If you run out of chips you are asked whether to buy in again, and that counts against you. This is possible until the last hand, or only in the first 10 hands when playing until one is left.',
      'If your time runs out you check, or fold if it would cost chips. After that you get 6 seconds per turn until you tap your phone.',
    ],
  },
};
