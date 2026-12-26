import type { GameCatalogEntry } from './entry.js';

export const KAIJU_CATALOG: GameCatalogEntry = {
  id: 'kaiju',
  kind: 'dice',
  title: { zh: '怪兽夜袭', en: 'Kaiju Night' },
  subtitle: {
    zh: '掷骰子、抢城、互殴，名声最响的当老大',
    en: 'Roll dice, grab the city, and hit everyone else',
  },
  classicTag: { zh: '骰子乱斗', en: 'Dice brawl' },
  minPlayers: 3,
  maxPlayers: 6,
  bestPlayers: [4, 6],
  durationMins: [15, 35],
  coverImage: '/images/cover-kaiju.webp',
  stageImage: '/images/stage-kaiju.webp',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#6FAF3D',
  quickRules: {
    zh: [
      '每人一只怪兽，10 条命。先到 25 名声就赢；打满 12 轮天亮，名声最高的赢，一样高就比谁命多。',
      '轮到你就掷 6 颗骰子，最多掷 3 次，想要的留下。三颗一样，是几就得几名声，每多一颗再 +1；一颗心回 1 命，一颗闪电得 1 电。',
      '爪打对面：在城外打城里的，在城里打城外的每一只。一个爪，每只掉 1 命。',
      '骰子算完，城里有空位就得进去，+1 名声，守到自己下回合再 +3。城里用心回不了命；挨了爪可以逃走，把位子让给对方。有 5 只或更多时多一个港口，也算城里。',
      '命掉光就倒下：离开城里，丢 5 名声，牌留着，下回合带 6 命回来；打倒你的得 2 名声。也可以设成直接出局：不丢名声，最后剩下的赢。',
      '开局有几点电。回合最后可以花电买能力牌，或花 2 电换三张新的。超时就按桌上的骰子算；挨打没选就硬扛，剩 3 命或更少才逃。',
    ],
    en: [
      'Everyone is a monster with 10 life. The first to 25 fame wins. After round 12 the sun rises: the most fame wins, then the most life.',
      'Roll 6 dice, up to 3 times, keeping what you like. Three of a number give that much fame, each extra one 1 more. A heart heals 1 life, a bolt gives 1 energy.',
      'Claws hit the other side: from outside, everyone in the city; from the city, everyone outside. Each claw takes 1 life from each of them.',
      'After your dice you must move into the city if it has room: +1 fame, and +3 if you are still there on your next turn. Hearts do not heal there. When clawed, you may flee and leave your place to the attacker. With 5 or more monsters there is also a harbour, which counts as city.',
      'At 0 life you are down: you leave the city, lose 5 fame, keep your cards, and return next turn with 6 life. Whoever did it gains 2 fame. Or play “out for good”: no fame lost, no return, and the last one standing wins.',
      'You start with a little energy. End your turn by buying power cards, or pay 2 for three new ones. Out of time? The dice on the table count, and when clawed you stand firm, or flee with 3 life or less.',
    ],
  },
};
