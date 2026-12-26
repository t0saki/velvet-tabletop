import type { LocalizedText } from '../../../shared/types/common.js';
import { DIAL_TOP_POINTS, type DialMode, type DialRound, type DialVerdict } from '../../../shared/types/dial.js';
import { youFinished } from '../../ui/results.js';

const list = (names: string[]): LocalizedText => ({
  zh: names.join('、'),
  en: names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? ''),
});

const pointsEn = (n: number) => (n === 1 ? '1 point' : `${n} points`);

/** What came of a round, once the cover is open. */
export function resultText(round: DialRound, nameOf: (id: string) => string): LocalizedText {
  const hinter = nameOf(round.hinterId);
  if (round.skipped) return { zh: `${hinter} 没想好提示，这题跳过`, en: `No hint from ${hinter} this time. We move on.` };
  if (round.needles.length === 0) return { zh: '没有人转指针', en: 'Nobody turned a needle' };
  if (round.tableNeedle) {
    const { points } = round.tableNeedle;
    if (points === 0) return { zh: '这根针跑偏了，没有分', en: 'The table’s needle missed. No points.' };
    if (points === DIAL_TOP_POINTS) return { zh: `正中目标！全场得 ${points} 分`, en: `Spot on! ${pointsEn(points)} for the table` };
    return { zh: `全场得 ${points} 分`, en: `${pointsEn(points)} for the table` };
  }
  const closest = round.needles.filter((needle) => needle.closest);
  if (closest.length === 0) return { zh: '全都跑偏了，没有分', en: 'Everybody missed. No points.' };
  const names = list(closest.map((needle) => nameOf(needle.playerId)));
  return closest[0].points === DIAL_TOP_POINTS
    ? { zh: `正中目标：${names.zh}`, en: `Spot on: ${names.en}` }
    : { zh: `最接近：${names.zh}`, en: `Closest: ${names.en}` };
}

/** The same from where this player sits. Next to it stands who came closest. */
export function myResultText(gain: { points: number; closest: boolean } | undefined, isHinter: boolean): LocalizedText {
  if (!gain) return { zh: '你没转指针，不得分', en: 'You left your needle alone, so no points' };
  const { points, closest } = gain;
  if (points === 0) return { zh: '你这题没得分', en: 'No points for you' };
  const mine = { zh: `你得 ${points} 分`, en: `${pointsEn(points)} for you` };
  if (isHinter) return { zh: `${mine.zh}（大家的平均分）`, en: `${mine.en} (the others’ average)` };
  return closest ? { zh: `${mine.zh}（${T.closestExtra.zh}）`, en: `${mine.en} (${T.closestExtra.en})` } : mine;
}

/** What a hint was worth, in the look back at the end. */
export const roundWorth = ({ tableNeedle }: DialRound, points: number): LocalizedText =>
  tableNeedle ? T.score(points) : { zh: `平均 ${points} 分`, en: `${pointsEn(points)} on average` };

export const VERDICT: Record<DialVerdict['level'], LocalizedText> = {
  in_tune: { zh: '你们想到一块儿去了', en: 'You think alike' },
  close: { zh: '大方向是一致的', en: 'Mostly on the same page' },
  apart: { zh: '各有各的想法', en: 'You all see it differently' },
};

