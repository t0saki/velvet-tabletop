import type { LocalizedText } from '../../../shared/types/common.js';
import { drawsOwnSentence, kindOfStep, type SketchEntry, type SketchPublicState } from '../../../shared/types/sketch.js';

type Round = Pick<SketchPublicState, 'step' | 'playerIds'>;

export const isOwnSentence = ({ step, playerIds }: Round) => step === 1 && drawsOwnSentence(playerIds.length);

export const T = {
  // Rounds
  step: (n: number, all: number) => ({ zh: `第 ${n} / ${all} 步`, en: `Step ${n} of ${all}` }),
  kinds: {
    prompt: { zh: '写', en: 'Write' },
    draw: { zh: '画', en: 'Draw' },
    guess: { zh: '猜', en: 'Guess' },
  },
  tableDoes: (round: Round): LocalizedText =>
    isOwnSentence(round)
      ? { zh: '每人先画自己写的那句话', en: 'Everyone draws their own sentence first' }
      : {
          prompt: { zh: '每人写一句话', en: 'Everyone writes a sentence' },
          draw: { zh: '把拿到的那句话画出来', en: 'Everyone draws the sentence they got' },
          guess: { zh: '看图猜原来那句话', en: 'Everyone guesses what the drawing says' },
        }[kindOfStep(round.step)],
  done: (n: number, all: number) => ({ zh: `${n} / ${all} 交了`, en: `${n} of ${all} done` }),
  writing: { zh: '写一句画得出来的话', en: 'Write a sentence that is fun to draw' },
  orPickCard: { zh: '或者选一张题卡', en: 'Or pick a card' },
  otherCards: { zh: '换三张', en: 'New cards' },
  sentenceHint: { zh: '谁，在哪里，做什么？', en: 'Who is doing what, and where?' },
  handIn: { zh: '交出去', en: 'Hand it in' },
  sending: { zh: '正在交…', en: 'Sending…' },
  draw: { zh: '画：', en: 'Draw: ' },
  drawOwn: { zh: '画你自己的：', en: 'Draw your own: ' },
  whatIsIt: { zh: '这画的到底是什么？！', en: 'What on earth is this?' },
  guessHint: { zh: '用一句话写下来', en: 'Put it into one sentence' },
  toGuess: { zh: '要猜的画', en: 'The drawing to guess' },
  notSent: { zh: '没交上去，你的内容还在，再点一次', en: 'It did not go through. Nothing is lost, tap again' },
  blankPage: { zh: '画纸还是空的，就这样交？', en: 'The page is still empty. Hand it in?' },
  keepDrawing: { zh: '继续画', en: 'Keep drawing' },
  handInBlank: { zh: '交白卷', en: 'Hand in blank' },
  handedIn: (missing: number) => ({
    zh: missing ? `交了，还差 ${missing} 个人` : '交了',
    en: missing ? `Handed in. Waiting for ${missing} more` : 'Handed in',
  }),
  waitingFor: (missing: number) => ({ zh: `还差 ${missing} 个人`, en: `Waiting for ${missing} more` }),
  yourWork: { zh: '你交的', en: 'What you handed in' },
  change: { zh: '改一改', en: 'Change it' },
  moreTime: { zh: '再加 30 秒', en: '30 more seconds' },

  // Drawing tools
  tools: {
    pen: { zh: '画笔', en: 'Pen' },
    eraser: { zh: '橡皮', en: 'Eraser' },
    fill: { zh: '填色', en: 'Fill' },
    line: { zh: '直线', en: 'Line' },
    rect: { zh: '方框', en: 'Box' },
    oval: { zh: '圆圈', en: 'Circle' },
  },
  shapes: { zh: '图形', en: 'Shapes' },
  size: { zh: '粗细', en: 'Thickness' },
  colour: { zh: '颜色', en: 'Colour' },
  undo: { zh: '撤销', en: 'Undo' },
  redo: { zh: '重做', en: 'Redo' },
  clear: { zh: '清空', en: 'Clear' },
  canvas: { zh: '画纸', en: 'Drawing paper' },

  // Exhibition
  album: (name: string) => ({ zh: `${name} 的画册`, en: `${name}'s album` }),
  albumOf: (n: number, all: number) => ({ zh: `第 ${n} / ${all} 本`, en: `Album ${n} of ${all}` }),
  by: (kind: SketchEntry['kind'], name: string): LocalizedText =>
    ({
      prompt: { zh: `${name} 写的是`, en: `${name} wrote` },
      draw: { zh: `${name} 画成了这样`, en: `${name} drew this` },
      guess: { zh: `${name} 猜的是`, en: `${name} saw` },
    })[kind],
  standIn: (entry: SketchEntry, name: string): LocalizedText | null => {
    if (!entry.standIn) return null;
    if (entry.standIn === 'ai') return { zh: `AI 替 ${name} 完成`, en: `The AI played for ${name}` };
    if (entry.kind === 'prompt') return { zh: `${name} 没来得及写，用了题卡`, en: `${name} ran out of time, so a card was used` };
    if (entry.kind === 'draw') return { zh: `${name} 没来得及画，AI 代画`, en: `${name} ran out of time, so the AI drew` };
    return entry.text
      ? { zh: `${name} 没来得及猜，上一句传了下去`, en: `${name} ran out of time, so the sentence was passed on` }
      : { zh: `${name} 没来得及猜`, en: `${name} ran out of time` };
  },
  noGuess: { zh: '（没来得及猜）', en: '(no guess in time)' },
  fromTo: { zh: '从头到尾', en: 'From first to last' },
  first: { zh: '一开始', en: 'It began as' },
  last: { zh: '最后变成', en: 'It ended as' },
  leads: (name: string) => ({ zh: `${name} 正在展示`, en: `${name} is presenting` }),
  runsAlone: { zh: '自动播放中', en: 'Playing by itself' },
  youLead: { zh: '你的画册上台了，由你翻页', en: 'Your album is on. You turn the pages' },
  hostLeads: (name: string) => ({ zh: `${name} 翻页，你也可以`, en: `${name} turns the pages, and so can you` }),
  nextPage: { zh: '下一页', en: 'Next page' },
  comparePage: { zh: '首尾对比', en: 'First and last' },
  nextAlbum: { zh: '下一本', en: 'Next album' },
  toVote: { zh: '去投票', en: 'On to the vote' },
  previousPage: { zh: '上一页', en: 'Previous page' },
  autoPlay: { zh: '自动', en: 'Auto' },
  save: { zh: '存成长图', en: 'Save as a picture' },
  saveHint: { zh: '长按图片保存到相册', en: 'Press and hold the picture to save it' },
  download: { zh: '下载', en: 'Download' },

  // Vote
  voteNow: { zh: '拿起手机投票', en: 'Vote on your phone' },
  voteHow: { zh: '选出最爆笑的画册，再点一幅最喜欢的画', en: 'Choose the funniest album and tap your favourite drawing' },
  funniest: { zh: '选这本', en: 'Funniest' },
  yourAlbum: { zh: '你的画册', en: 'Your album' },
  yourDrawing: { zh: '你画的', en: 'Yours' },
  castVote: { zh: '投票', en: 'Vote' },
  castHalf: { album: { zh: '只投画册', en: 'Vote for the album only' }, drawing: { zh: '只投这幅画', en: 'Vote for the drawing only' } },
  abstain: { zh: '都不投', en: 'Vote for nothing' },
  voted: (missing: number) => ({
    zh: missing ? `投好了，还差 ${missing} 个人` : '投好了',
    en: missing ? `Voted. Waiting for ${missing} more` : 'Voted',
  }),
  voteAgain: { zh: '改投', en: 'Change my vote' },
  votesIn: (n: number, all: number) => ({ zh: `${n} / ${all} 投好了`, en: `${n} of ${all} have voted` }),

  // The end
  results: { zh: '投票结果', en: 'The vote' },
  manyWinners: { zh: '平票，上榜的都得分', en: 'A tie: everyone here scores' },
  bestDrawing: { zh: '今日灵魂画作', en: 'Drawing of the day' },
  bestAlbum: { zh: '最爆笑画册', en: 'Funniest album' },
  nobodyVoted: { zh: '没有人投票，这局不计分', en: 'Nobody voted, so there are no points' },
  noneChosen: { zh: '没有人投', en: 'No votes' },
  votes: (n: number) => ({ zh: `${n} 票`, en: n === 1 ? '1 vote' : `${n} votes` }),
  allAlbums: { zh: '所有画册', en: 'All albums' },
  onTv: { zh: '放到大屏', en: 'Show on TV' },
  offTv: { zh: '大屏回到结果', en: 'Back to the vote on TV' },
};
