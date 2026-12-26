import type { GameCatalogEntry } from './entry.js';

export const MONOPOLY_CATALOG: GameCatalogEntry = {
  id: 'monopoly',
  kind: 'strategy',
  title: { zh: '星耀大亨：财阀帝国', en: 'Metropolis Tycoon' },
  subtitle: {
    zh: '快节奏大富翁，没人买的地全员抢拍，盖楼收租争当首富',
    en: 'Party-paced property trading: roll, bid against everyone, build, and become the tycoon',
  },
  classicTag: { zh: '大富翁', en: 'Property trading' },
  minPlayers: 2,
  maxPlayers: 10,
  bestPlayers: [3, 8],
  durationMins: [20, 35],
  coverImage: '/images/cover-monopoly.webp',
  stageImage: '/images/stage-monopoly.webp',
  backdropVideo: '/videos/stage-monopoly.mp4',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#F59E0B',
  quickRules: {
    zh: [
      '轮到你就掷骰子往前走。经过起点领 ¥1,500，掷出双数再走一次，连续三次双数进拘留所。',
      '停在没人要的地上可以按原价买。不买或买不起就全桌拍卖，半价起拍。两轮之间再拍卖一块空地。',
      '停在别人的地上要付租金。同色两块都归一个人，租金翻倍；楼盖得越高租金越高，最多三层。',
      '轮到你、掷骰子之前，可以做一件事：在自己的一条街上盖一层，或者出价向别人买一处地产。',
      '钱不够付时，自己挑楼层或地产按半价卖给银行。全卖了还不够，就破产出局，这一局没有分。',
      '走完最后一轮，现金加地产和楼的原价最多的人赢。超时会替你走，之后每步只有 6 秒，点一下手机就恢复。',
    ],
    en: [
      'On your turn, roll and move. Passing Start pays ¥1,500. Doubles give you another go, but three in a row send you to jail.',
      'Land on a free property and you may buy it at its price. If you do not or cannot, everyone may bid, starting at half price. Between rounds one more free property is auctioned.',
      'Land on somebody’s property and you pay rent. Owning both streets of a colour doubles it, and every floor raises it, up to three.',
      'Before you roll you may do one thing: build one floor on a street of yours, or make an offer for someone else’s property.',
      'If you cannot pay, choose floors or properties to sell to the bank at half price. If even that is not enough, you are bankrupt, out, and score nothing.',
      'After the last round, the most cash plus property and floors at full price wins. If your time runs out the game moves for you, and your turns are 6 seconds until you tap your phone.',
    ],
  },
};
