import type { LocalizedText } from '../../../shared/types/common.js';
import { sameWord, type OnewordRound, type OnewordVerdict } from '../../../shared/types/oneword.js';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const T = {
  round: (n: number, of: number) => ({ zh: `第 ${n} / ${of} 轮`, en: `Round ${n} of ${of}` }),
  score: (n: number) => ({ zh: `${n} 分`, en: `${n} ${plural(n, 'point', 'points')}` }),
  guesses: (name: string) => ({ zh: `${name} 来猜`, en: `${name} guesses` }),
  youGuess: { zh: '这轮你来猜', en: 'You guess' },

  // Writing
  tvWrite: (name: string) => ({ zh: `${name} 来猜，别看大家的手机`, en: `${name} guesses. No peeking at phones` }),
  written: (done: number, all: number) => ({ zh: `写好了 ${done} / ${all} 条`, en: `${done} of ${all} clues written` }),
  secret: { zh: '谜底', en: 'The word' },
  hideFrom: (name: string) => ({ zh: `别让 ${name} 看到`, en: `Do not let ${name} see it` }),
  youWrote: { zh: '你写的', en: 'You wrote' },
  cancelledList: { zh: '作废的', en: 'Cancelled' },
  peekThenWrite: { zh: '先看谜底，再写一个提示', en: 'Look at the word, then write a clue' },
  peekThenWriteTwo: { zh: '先看谜底，再写两个提示', en: 'Look at the word, then write two clues' },
  clue: { zh: '一个词', en: 'One word' },
  clueOf: (n: number) => ({ zh: `第 ${n} 条提示（共 2 条）`, en: `Clue ${n} of 2` }),
  clueHint: {
    zh: '最多 6 个字，不能用谜底里的字',
    en: 'One word, and no part of the answer',
  },
  twice: { zh: '你的两条提示不能一样', en: 'Your two clues may not be the same' },
  send: { zh: '写好了', en: 'Done' },
  waitWriters: (done: number, all: number) => ({
    zh: `交了，等其他人（${done}/${all}）`,
    en: `Sent. Waiting for the others (${done}/${all})`,
  }),
  change: { zh: '改一下', en: 'Change it' },
  changeNth: (n: number) => ({ zh: `改第 ${n} 条`, en: `Change clue ${n}` }),
  guesserWaits: (done: number, all: number) => ({
    zh: `大家在给你写提示（${done}/${all}）`,
    en: `The others are writing clues for you (${done}/${all})`,
  }),
  guesserTip: {
    zh: '别看别人的手机。写得一样的提示会作废，剩下的才给你看。',
    en: 'Keep your eyes off the other phones. Identical clues are cancelled and you see what is left.',
  },

  // Review
  tvReview: { zh: '都写好了，正在找有没有重复的', en: 'All written. Now looking for doubles' },
  checked: (done: number, all: number) => ({ zh: `看完了 ${done} / ${all} 人`, en: `${done} of ${all} have checked` }),
  openClues: { zh: '点开看所有提示', en: 'Tap to see all clues' },
  allClues: { zh: '意思相同的，都点上', en: 'Tap the ones that mean the same' },
  cover: { zh: '盖上', en: 'Cover' },
  reviewPrompt: { zh: '有没有两条是一个意思？', en: 'Do any two mean the same?' },
  noDoubles: { zh: '没有重复', en: 'No doubles' },
  oneMore: { zh: '再点一条和它相同的', en: 'Tap the one it matches' },
  same: (n: number) => ({ zh: `这 ${n} 条意思相同`, en: `These ${n} mean the same` }),
  canChange: { zh: '看好了，想改还能改', en: 'Checked. You can still change it' },
  guesserReview: { zh: '写好了，大家在找重复的提示', en: 'All written. The others are looking for doubles' },
  cancelled: { zh: '作废', en: 'Cancelled' },

  // Guessing
  show: { zh: '提示来了', en: 'Here are the clues' },
  tvGuess: (name: string) => ({ zh: `${name}，猜猜是什么？`, en: `${name}, what is it?` }),
  guessPrompt: { zh: '只能猜一次。没把握就跳过', en: 'One guess. Not sure? Pass' },
  wrongCosts: { zh: '猜错扣 1 分，跳过不扣', en: 'Wrong costs a point, passing does not' },
  answer: { zh: '你的答案', en: 'Your answer' },
  passTurn: { zh: '跳过', en: 'Pass' },
  confirmPass: { zh: '真的跳过？', en: 'Really pass?' },
  guessIt: { zh: '就猜它', en: 'Guess' },
  confirmGuess: { zh: '确定？再点一下', en: 'Sure? Tap again' },
  watchGuess: (name: string) => ({ zh: `${name} 在猜，别出声`, en: `${name} is guessing. Not a word` }),
  says: (name: string) => ({ zh: `${name} 猜的是`, en: `${name} says` }),
  isItRight: { zh: '猜对了吗？', en: 'Is it right?' },

  // Judging
  tvJudge: { zh: '写提示的人来定，算不算对', en: 'The writers decide if that counts' },
  judgePrompt: (guess: string) => ({ zh: `猜的是「${guess}」，算对吗？`, en: `“${guess}”: does that count?` }),
  counts: { zh: '算对', en: 'It counts' },
  countsNot: { zh: '不算', en: 'It does not' },
  voted: (done: number, all: number) => ({ zh: `${done} / ${all} 人表态了`, en: `${done} of ${all} have voted` }),
  waitJudge: { zh: '大家在看你的答案算不算对', en: 'The writers are deciding if it counts' },

  // Result
  wasIt: { zh: '谜底是', en: 'The word was' },
  next: { zh: '继续', en: 'Continue' },
  toTheEnd: { zh: '看总成绩', en: 'See the final score' },
  nextGuesser: (name: string) => ({ zh: `下一轮 ${name} 来猜`, en: `${name} guesses next` }),
  youNext: { zh: '下一轮你来猜', en: 'You guess next' },
  lastRound: { zh: '全部猜完了', en: 'That was the last round' },
  waitReady: (done: number, all: number) => ({ zh: `等其他人（${done}/${all}）`, en: `Waiting (${done}/${all})` }),

  // The end
  outOf: (rounds: number) => ({ zh: `满分 ${rounds} 分`, en: `out of ${rounds}` }),
  moments: { zh: '这局最妙的', en: 'Best moments' },
  allRounds: { zh: '每一轮', en: 'Round by round' },
};

