import type { LocalizedText } from '../../../shared/types/common.js';
import type { DiceBid, LiarsdicePublicState } from '../../../shared/types/liarsdice.js';
import { youFinished } from '../../ui/results.js';

const FACE_NAMES = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

const facesEn = (count: number, face: number) =>
  `${FACE_NAMES[face]}${count === 1 ? '' : face === 6 ? 'es' : 's'}`;

const dice = (n: number): LocalizedText => ({ zh: `${n} 颗骰子`, en: n === 1 ? '1 die' : `${n} dice` });

export const bidText = ({ count, face }: DiceBid): LocalizedText => ({
  zh: `${count} 个 ${face}`,
  en: `${count} ${facesEn(count, face)}`,
});

/** What losing this round costs. */
export function stakesText(pub: LiarsdicePublicState): LocalizedText {
  if (pub.round >= pub.suddenDeathFrom) {
    return { zh: '决胜轮：谁输谁出局', en: 'Sudden death: lose and you are out' };
  }
  return pub.doubleLoss
    ? { zh: '输家丢 1 颗，差 2 个或更多丢 2 颗', en: 'Loser drops 1 die, 2 if off by 2 or more' }
    : { zh: '输家丢 1 颗', en: 'Loser drops 1 die' };
}

/** A rule of thumb for people who have never played. */
export function averageText(pub: LiarsdicePublicState): LocalizedText {
  const n = Math.max(1, Math.round(pub.totalDice / (pub.onesWild ? 3 : 6)));
  return pub.onesWild
    ? { zh: `2–6 点平均各约 ${n} 个`, en: `Expect about ${n} of each (2–6)` }
    : { zh: `每种点数平均约 ${n} 个`, en: `Expect about ${n} of each` };
}

/** Whether ones still count as every face, and if not, why. */
export function wildText(pub: LiarsdicePublicState): LocalizedText {
  if (pub.onesWild) return { zh: '1 点万能', en: 'Ones are wild' };
  return pub.wildOnes
    ? { zh: '有人叫了 1，这轮 1 不再万能', en: 'Ones were bid: not wild this round' }
    : { zh: '1 点不万能', en: 'Ones are not wild' };
}

export const T = {
  round: (n: number) => ({ zh: `第 ${n} 轮`, en: `Round ${n}` }),
  onTable: (n: number) => ({ zh: `全场 ${dice(n).zh}`, en: `${dice(n).en} on the table` }),
  diceLeft: (n: number) => ({ zh: `${n} 颗`, en: dice(n).en }),
  youHave: (n: number) => ({ zh: `你还有 ${dice(n).zh}`, en: `You have ${dice(n).en} left` }),
  out: { zh: '出局', en: 'Out' },
  you: { zh: '你', en: 'You' },

  shakeNow: { zh: '摇一摇你的骰盅', en: 'Shake your cup' },
  shake: { zh: '摇骰子', en: 'Shake' },
  tapCup: { zh: '点骰盅，摇一摇', en: 'Tap the cup to shake' },
  waitShake: (done: number, all: number) => ({
    zh: `摇好了，等其他人（${done}/${all}）`,
    en: `Done. Waiting for the others (${done}/${all})`,
  }),
  tableShakes: (done: number, all: number) => ({
    zh: `大家在摇骰子（${done}/${all}）`,
    en: `Everyone is shaking (${done}/${all})`,
  }),
  everybodyShakes: { zh: '摇骰子，只看自己的', en: 'Shake, and look only at your own' },
  shaken: (done: number, all: number) => ({ zh: `${done} / ${all} 摇好了`, en: `${done} of ${all} ready` }),
  willStart: (name: string) => ({ zh: `这一轮 ${name} 先叫`, en: `${name} starts this round` }),

  yourFirst: { zh: '你先叫：全场至少有几个几？', en: 'You start: pick a count and a face' },
  yourTurn: { zh: '轮到你：加，还是开？', en: 'Your turn: raise or call?' },
  first: (name: string) => ({ zh: `${name} 先叫`, en: `${name} starts` }),
  turn: (name: string) => ({ zh: `轮到 ${name}：加，还是开？`, en: `${name}: raise or call?` }),
  waitFor: (name: string) => ({ zh: `等 ${name}`, en: `Waiting for ${name}` }),
  noBid: { zh: '还没有人叫数', en: 'No bid yet' },
  opening: (n: number) => ({ zh: `第一次至少叫 ${n} 个`, en: `The first bid is at least ${n}` }),
  bidBy: (name: string) => ({ zh: `${name} 叫了`, en: `${name} bids` }),
  makeBid: (bid: DiceBid) => ({ zh: `叫 ${bidText(bid).zh}`, en: `Bid ${bidText(bid).en}` }),
  fewer: { zh: '少叫一个', en: 'One fewer' },
  more: { zh: '多叫一个', en: 'One more' },
  unit: { zh: '个', en: '×' },
  call: { zh: '开！', en: 'Call' },
  confirmCall: { zh: '确定开？', en: 'Sure?' },
  mustCall: { zh: '已经叫到顶了，只能开', en: 'Nothing is higher. You have to call.' },
  killsWild: { zh: '叫了 1，这一轮 1 就不再万能', en: 'After this, ones are no longer wild this round' },
  ladder: { zh: '这一轮的叫数', en: 'Bids this round' },
  earlier: (n: number) => ({ zh: `前面还叫过 ${n} 次`, en: `${n} earlier` }),
  timedOut: { zh: '超时', en: 'time out' },
  myDice: { zh: '你的骰子', en: 'Your dice' },
  myMatches: (bid: DiceBid, wild: boolean) => {
    const what = bidText(bid);
    return wild && bid.face !== 1
      ? { zh: `算上万能点，你有 ${what.zh}`, en: `Counting wild ones, you have ${what.en}` }
      : { zh: `你有 ${what.zh}`, en: `You have ${what.en}` };
  },
  outWaitFor: (name: string) => ({ zh: `你已出局，等 ${name}`, en: `You are out. Waiting for ${name}` }),

  called: (caller: string, bidder: string, bid: DiceBid) => ({
    zh: `${caller} 开 ${bidder} 的「${bidText(bid).zh}」`,
    en: `${caller} calls ${bidder}’s ${bidText(bid).en}`,
  }),
  counting: { zh: '掀盅，一起数', en: 'Cups up. Count along.' },
  autoCall: { zh: '超时，自动开', en: 'Time ran out: called automatically' },
  holds: (n: number, bid: DiceBid) => ({
    zh: `一共 ${n} 个 ${bid.face}，没叫多`,
    en: `${bidText({ count: n, face: bid.face }).en}: the bid holds`,
  }),
  tooHigh: (n: number, bid: DiceBid) => ({
    zh: `只有 ${n} 个 ${bid.face}，叫多了`,
    en: `Only ${bidText({ count: n, face: bid.face }).en}: too high`,
  }),
  loses: (name: string, n: number) => ({ zh: `${name} 丢 ${dice(n).zh}`, en: `${name} loses ${dice(n).en}` }),
  youLose: (n: number) => ({ zh: `你丢了 ${dice(n).zh}`, en: `You lose ${dice(n).en}` }),
  goesOut: (name: string) => ({ zh: `${name} 出局`, en: `${name} is out` }),
  youGoOut: { zh: '你出局了', en: 'You are out' },

  winner: (name: string) => ({ zh: `骰王诞生：${name}！`, en: `${name} is the king of dice!` }),
  youWin: { zh: '你就是骰王！', en: 'You are the king of dice!' },
  yourPlace: youFinished,
  results: { zh: '名次', en: 'Final places' },
};
