import type { GameCatalogEntry } from './entry.js';

export const SILENCE_CATALOG: GameCatalogEntry = {
  id: 'silence',
  kind: 'cards',
  title: { zh: '无声默契', en: 'In Silence' },
  subtitle: {
    zh: '不许说话，一起把数字从小到大出完',
    en: 'No talking. Play the numbers in order, together',
  },
  classicTag: { zh: '静默合作', en: 'Silent co-op' },
  minPlayers: 2,
  maxPlayers: 8,
  bestPlayers: [3, 6],
  durationMins: [6, 15],
  coverImage: '/images/cover-silence.webp',
  stageImage: '/images/stage-silence.webp',
  bgmTrack: '/audio/bgm/suspense.mp3',
  accentColor: '#7A83E0',
  quickRules: {
    zh: [
      '全队合作，不许说话，也不许比划。牌是 1 到 100，第几关每人就发几张。大家从小到大把牌出完，就过关。',
      '看好牌，一起按住手机就开始，最多等 30 秒。没有先后轮次：觉得轮到自己了，就点自己最小的一张。',
      '别人手里还有更小的牌，就是出早了：灭一支蜡烛，更小的牌都亮出来放到一边。几乎同时出的不算错。90 秒没人出牌，最小的一张自动落下，也灭一支。',
      '还有牌的人可以提议用流星。10 秒内有牌的人都同意，每人就亮出最小的一张放到一边；没通过，再出一张牌才能重提。',
      '开局一人一支蜡烛，最多 5 支，另有 1 颗流星。轻松多 2 支和 1 颗，硬核少 1 支、没有流星。过第 2、5、8、11 关奖流星，过第 3、6、9 关奖蜡烛。',
      '2 人打 12 关，3 人 10 关，4–5 人 8 关，6 人 7 关，7–8 人 6 关。蜡烛全灭就结束。全部通关每人 3 分，过了至少一半 2 分，不到一半 1 分。',
    ],
    en: [
      'One team, no talking, no signs. Cards run from 1 to 100, and in level 3 everybody gets 3, and so on. Play them all in rising order to finish the level.',
      'Look at your cards, then all hold your phones to start; 30 seconds at most. There are no turns: tap your lowest card when you feel it is next.',
      'If somebody else holds a lower card, yours was too early: a candle goes out, and all lower cards are shown and laid aside. Taps at almost the same moment are fine. After 90 silent seconds the lowest card falls by itself and a candle goes out too.',
      'Anybody with cards can propose the star. If all who hold cards agree within 10 seconds, each lays their lowest card aside for all to see. If not, another card has to be played before the next proposal.',
      'You start with a candle per player, 5 at most, and 1 star. Relaxed: 2 candles and 1 star more. Hardcore: 1 candle less, no star. Levels 2, 5, 8 and 11 bring a star, levels 3, 6 and 9 a candle.',
      '12 levels with 2 players, 10 with 3, 8 with 4–5, 7 with 6, 6 with 7–8. No candles left, and it is over. Everybody gets 3 points for all levels, 2 for at least half, otherwise 1.',
    ],
  },
};
