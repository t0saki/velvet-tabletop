import type { GameCatalogEntry } from './entry.js';

export const DREAMS_CATALOG: GameCatalogEntry = {
  id: 'dreams',
  kind: 'words',
  title: { zh: '梦境画廊', en: 'Gallery of Dreams' },
  subtitle: {
    zh: '给一张画编一句谜面，别太直白，也别太玄',
    en: 'Give a picture a riddle: not too plain, not too strange',
  },
  classicTag: { zh: '看图说谜', en: 'Picture riddles' },
  minPlayers: 3,
  maxPlayers: 8,
  bestPlayers: [4, 6],
  durationMins: [15, 30],
  coverImage: '/images/cover-dreams.webp',
  stageImage: '/images/stage-dreams.webp',
  bgmTrack: '/audio/bgm/lobby.mp3',
  accentColor: '#2FA7A0',
  quickRules: {
    zh: [
      '每人手里 6 张画，轮流出题。出题的人偷偷挑一张，给它一句谜面：打字最多 20 个字，也可以当面说、唱、演。',
      '其他人从自己手里出一张也像这句谜面的画，只有 3 个人玩时每人出两张。所有画打乱了挂上墙。',
      '除了出题的人，每人投一票：哪张是出题人的画？不能投自己的。',
      '投了票的人里，有人猜中、又不是全都猜中：出题的人和猜中的人各得 3 分。全都猜中，或者没人猜中：出题的人 0 分，投了票的人各得 2 分。',
      '另外，出题的人以外，自己的画每骗到一票得 1 分。没有人投票的那一轮不算分。',
      '每人出题的次数一样多，最后分数最高的人赢。时间到了：没挑画，这一轮跳过；挑了没写，替你写一句；没出画，随机抽一张；没投票，算弃权。',
    ],
    en: [
      'Everybody holds 6 pictures and takes turns as the storyteller. The storyteller secretly chooses one and gives it a clue: up to 60 letters, or said, sung or acted out loud.',
      'Everybody else plays a picture of their own that fits the clue too, or two pictures each when only 3 play. All pictures are shuffled and hung on the wall.',
      'Everybody but the storyteller votes: which picture is the storyteller’s? You cannot vote for your own.',
      'If some of those who vote find it, but not all: 3 points for the storyteller and for each who found it. If all or none of them find it: 0 for the storyteller, 2 for everybody who voted.',
      'On top of that, everybody but the storyteller gets 1 point for every vote their own picture attracts. A round without any votes scores nothing.',
      'Everybody is the storyteller equally often, and the highest score wins. If time runs out: without a picture the round is skipped, without a clue one is written for you, a missing picture is drawn at random, and whoever does not vote sits the vote out.',
    ],
  },
};