export const T = {
  round: (n: number, all: number) => ({ zh: `第 ${n} / ${all} 题`, en: `Round ${n} of ${all}` }),
  mode: (mode: DialMode) =>
    mode === 'solo' ? { zh: '各猜各的', en: 'Everyone for themselves' } : { zh: '全场一根针', en: 'One needle together' },

  // ------------------------------------------------------------------- hint
  hinter: (name: string) => ({ zh: `${name} 出题`, en: `${name} gives the hint` }),
  youHint: { zh: '你来出题', en: 'You give the hint' },
  waitPick: (name: string) => ({ zh: `等 ${name} 选一个刻度`, en: `${name} is picking a scale` }),
  waitHint: (name: string) => ({ zh: `等 ${name} 给提示`, en: `${name} is thinking of a hint` }),
  pickScale: { zh: '选一个好出题的刻度', en: 'Pick the scale you have an idea for' },
  lookFirst: { zh: '先按住上面的卡片，看目标在哪儿', en: 'First hold the card above to see the target' },
  hintPrompt: { zh: '想一样东西，正好落在目标的位置', en: 'Name something that belongs at the target' },
  offered: { zh: '两个刻度，选一个', en: 'Two scales, one will be played' },
  target: { zh: '目标', en: 'The target' },
  onlyYou: { zh: '目标在哪儿，只有你能看', en: 'The target, for your eyes only' },
  howToHint: { zh: '先选刻度，再看目标，然后给一句提示', en: 'Pick a scale, look at the target, give one hint' },
  hintLabel: { zh: '东西、人物、事情…', en: 'A thing, a person…' },
  hintRule: { zh: '不能写数字，也不能用刻度上的字', en: 'No numbers, and no words from the scale' },
  send: { zh: '给提示', en: 'Give hint' },
  sure: { zh: '确定？', en: 'Sure?' },
  aloud: { zh: '我当面说', en: 'I’ll say it aloud' },
  sureAloud: { zh: '说好了？', en: 'Said it?' },
  swap: { zh: '换另一个刻度', en: 'Use the other scale' },
  explain: {
    zh: '出题的人看得到目标，给一句提示，大家来猜目标在哪儿',
    en: 'Only the hinter sees the target. One hint, and everybody guesses where it is.',
  },

  // ------------------------------------------------------------------ guess
  hintBy: (name: string) => ({ zh: `${name} 的提示`, en: `Hint from ${name}` }),
  saidAloud: { zh: '听 TA 当面说', en: 'Said aloud' },
  tvGuess: { zh: '它在刻度上的哪儿？转动你的指针', en: 'Where on the scale is it? Turn your needle.' },
  tvGuessTogether: { zh: '它在刻度上的哪儿？商量着转', en: 'Where on the scale is it? Talk it over.' },
  turnIt: { zh: '转动指针：提示在刻度上的哪儿？', en: 'Turn the needle: where is the hint on this scale?' },
  thenLock: { zh: '放好了就锁定', en: 'Happy with it? Lock it in.' },
  lock: { zh: '锁定', en: 'Lock it in' },
  change: { zh: '再改一下', en: 'Change it' },
  waitLocks: (done: number, all: number) => ({ zh: `锁定了，等其他人（${done}/${all}）`, en: `Locked. Waiting for the others (${done}/${all})` }),
  locked: (done: number, all: number) => ({ zh: `${done} / ${all} 锁定了`, en: `${done} of ${all} locked in` }),
  hinterWaits: (done: number, all: number) => ({ zh: `大家在猜，别说漏嘴（${done}/${all}）`, en: `They are guessing, give nothing away (${done}/${all})` }),
  watchThem: { zh: '按住看大家指在哪儿', en: 'Hold to see where they point' },
  less: { zh: '往左一点', en: 'A little to the left' },
  more: { zh: '往右一点', en: 'A little to the right' },
  needleOf: { zh: '指针', en: 'Needle' },
  tableNeedle: { zh: '金色粗针在大家的正中间，只算这一根', en: 'The thick golden needle is the middle one. Only that one counts.' },

  // ----------------------------------------------------------------- result
  pointing: { zh: '大家指在哪儿？', en: 'Where does everybody point?' },
  opening: { zh: '目标在…', en: 'And the target is…' },
  closestExtra: { zh: '最接近 +1', en: 'closest +1' },
  hinterGets: { zh: '出题', en: 'hint' },
  notTurned: { zh: '没转', en: 'not set' },
  next: { zh: '下一题', en: 'Next round' },
  toTheEnd: { zh: '看结果', en: 'See the result' },
  waitReady: (done: number, all: number) => ({ zh: `等其他人（${done}/${all}）`, en: `Waiting for the others (${done}/${all})` }),
  nextHinter: (name: string) => ({ zh: `下一题 ${name} 出`, en: `${name} gives the next hint` }),
  youNext: { zh: '下一题你来出', en: 'You give the next hint' },
  lastRound: { zh: '最后一题结束', en: 'That was the last round' },

  // -------------------------------------------------------------------- end
  scores: { zh: '比分', en: 'Scores' },
  teamScore: { zh: '全场得分', en: 'Table score' },
  score: (n: number) => ({ zh: `${n} 分`, en: pointsEn(n) }),
  outOf: (n: number) => ({ zh: `满分 ${n}`, en: `out of ${n}` }),
  winner: (names: string[]) => ({
    zh: `最懂大家的人：${list(names).zh}`,
    en: names.length > 1 ? `${list(names).en} read the table best` : `${names[0]} reads the table best`,
  }),
  nobodyWon: { zh: '这一局谁都没有得分', en: 'Nobody scored this time' },
  youWin: { zh: '你最懂大家！', en: 'You read the table best!' },
  yourPlace: youFinished,
  ranking: { zh: '名次', en: 'Final places' },
  bestHint: { zh: '最准的提示', en: 'Best hint' },
  worstHint: { zh: '最难猜的提示', en: 'Hardest hint' },
  aloudHint: { zh: '（当面说的）', en: '(said aloud)' },
  inTune: { zh: '最合拍', en: 'Most in tune' },
  allRounds: { zh: '每一题', en: 'Every round' },
  skipped: { zh: '跳过', en: 'skipped' },
};
