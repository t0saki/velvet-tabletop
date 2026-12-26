import type { LocalizedText } from '../../../shared/types/common.js';
import { DREAMS_POINTS, dreamsTellerPicture, type DreamsClue, type DreamsRound } from '../../../shared/types/dreams.js';
import { youFinished } from '../../ui/results.js';
import type { DreamsStage } from './useStage.js';

const of = (done: number, all: number) => ({ zh: `（${done}/${all}）`, en: ` (${done}/${all})` });

const listed = (names: string[]): LocalizedText => ({
  zh: names.join('、'),
  en: names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? ''),
});

export const T = {
  round: (n: number, all: number) => ({ zh: `第 ${n} / ${all} 轮`, en: `Round ${n}/${all}` }),
  tells: (name: string) => ({ zh: `${name} 出题`, en: `${name}’s clue` }),
  youTell: { zh: '你来出题', en: 'Your clue' },
  score: (n: number) => ({ zh: `${n} 分`, en: n === 1 ? '1 point' : `${n} points` }),
  gain: (n: number) => ({ zh: `+${n}`, en: `+${n}` }),
  you: { zh: '你', en: 'You' },
  pictureNumber: (n: number) => ({ zh: `${n} 号画`, en: `Picture ${n}` }),
  enlarge: { zh: '放大', en: 'Enlarge' },
  close: { zh: '关闭', en: 'Close' },

  choosePicture: { zh: '你来出题：先挑一张画', en: 'You are the storyteller: choose a picture' },
  useThis: { zh: '就用这张', en: 'Use this one' },
  writeClue: { zh: '给它一句谜面', en: 'Now give it a clue' },
  aim: { zh: `有人猜中、又不是全都猜中，你才得 ${DREAMS_POINTS.found} 分`, en: `You score ${DREAMS_POINTS.found} if some find it, but not everybody` },
  cluePlaceholder: { zh: '一句话、一个词，都行', en: 'A line, a word, anything' },
  sayIt: { zh: '当面说', en: 'Say it' },
  another: { zh: '换一张', en: 'Change' },
  send: { zh: '出题', en: 'Give clue' },
  confirmSend: { zh: '确定？', en: 'Sure?' },
  sayPrompt: { zh: '对大家说、唱或者演，完了点「说完了」', en: 'Say, sing or act it for everybody, then tap Done' },
  saidIt: { zh: '说完了', en: 'Done' },
  writeInstead: { zh: '还是打字', en: 'Write instead' },
  waitClue: (name: string) => ({ zh: `${name} 在挑画、想谜面`, en: `${name} is thinking of a clue` }),
  waitClueBrowse: (name: string) => ({
    zh: `${name} 在想谜面，先看看你的画`,
    en: `${name} is thinking of a clue. Look at your pictures.`,
  }),
  note: { zh: '给这张备一句，轮到你出题时用', en: 'A clue for this one, for later' },

  pick: { zh: '哪张也像这句谜面？选一张，骗大家来投', en: 'Which of yours fits the clue too? Fool the others' },
  pickTwo: (done: number) => ({
    zh: `选两张也像谜面的画，骗大家来投${of(done, 2).zh}`,
    en: `Which two fit the clue too?${of(done, 2).en}`,
  }),
  give: { zh: '就出这张', en: 'Play this one' },
  giveInstead: { zh: '换成这张', en: 'Play this one instead' },
  given: { zh: '这张已经选了', en: 'You chose this one' },
  waitPicks: (done: number, all: number) => ({
    zh: `选好了，等其他人${of(done, all).zh}，还能换`,
    en: `Waiting for the others${of(done, all).en}. You can still change`,
  }),
  tellerWaitsPicks: (done: number, all: number) => ({
    zh: `大家在选画，想混过去${of(done, all).zh}`,
    en: `The others choose pictures to blend in${of(done, all).en}`,
  }),
  tablePicks: { zh: '选一张也像这句谜面的画', en: 'Choose a picture that fits the clue too' },
  tablePicksTwo: { zh: '每人选两张也像这句谜面的画', en: 'Choose two pictures each that fit the clue too' },

  onTheWall: { zh: '画都到齐了', en: 'The pictures are in' },
  vote: (name: string) => ({ zh: `哪张才是 ${name} 的画？`, en: `Which one is ${name}’s picture?` }),
  voteFor: (n: number) => ({ zh: `投 ${n} 号`, en: `Vote for ${n}` }),
  voteInstead: (n: number) => ({ zh: `改投 ${n} 号`, en: `Vote for ${n} instead` }),
  votedFor: (n: number) => ({ zh: `投给了 ${n} 号`, en: `You voted for ${n}` }),
  yours: { zh: '你的画', en: 'Yours' },
  notYourOwn: { zh: '这是你的画，不能投', en: 'This one is yours' },
  waitVotes: (done: number, all: number) => ({
    zh: `投好了，等其他人${of(done, all).zh}，还能改`,
    en: `Waiting for the others${of(done, all).en}. You can still change`,
  }),
  tellerWaitsVotes: (done: number, all: number) => ({
    zh: `大家在猜哪张是你的${of(done, all).zh}`,
    en: `The others are guessing which one is yours${of(done, all).en}`,
  }),
  tableVotes: (done: number, all: number) => ({ zh: `大家在投票${of(done, all).zh}`, en: `Voting${of(done, all).en}` }),

  aloud: (name: string) => ({ zh: `${name} 当面说过了`, en: `${name} said it out loud` }),
  writtenForThem: { zh: '时间到，谜面是代写的', en: 'Time ran out, so this clue was written for them' },
  drawn: { zh: '代抽', en: 'drawn' },

  votesArrive: { zh: '谁投了哪张？', en: 'Who voted for what?' },
  decoysOut: { zh: '先看看是谁在骗人', en: 'First, who was bluffing?' },
  foundByMany: (n: number, all: number) => ({ zh: `${all} 个人里有 ${n} 个猜中了`, en: `${n} of ${all} found it` }),
  spoiledAll: { zh: '全都猜中：太直白了，出题的人不得分', en: 'Everybody found it: too plain, nothing for the storyteller' },
  spoiledNone: { zh: '没人猜中：太玄了，出题的人不得分', en: 'Nobody found it: too strange, nothing for the storyteller' },
  noVotes: { zh: '没有人投票，这一轮不算分', en: 'Nobody voted, so nobody scores' },
  youScore: (n: number, why: LocalizedText) => ({ zh: `你得 ${n} 分：${why.zh}`, en: `You score ${n}: ${why.en}` }),
  youScoreNothing: (why?: LocalizedText) => ({
    zh: why ? `${why.zh}，你没有得分` : '你这一轮没有得分',
    en: why ? `Nothing for you: ${why.en}` : 'You score nothing this round',
  }),
  youFound: { zh: '猜中了', en: 'found it' },
  someFound: { zh: '有人猜中', en: 'some found it' },
  allFound: { zh: '全都猜中', en: 'everybody found it' },
  noneFound: { zh: '没人猜中', en: 'nobody found it' },
  youFooled: (n: number) => ({ zh: `骗到 ${n} 票`, en: n === 1 ? 'fooled 1 player' : `fooled ${n} players` }),
  next: { zh: '下一轮', en: 'Next round' },
  toTheEnd: { zh: '看结果', en: 'See the result' },
  waitReady: (done: number, all: number) => ({ zh: `等其他人${of(done, all).zh}`, en: `Waiting for the others${of(done, all).en}` }),

  skipped: (name: string) => ({ zh: `${name} 没来得及挑画，这一轮跳过`, en: `${name} ran out of time, so we skip this round` }),
  nextUp: { zh: '下一个出题', en: 'Next storyteller' },
  nextTeller: (name: string) => ({ zh: `下一个出题：${name}`, en: `Next storyteller: ${name}` }),
  resultsNext: { zh: '最后一轮结束，看结果', en: 'That was the last round' },
  youNext: { zh: '下一个轮到你出题', en: 'You are the storyteller next' },

  winner: (names: string[]) => ({
    zh: names.length > 1 ? `${listed(names).zh} 并列第一！` : `这一局的赢家：${names[0]}！`,
    en: names.length > 1 ? `${listed(names).en} share first place!` : `${names[0]} wins!`,
  }),
  youWin: { zh: '你赢了！', en: 'You win!' },
  yourPlace: youFinished,
  results: { zh: '名次', en: 'Final places' },
  bestClues: { zh: '最妙的几句谜面', en: 'The finest clues' },
  lastClues: { zh: '前几轮的画', en: 'The last few rounds' },
  foundBy: { zh: '猜中', en: 'Found by' },
  everybodyFound: { zh: '全都猜中', en: 'Everybody found it' },
  nobodyFound: { zh: '没人猜中', en: 'Nobody found it' },
  allClues: { zh: '每一轮的谜面', en: 'Every clue' },
  saidAloud: { zh: '当面说的谜面', en: 'A clue said out loud' },
};