export const VERDICT: Record<OnewordVerdict, LocalizedText> = {
  perfect: { zh: '全部猜中，满分！', en: 'Every single one. A perfect score!' },
  great: { zh: '默契很好', en: 'You think alike' },
  good: { zh: '配合得不错', en: 'Good teamwork' },
  fair: { zh: '还能更默契', en: 'Room to grow closer' },
  zero: { zh: '这局没得分，再来一次', en: 'No points this time. Try again' },
};

/** What happened, in one line. */
export function outcomeText(round: OnewordRound): LocalizedText {
  const { outcome, guess, points, timedOut, closeEnough, clues } = round;
  switch (outcome) {
    case 'correct':
      return closeEnough
        ? { zh: `「${guess}」也算对，加 1 分`, en: `“${guess}” is close enough: plus 1` }
        : { zh: '猜对了，加 1 分', en: 'Correct: plus 1' };
    case 'wrong':
      return points < 0
        ? { zh: `猜的是「${guess}」，扣 1 分`, en: `The guess was “${guess}”: minus 1` }
        : { zh: `猜的是「${guess}」，没得分`, en: `The guess was “${guess}”: no point` };
    case 'passed':
      return timedOut
        ? { zh: '时间到，这轮跳过', en: 'Out of time, so this one is passed' }
        : { zh: '跳过了，不扣分', en: 'Passed, nothing lost' };
    case 'no_clues':
      return clues.length > 0
        ? { zh: '提示全作废了，这轮跳过', en: 'Every clue was cancelled, so nobody could guess' }
        : { zh: '没有人写提示，这轮跳过', en: 'Nobody wrote a clue, so this one is skipped' };
  }
}

/** Up to three things worth telling again. */
export function bestMoments(
  history: OnewordRound[],
  nameOf: (id: string) => string,
  word: (answer: LocalizedText) => string,
): LocalizedText[] {
  const clashes = history
    .flatMap((round) => clashOf(round, nameOf, word(round.answer)) ?? [])
    .sort((a, b) => b.size - a.size)
    .map(({ text }) => text);
  const narrow = history.flatMap((round) => {
    const open = round.clues.filter((clue) => !clue.cancelled);
    if (round.outcome !== 'correct' || open.length !== 1) return [];
    const name = nameOf(round.guesserId);
    return [
      {
        zh: `「${word(round.answer)}」：只剩「${open[0].text}」一条提示，${name} 照样猜中`,
        en: `${word(round.answer)}: ${name} got it from “${open[0].text}” alone`,
      },
    ];
  });
  return [...clashes.slice(0, narrow.length > 0 ? 2 : 3), ...narrow.slice(0, 1)];
}

const enList = (items: string[]) => `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** The largest group that wrote the same word, or else the clues the writers found too much alike. */
function clashOf(
  { clues }: OnewordRound,
  nameOf: (id: string) => string,
  answer: string,
): { size: number; text: LocalizedText } | undefined {
  const cancelled = clues.filter((clue) => clue.cancelled);
  if (cancelled.length === 0) return undefined;
  const twins = cancelled
    .map(({ text }) => cancelled.filter((other) => sameWord(other.text, text)))
    .reduce((best, group) => (group.length > best.length ? group : best));
  const size = twins.length;
  if (size === 1) {
    const texts = cancelled.map((clue) => clue.text);
    return {
      size: texts.length,
      text: {
        zh: `「${answer}」：${texts.map((text) => `「${text}」`).join('')}撞车，全作废了`,
        en: `${answer}: ${enList(texts.map((text) => `“${text}”`))} cancelled each other`,
      },
    };
  }
  const names = twins.map((clue) => nameOf(clue.playerId));
  const [{ text }] = twins;
  return {
    size,
    text: {
      zh: `「${answer}」：${size > 3 ? `${size} 个人` : `${names.join('、')} `}都写了「${text}」`,
      en: `${answer}: ${size > 3 ? `${size} people` : enList(names)} ${size === 2 ? 'both' : 'all'} wrote “${text}”`,
    },
  };
}
