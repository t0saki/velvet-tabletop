import type { GameCatalogEntry } from './entry.js';

export const DIAL_CATALOG: GameCatalogEntry = {
  id: 'dial',
  kind: 'words',
  title: { zh: '心里有数', en: 'Somewhere Between' },
  subtitle: {
    zh: '一句提示，猜中他心里的刻度',
    en: 'One hint. Where on the scale is it?',
  },
  classicTag: { zh: '猜刻度', en: 'Find the spot on the scale' },
  minPlayers: 3,
  maxPlayers: 10,
  bestPlayers: [4, 8],
  durationMins: [10, 20],
  coverImage: '/images/cover-dial.webp',
  stageImage: '/images/stage-dial.webp',
  bgmTrack: '/audio/bgm/party.mp3',
  accentColor: '#F0805A',
  quickRules: {
    zh: [
      '轮流出题。出题的人从两个刻度里选一个，比如「冷 — 热」，只有 TA 看得到目标在哪儿，再给一句提示：写下来，或者当面说。不能有数字，也不能用刻度上的字。',
      '其他人在自己手机上转动指针，猜目标在哪儿，放好就锁定。大家可以随便讨论，但揭晓之前只有出题的人看得到你的指针。',
      '全部锁定或时间到就揭晓。离得越近分越高：4、3、2、1 分，太远没有分。有分的人里最接近的再加 1 分。',
      '出题的人拿其他人的平均分（不算加的那 1 分，小数进一位）。没转过的指针不得分，也不算进平均；有真人在猜时，AI 的指针也不算进平均。没来得及给提示，这题就跳过。',
      '每人出题次数一样：3 人各 3 次，4–6 人各 2 次，7 人以上各 1 次，也可以自己选。总分最高的人赢。',
      '「全场一根针」是合作玩法：所有指针大家都看得到，只算正中间那一根，得分归全场，最后看你们有多合拍。',
    ],
    en: [
      'Take turns giving the hint. The hinter picks one of two scales, say “Cold — Hot”, and is the only one to see the target. Then one hint, written or said aloud: no numbers, and no words from the scale.',
      'Everyone else turns a needle on their phone to where they think the target is, and locks it. Talk as much as you like, but until the reveal only the hinter sees your needle.',
      'When all are locked or time is up, the cover opens. The closer, the better: 4, 3, 2 or 1 points, nothing if you are far off. The closest needle that scored gets 1 extra.',
      'The hinter gets the average of the others’ points, without the extra, rounded up. A needle that was never turned scores nothing and does not count in the average; nor do AI needles, as long as a person guesses. No hint in time: the round is skipped.',
      'Everyone gives equally many hints: 3 each with 3 players, 2 with 4–6, 1 with 7 or more, or as many as you choose. The highest score wins.',
      '“One needle together” is co-op: everyone sees all needles, only the one in the middle counts, and the points go to the whole table.',
    ],
  },
};
