import type { LocalizedText } from '../../../shared/types/common.js';
import type {
  SilenceCloseCall,
  SilenceHastiest,
  SilenceLongWait,
  SilencePair,
  SilencePublicState,
  SilenceResult,
  SilenceReward,
  SilenceSlip,
} from '../../../shared/types/silence.js';

const seconds = (ms: number) => (ms / 1_000).toFixed(1);

export const T = {
  level: (n: number, of: number) => ({ zh: `第 ${n} / ${of} 关`, en: `Level ${n} / ${of}` }),
  cardsEach: (n: number) => ({ zh: `每人 ${n} 张`, en: n === 1 ? '1 card each' : `${n} cards each` }),
  cardsLeft: (n: number) => ({ zh: n > 0 ? `剩 ${n} 张` : '没牌了', en: n > 0 ? `${n} left` : 'No cards' }),
  candles: (n: number) => ({ zh: `${n} 支蜡烛`, en: n === 1 ? '1 candle' : `${n} candles` }),
  stars: (n: number) => ({ zh: `${n} 颗流星`, en: n === 1 ? '1 shooting star' : `${n} shooting stars` }),
  star: { zh: '流星', en: 'Star' },
  you: { zh: '你', en: 'You' },
  range: { zh: '1 到 100', en: '1 to 100' },

  holdHere: { zh: '按住', en: 'Hold' },
  holding: { zh: '按住了', en: 'Holding' },
  holdingCount: (n: number, of: number) => ({ zh: `${n} / ${of} 人按住了`, en: `${n} of ${of} holding` }),
  lookThenHold: { zh: '先看好自己的牌，再按住上面的圆圈', en: 'Look at your cards, then hold the circle above' },
  keepHolding: { zh: '别松手，等大家都按住', en: 'Keep holding until everybody does' },
  tvFocus: { zh: '看好自己的牌，然后一起按住手机', en: 'Look at your cards, then all hold your phones' },

  playedForYou: { zh: 'AI 先替你打着，点一下就由你接手', en: 'AI is playing for you. Tap to take over' },
  playedByAi: { zh: 'AI 代打', en: 'AI plays' },

  breatheIn: { zh: '深呼吸', en: 'Breathe' },
  aboutToStart: { zh: '深呼吸，马上开始', en: 'Breathe. Here we go' },
  starRefused: (name: string) => ({ zh: `${name} 想再等等，流星留着`, en: `${name} would rather wait. The star stays` }),
  youRefused: { zh: '你想再等等，流星留着', en: 'You would rather wait. The star stays' },
  starIgnored: { zh: '有人没回应，流星留着', en: 'Not everybody answered. The star stays' },

  tapWhenNext: (card: number) => ({
    zh: `从小到大一起出牌。觉得轮到 ${card} 了，就点它`,
    en: `Lowest card first, all together. Tap ${card} when it feels like its turn`,
  }),
  onlyYou: { zh: '只剩你还有牌，放心出', en: 'Only you have cards left. Just play them' },
  noCards: { zh: '没牌了', en: 'No cards left' },
  yourCardsAreOut: { zh: '你的牌出完了，别出声', en: 'Your cards are all out. Not a word' },
  tvPlay: { zh: '谁也别出声。觉得轮到你了，就出最小的牌', en: 'Not a word. When it feels like your turn, play your lowest card' },
  onlyOne: (name: string) => ({ zh: `只剩 ${name} 还有牌，放心出`, en: `Only ${name} has cards left. Just play them` }),
  restless: {
    zh: '太安静了。再没人出牌，最小的一张会自动落下，灭一支蜡烛',
    en: 'So quiet. Soon the lowest card goes down by itself and a candle goes out',
  },

  tooEarly: (name: string, card: number) => ({ zh: `${name} 的 ${card} 出早了`, en: `${name}’s ${card} came too early` }),
  yoursTooEarly: (card: number) => ({ zh: `你的 ${card} 出早了`, en: `Your ${card} came too early` }),
  stalled: (card: number) => ({ zh: `太久没人出牌，${card} 自动落下`, en: `Nobody played, so ${card} went down by itself` }),
  lowerAside: { zh: '这些牌更小，放到一边', en: 'These were lower and are laid aside' },
  candleOut: { zh: '灭了一支蜡烛', en: 'A candle goes out' },
  lastCandleOut: { zh: '最后一支蜡烛灭了', en: 'The last candle goes out' },

  proposeStar: { zh: '提议用流星', en: 'Propose the shooting star' },
  wantsStar: (name: string) => ({
    zh: `${name} 想用流星：每人最小的一张亮出来，放到一边`,
    en: `${name} proposes the star: everybody lays their lowest card aside`,
  }),
  agree: { zh: '用流星', en: 'Use it' },
  starFor: (name: string) => ({ zh: `${name} 想用流星`, en: `${name} proposes the star` }),
  starTakes: (card: number) => ({
    zh: `全部同意，每人就放下最小的一张。你放下 ${card}`,
    en: `If all agree, everybody lays aside their lowest card. Yours is ${card}`,
  }),
  refuse: { zh: '再等等', en: 'Not yet' },
  hasAgreed: { zh: '已同意', en: 'Agreed' },
  takeBack: { zh: '还是算了', en: 'Take it back' },
  othersDecide: { zh: '等其他人决定', en: 'The others are deciding' },
  agreed: (n: number, of: number) => ({ zh: `${n} / ${of} 人同意`, en: `${n} of ${of} agree` }),
  starFalls: { zh: '流星划过，每人最小的一张放到一边', en: 'A shooting star: lowest cards laid aside' },


  levelsDone: { zh: '过关', en: 'Levels done' },
  bestMoment: { zh: '最默契的一刻', en: 'In perfect tune' },
  longestSilence: { zh: '最长的沉默', en: 'The longest silence' },
  secondsLong: (ms: number) => ({ zh: `${seconds(ms)} 秒`, en: `${seconds(ms)} s` }),
  hastiest: { zh: '最心急', en: 'Most impatient' },
  timesTooEarly: (n: number) => ({ zh: `${n} 次`, en: `${n} times` }),
  handsLeft: { zh: '手里还剩', en: 'Still in hand' },
};

