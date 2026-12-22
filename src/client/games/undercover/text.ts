import type { LocalizedText } from '../../../shared/types/common.js';
import type {
  UndercoverGuess,
  UndercoverPublicState,
  UndercoverResult,
  UndercoverRole,
} from '../../../shared/types/undercover.js';

export const ROLE_NAME: Record<UndercoverRole, LocalizedText> = {
  civilian: { zh: '平民', en: 'Civilian' },
  undercover: { zh: '卧底', en: 'Undercover' },
  blank: { zh: '白板', en: 'Blank' },
};

const join = (parts: LocalizedText[]): LocalizedText => ({
  zh: parts.map((p) => p.zh).join('、'),
  en: parts.map((p) => p.en).join(' and '),
});

const undercovers = (n: number): LocalizedText => ({
  zh: `${n} 名卧底`,
  en: `${n} Undercover${n === 1 ? '' : 's'}`,
});
const blanks = (n: number): LocalizedText => ({ zh: `${n} 名白板`, en: `${n} Blank${n === 1 ? '' : 's'}` });

/** Who is still hiding among the players, from what everybody has seen. */
export function hiddenText(pub: UndercoverPublicState): LocalizedText {
  const left = (role: 'undercover' | 'blank') =>
    pub.hidden[role] - pub.eliminated.filter((e) => e.role === role).length;
  const parts = [
    ...(left('undercover') ? [undercovers(left('undercover'))] : []),
    ...(left('blank') ? [blanks(left('blank'))] : []),
  ];
  if (parts.length === 0) return { zh: '该找的都找到了', en: 'Everyone has been found' };
  const { zh, en } = join(parts);
  return { zh: `场上还有 ${zh}`, en: `${en} still in` };
}

export function winnerText({ winner, winnerIds, roles }: UndercoverResult): LocalizedText {
  const team = winnerIds.filter((id) => roles[id] === 'undercover').length;
  return {
    civilians: { zh: '火眼金睛，平民获胜！', en: 'Sharp eyes: the civilians win!' },
    undercover: { zh: '完美伪装，卧底获胜！', en: team === 1 ? 'The Undercover wins' : 'The Undercovers win' },
    blank: { zh: '逆转！白板独自获胜！', en: 'What a turn: the Blank wins alone!' },
  }[winner];
}

export function reasonText({ reason }: UndercoverResult): LocalizedText {
  return {
    all_found: { zh: '卧底全部被找出来了', en: 'Every Undercover was found' },
    outnumbered: { zh: '卧底人数追平了平民', en: 'As many Undercovers as civilians are left' },
    last_round: { zh: '最后一轮过去，卧底还在', en: 'An Undercover survived the last round' },
    guessed: { zh: '白板猜中了平民的词', en: 'The Blank guessed the civilians’ word' },
  }[reason];
}

export function guessResultText({ result }: UndercoverGuess): LocalizedText {
  return result === 'right' ? T.guessRight : result === 'timeout' ? T.guessTimeout : T.guessWrong;
}

const names = (list: string[]): LocalizedText => ({ zh: list.join('、'), en: list.join(', ') });
const of = (done: number, all: number) => `${done}/${all}`;