/** The three things that bring points, for the TV while the table waits for a clue. */
export const SCORING: Array<{ points: number; who: LocalizedText; when: LocalizedText }> = [
  {
    points: DREAMS_POINTS.found,
    who: { zh: '出题的人和猜中的人', en: 'The storyteller and those who found it' },
    when: { zh: '只要有人猜中，又不是全都猜中', en: 'if some found it, but not everybody' },
  },
  {
    points: DREAMS_POINTS.spoiled,
    who: { zh: '出题人以外，投了票的人', en: 'Everybody else who voted' },
    when: { zh: '如果全都猜中，或者没人猜中', en: 'if everybody or nobody found it' },
  },
  {
    points: DREAMS_POINTS.fooled,
    who: { zh: '你的画每骗到一票', en: 'Every vote your picture attracts' },
    when: { zh: '所以要选也像谜面的画', en: 'so choose one that fits the clue too' },
  },
];

export const quoted = (clue: string): LocalizedText => ({ zh: `「${clue}」`, en: `“${clue}”` });

export const clueText = (clue: DreamsClue | undefined | null, tellerName: string): LocalizedText =>
  clue?.text === undefined ? T.aloud(tellerName) : quoted(clue.text);

/** Afterwards nobody needs to know again who said it, only that no words were kept. */
export const pastClueText = (clue: DreamsClue | undefined): LocalizedText =>
  clue?.text === undefined ? T.saidAloud : quoted(clue.text);