export const REWARD: Record<SilenceReward, LocalizedText> = {
  star: { zh: '奖励一颗流星', en: 'A new shooting star' },
  candle: { zh: '奖励一支蜡烛', en: 'A new candle' },
};

export const levelDoneText = ({ level, levels }: SilencePublicState): LocalizedText =>
  level < levels ? { zh: `第 ${level} 关完成`, en: `Level ${level} complete` } : { zh: '全部完成', en: 'All levels complete' };

export const afterLevelText = ({ level, levels }: SilencePublicState): LocalizedText =>
  level < levels
    ? { zh: `漂亮。下一关每人 ${level + 1} 张`, en: `Beautiful. Next: ${level + 1} cards each` }
    : { zh: '最后一关也过了', en: 'And that was the last one' };

export const pairText = ({ by, low, high }: SilencePair): LocalizedText =>
  by === 'taps'
    ? { zh: `${low.card} 和 ${high.card} 几乎同时，不算错`, en: `${low.card} and ${high.card}, almost at once. That is fine` }
    : { zh: `${low.card} 接 ${high.card}，严丝合缝`, en: `${low.card}, then ${high.card}. A perfect fit` };

export const closeCallText = ({ level, low, high, ms }: SilenceCloseCall, nameOf: (id: string) => string): LocalizedText => ({
  zh: `第 ${level} 关，${nameOf(low.playerId)} 和 ${nameOf(high.playerId)} 前后只差 ${seconds(ms)} 秒`,
  en: `Level ${level}: ${nameOf(low.playerId)}, then ${nameOf(high.playerId)} ${seconds(ms)} s later`,
});

export const longWaitText = ({ level, broken }: SilenceLongWait, nameOf: (id: string) => string): LocalizedText => ({
  zh: `第 ${level} 关，直到 ${nameOf(broken.playerId)} 出了 ${broken.card}`,
  en: `Level ${level}, until ${nameOf(broken.playerId)} played ${broken.card}`,
});

export function hastiestText({ playerIds }: SilenceHastiest, nameOf: (id: string) => string): LocalizedText {
  const names = playerIds.map(nameOf);
  return { zh: `${names.join(' 和 ')} 出早了`, en: `${names.join(' and ')} played too early` };
}

export function verdictText({ won, levelsDone }: SilenceResult, levels: number): LocalizedText {
  if (won) return { zh: '全部通关，你们不说话也懂', en: 'Every level done, without a word' };
  if (levelsDone === levels - 1) return { zh: '只差最后一关', en: 'Just one level short' };
  if (levelsDone * 2 >= levels) return { zh: '走过了一半，越来越默契', en: 'Halfway there, and getting closer' };
  if (levelsDone > 0) return { zh: '刚刚找到节奏，再来一次', en: 'Just finding the rhythm. Try again' };
  return { zh: '第一关就没过，再来一次', en: 'The first level was too much. Try again' };
}

export function slipText({ cause, stalled }: SilenceSlip, me: string | undefined, nameOf: (id: string) => string): LocalizedText {
  if (stalled) return T.stalled(cause.card);
  return cause.playerId === me ? T.yoursTooEarly(cause.card) : T.tooEarly(nameOf(cause.playerId), cause.card);
}

/** What the last break in play was about, or nothing special at the start of a level. */
export function breathText({ vote }: SilencePublicState, me: string | undefined, nameOf: (id: string) => string): LocalizedText {
  if (!vote) return T.aboutToStart;
  if (!vote.refusedId) return T.starIgnored;
  return vote.refusedId === me ? T.youRefused : T.starRefused(nameOf(vote.refusedId));
}