export const T = {
  round: (n: number, last: number) => ({ zh: `第 ${n} 轮，共 ${last} 轮`, en: `Round ${n} of ${last}` }),
  roundShort: (n: number) => ({ zh: `第 ${n} 轮`, en: `Round ${n}` }),
  pkShort: (n: number) => ({ zh: `第 ${n} 轮补充`, en: `Round ${n}, tie` }),
  category: (c: LocalizedText) => ({ zh: `词的范围：${c.zh}`, en: `Words from: ${c.en}` }),
  you: { zh: '你', en: 'You' },

  yourWord: { zh: '你的词', en: 'Your word' },
  nobodyKnows: {
    zh: '你可能是平民，也可能是卧底，没人会告诉你。听听别人怎么说。',
    en: 'You may be a civilian or the Undercover. Nobody is told. Listen to the others.',
  },
  youAreBlank: { zh: '你是白板，没有词', en: 'You are the Blank: no word' },
  blankHelp: {
    zh: '第一轮不会让你先说。跟着别人编；之后你能猜一次平民的词，猜中就独自获胜。',
    en: 'You never speak first in round 1. Play along. Later you get one guess at the civilians’ word: right, and you win alone.',
  },

  peekNow: { zh: '按住卡片看词，记住后点一下', en: 'Hold the card, remember your word' },
  remembered: { zh: '我记住了', en: 'Got it' },
  peekTv: { zh: '看看手机上自己的词', en: 'Look at the word on your phone' },
  waitingFor: (list: string[]) => ({
    zh: list.length > 3 ? `等 ${list.length} 个人` : `等 ${names(list).zh}`,
    en: list.length > 3 ? `Waiting for ${list.length} players` : `Waiting for ${names(list).en}`,
  }),
  gameOf: (pub: UndercoverPublicState) => {
    const { undercover, blank } = pub.hidden;
    const inside = join([undercovers(undercover), ...(blank ? [blanks(blank)] : [])]);
    return { zh: `${pub.seatOrder.length} 个人里有 ${inside.zh}`, en: `${inside.en} among ${pub.seatOrder.length} players` };
  },

  yourClue: { zh: '轮到你：描述你的词', en: 'Your turn: describe your word' },
  yourPkClue: { zh: '你平票了，再补一句', en: 'You are tied. Add one more clue' },
  cluePlaceholder: { zh: '写一句，别写出这个词', en: 'A hint, not the word itself' },
  sendClue: { zh: '说完了', en: 'Send' },
  spokenClue: { zh: '我直接说出来了', en: 'I said it out loud' },
  confirmSpoken: { zh: '确定说完了？', en: 'Sure, all said?' },
  tooLong: { zh: '太长了，短一点', en: 'Too long' },
  describing: (name: string) => ({ zh: `${name} 在描述`, en: `${name} is describing` }),
  describingPk: (name: string) => ({ zh: `平票，${name} 再补一句`, en: `Tie: ${name} adds a clue` }),
  next: (name: string) => ({ zh: `下一位 ${name}`, en: `Next: ${name}` }),
  spoken: { zh: '直接说的', en: 'said out loud' },
  timedOut: { zh: '超时没说', en: 'ran out of time' },
  clues: { zh: '大家说过的', en: 'What everyone said' },

  discuss: { zh: '讨论：谁的话不对劲？', en: 'Discuss: whose clue is off?' },
  startVote: { zh: '开始投票', en: 'Start the vote' },
  confirmStart: { zh: '现在就投？', en: 'Vote now?' },
  readyToVote: { zh: '可以投票了', en: 'Ready to vote' },
  readyCount: (done: number, need: number) => ({ zh: `${of(done, need)} 人想投票`, en: `${of(done, need)} want to vote` }),

  voteNow: { zh: '谁在浑水摸鱼？投票！', en: 'Who is faking it? Vote!' },
  votePk: { zh: '重新投票：选一个出局', en: 'Vote again: who leaves?' },
  voted: (done: number, all: number) => ({
    zh: `投好了，还能改（${of(done, all)}）`,
    en: `Voted. You can still change (${of(done, all)})`,
  }),
  allVoted: { zh: '都投了，马上开票', en: 'All votes are in' },
  waitVotes: (done: number, all: number) => ({ zh: `大家在投票（${of(done, all)}）`, en: `Voting (${of(done, all)})` }),
  tiedCannotVote: { zh: '你是平票的人，这次不投', en: 'You are tied, so you do not vote' },
  abstain: { zh: '弃票', en: 'Abstain' },
  abstained: (list: string[]) => ({ zh: `弃票：${names(list).zh}`, en: `Abstained: ${names(list).en}` }),
  hasVoted: { zh: '已投', en: 'Voted' },
  thinking: { zh: '在想', en: 'Thinking' },
  lastVote: { zh: '上次投给', en: 'Last vote' },
  voteColumn: { zh: '投票', en: 'Vote' },

  opening: { zh: '假面揭晓时刻', en: 'The masks come off' },
  mostVotes: (name: string) => ({ zh: `${name} 票数最多`, en: `${name} has the most votes` }),
  tie: (list: string[]) => ({ zh: `平票：${names(list).zh}`, en: `Tie: ${names(list).en}` }),
  tieAgain: { zh: '又平了，这轮没人出局', en: 'Tied again. Nobody leaves' },
  nobodyVoted: { zh: '没人投票，这轮没人出局', en: 'No votes. Nobody leaves' },
  votes: (n: number) => ({ zh: `${n} 票`, en: `${n}` }),
  ballots: { zh: '投票记录', en: 'Past votes' },

  isOut: (name: string) => ({ zh: `${name} 出局，身份是…`, en: `${name} is out. The role is…` }),
  wasRole: (name: string, role: UndercoverRole) => ({
    zh: `${name} 是${ROLE_NAME[role].zh}`,
    en: `${name} was ${role === 'civilian' ? 'a civilian' : role === 'blank' ? 'the Blank' : 'an Undercover'}`,
  }),
  youAreOut: { zh: '你出局了，别说漏嘴', en: 'You are out. Do not give anything away' },

  guessNow: { zh: '猜平民的词，只有一次机会', en: 'Guess the civilians’ word. One try' },
  guessPlaceholder: { zh: '平民的词是…', en: 'The civilians’ word is…' },
  guess: { zh: '就猜这个', en: 'Guess' },
  confirmGuess: { zh: '确定？', en: 'Sure?' },
  guessing: (name: string) => ({
    zh: `${name} 是白板，在猜平民的词`,
    en: `${name} is the Blank and is guessing the word`,
  }),
  keepQuiet: { zh: '别出声，也别给眼色', en: 'Not a word, not a look' },
  guessed: (name: string) => ({ zh: `${name} 的答案…`, en: `${name} guessed…` }),
  guessRight: { zh: '猜对了', en: 'Right' },
  guessWrong: { zh: '没猜中', en: 'Wrong' },
  guessTimeout: { zh: '时间到，没有猜', en: 'Out of time, no guess' },
  youGuessed: (text: string) => ({ zh: `你猜的是「${text}」`, en: `You guessed “${text}”` }),
  blankGuessed: (name: string, text: string) => ({
    zh: `白板 ${name} 猜的是「${text}」`,
    en: `${name}, the Blank, guessed “${text}”`,
  }),

  wordOf: (role: 'civilian' | 'undercover') => ({
    zh: `${ROLE_NAME[role].zh}的词`,
    en: role === 'civilian' ? 'Civilians’ word' : 'Undercover’s word',
  }),
  everyone: { zh: '每个人的身份', en: 'Who was who' },
};