/** More names than this are a list to read, not a result. */
const NAMES_UP_TO = 3;

const votersOf = (round: DreamsRound) => round.pictures.flatMap((p) => p.voterIds);

/** Who saw through the clue, in one line. */
export function outcomeText(round: DreamsRound, nameOf: (id: string) => string): LocalizedText {
  const voters = votersOf(round);
  if (voters.length === 0) return T.noVotes;
  if (round.outcome === 'all') return T.spoiledAll;
  if (round.outcome === 'none') return T.spoiledNone;
  const finderIds = dreamsTellerPicture(round)!.voterIds;
  if (finderIds.length > NAMES_UP_TO) return T.foundByMany(finderIds.length, voters.length);
  const finders = listed(finderIds.map(nameOf));
  return { zh: `${finders.zh} 猜中了`, en: `Found by ${finders.en}` };
}

/** The line that goes with each step of the reveal. */
export function revealText(round: DreamsRound, stage: DreamsStage, nameOf: (id: string) => string): LocalizedText {
  if (stage.answered) return outcomeText(round, nameOf);
  return stage.owners > 0 ? T.decoysOut : T.votesArrive;
}

/** What one player got in this round, and what for. */
export function scoreText(round: DreamsRound, playerId: string): LocalizedText {
  const points = round.points[playerId];
  const isTeller = playerId === round.tellerId;
  const spoiled = round.outcome === 'all' ? T.allFound : T.noneFound;
  if (points === 0) return T.youScoreNothing(isTeller && votersOf(round).length > 0 ? spoiled : undefined);

  const fooled = round.pictures.filter((p) => p.ownerId === playerId && !isTeller).flatMap((p) => p.voterIds).length;
  const parts: Array<[LocalizedText, number]> = [
    [round.outcome !== 'some' ? spoiled : isTeller ? T.someFound : T.youFound, points - fooled * DREAMS_POINTS.fooled],
    [T.youFooled(fooled), fooled * DREAMS_POINTS.fooled],
  ];
  const why = parts.filter(([, n]) => n > 0).map(([reason, n]) => ({ zh: `${reason.zh} +${n}`, en: `${reason.en} +${n}` }));
  return T.youScore(points, { zh: why.map((w) => w.zh).join('，'), en: why.map((w) => w.en).join(', ') });
}
