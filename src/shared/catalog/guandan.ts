import type { GameCatalogEntry } from './entry.js';

export const GUANDAN_CATALOG: GameCatalogEntry = {
  id: 'guandan',
  kind: 'cards',
  title: { zh: '掼蛋：四方牌局', en: 'Guandan' },
  subtitle: {
    zh: '正好四人，两两搭档，两副牌打到 A',
    en: 'Exactly four players, two partnerships, two decks',
  },
  classicTag: { zh: '掼蛋', en: 'Guandan' },
  minPlayers: 4,
  maxPlayers: 4,
  bestPlayers: [4, 4],
  durationMins: [15, 90],
  coverImage: '/images/cover-guandan.webp',
  stageImage: '/images/stage-guandan.webp',
  bgmTrack: '/audio/bgm/lobby.mp3',
  accentColor: '#22C55E',
  quickRules: {
    zh: [
      '对家是搭档，每人 27 张，先出完的赢。轮流用同样的牌型压过桌上最大的牌，或者不出。没人再压，最大的那位重新出；他要是已经出完，就由他的对家出。',
      '牌型：单张、对子、三张、三带二、五张顺子、三连对、钢板（两个相连的三张）。四张以上同点数是炸弹，压一切：张数多的大，同花顺大过五张、小过六张，四王最大。',
      '每副打上一副赢家的级：这个点数的牌大过 A、小过王。其中的红桃是万能牌，能当王以外的任何牌。',
      '头游的一方升级：对家二游升 3 级，三游升 2 级，末游升 1 级。',
      '下一副，末游把最大的牌（万能牌除外）进贡给头游，头游还一张 10 或更小的。一方两人都没出完，就都要进贡。两张大王在进贡的人手里，就不用进贡。',
      '要赢下整场，得在自己打 A 的那一副拿头游，而且对家不是末游；三次没成就退回起点。只打一副时，头游的一方直接赢。',
    ],
    en: [
      'You partner with the player opposite. Everyone holds 27 cards; the first to play them all wins. Beat the highest play with the same kind of combination, or pass. When nobody beats it, that player leads again, or the partner if that player is out.',
      'Single, pair, triple, full house, straight of five, tube (three pairs in a row), plate (two triples in a row). Four or more of a rank are a bomb and beat everything: more cards win, a straight flush sits between five and six cards, and the four jokers are highest.',
      'Each deal is played at the level of the last winners: cards of that rank beat an ace but not a joker. The heart of that rank is wild and stands for anything but a joker.',
      'The side that finishes first climbs: three levels if the partner is second, two if third, one if last.',
      'Next deal, the last player gives the highest card (never the wild one) to the first and gets back a 10 or lower. If neither partner finished, both give. If those who should give hold both red jokers, nobody does.',
      'To win the match, come first in a deal at your own ace, with your partner not last; after three failures you go back to the start. In a one-deal match the side that finishes first simply wins.',
    ],
  },
};
