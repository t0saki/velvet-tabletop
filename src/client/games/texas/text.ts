import type { LocalizedText } from '../../../shared/types/common.js';
import type {
  TexasMove,
  TexasPlayerPublic,
  TexasPotResult,
  TexasPublicState,
  TexasRanking,
} from '../../../shared/types/texas.js';
import { youFinished } from '../../ui/results.js';

export const chips = (n: number) => n.toLocaleString('en-US');
export const signed = (n: number) => (n > 0 ? `+${chips(n)}` : n < 0 ? `−${chips(-n)}` : '0');

const MOVES: Record<TexasMove['kind'], LocalizedText> = {
  small_blind: { zh: '小盲', en: 'Small blind' },
  big_blind: { zh: '大盲', en: 'Big blind' },
  check: { zh: '过牌', en: 'Check' },
  call: { zh: '跟注', en: 'Call' },
  bet: { zh: '下注', en: 'Bet' },
  raise: { zh: '加注到', en: 'Raise to' },
  all_in: { zh: '全下', en: 'All-in' },
  fold: { zh: '弃牌', en: 'Fold' },
};

export function moveText({ kind, amount, timedOut }: TexasMove): LocalizedText {
  const name = MOVES[kind];
  const sum = amount ? ` ${chips(amount)}` : '';
  return {
    zh: `${timedOut ? '超时' : ''}${name.zh}${sum}`,
    en: `${timedOut ? 'Time up: ' : ''}${name.en}${sum}`,
  };
}

/** Several names in a row, the way each language does it. */
export const list = (names: string[]): LocalizedText => ({
  zh: names.join('、'),
  en: names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? ''),
});

/** Up to three names, or how many people it is: a headline has to fit on one line of the TV. */
export const who = (names: string[]): LocalizedText =>
  names.length > 3 ? { zh: `${names.length} 个人`, en: `${names.length} players` } : list(names);

/** What each winner takes home over all pots, biggest first. */
function winnings(results: TexasPotResult[]): Array<[id: string, amount: number]> {
  const won = new Map<string, number>();
  for (const { amount, winnerIds } of results) {
    winnerIds.forEach((id, i) => {
      const share = Math.floor(amount / winnerIds.length) + (i < amount % winnerIds.length ? 1 : 0);
      won.set(id, (won.get(id) ?? 0) + share);
    });
  }
  return [...won].sort((a, b) => b[1] - a[1]);
}

export const T = {
  hand: ({ handNumber, finalHand }: TexasPublicState): LocalizedText => {
    if (finalHand === handNumber) return { zh: '最后一手', en: 'Last hand' };
    return finalHand
      ? { zh: `第 ${handNumber} / ${finalHand} 手`, en: `Hand ${handNumber} of ${finalHand}` }
      : { zh: `第 ${handNumber} 手`, en: `Hand ${handNumber}` };
  },
  blinds: ({ smallBlind, bigBlind }: TexasPublicState): LocalizedText => ({
    zh: `盲注 ${chips(smallBlind)}/${chips(bigBlind)}`,
    en: `Blinds ${chips(smallBlind)}/${chips(bigBlind)}`,
  }),
  nextBlinds: ({ nextBlinds: next }: TexasPublicState): LocalizedText | null => {
    if (!next) return null;
    const to = `${chips(next.smallBlind)}/${chips(next.bigBlind)}`;
    return next.inHands === 1
      ? { zh: `下一手涨到 ${to}`, en: `${to} from the next hand` }
      : { zh: `${next.inHands} 手后涨到 ${to}`, en: `${to} in ${next.inHands} hands` };
  },
  pot: { zh: '底池', en: 'Pot' },
  potName: (i: number): LocalizedText =>
    i === 0 ? { zh: '主池', en: 'Main pot' } : { zh: `边池 ${i}`, en: `Side pot ${i}` },
  sidePots: (n: number): LocalizedText => ({ zh: `${n} 个边池共`, en: `${n} side pots` }),
  cards: { zh: '牌型大小', en: 'Hand ranks' },
  you: { zh: '你', en: 'You' },
  dealer: { zh: '庄', en: 'D' },

  yourTurn: (toCall: number, allIn: boolean): LocalizedText =>
    toCall === 0
      ? { zh: '轮到你：可以免费过牌', en: 'Your turn: checking is free' }
      : allIn
        ? { zh: '轮到你：全下跟注，还是弃牌？', en: 'Your turn: call all-in, or fold?' }
        : { zh: `轮到你：跟 ${chips(toCall)}，还是弃牌？`, en: `Your turn: call ${chips(toCall)}, or fold?` },
  turnOf: (name: string, toCall: number): LocalizedText =>
    toCall === 0
      ? { zh: `轮到 ${name}：过牌或下注`, en: `${name}: check or bet` }
      : { zh: `轮到 ${name}：要跟 ${chips(toCall)}`, en: `${name}: ${chips(toCall)} to call` },
  waitFor: (name: string): LocalizedText => ({ zh: `等 ${name}`, en: `Waiting for ${name}` }),
  folded: (name: string): LocalizedText => ({ zh: `你弃牌了，轮到 ${name}`, en: `You folded. ${name} to act.` }),
  youAllIn: (name: string): LocalizedText => ({ zh: `你全下了，轮到 ${name}`, en: `You are all-in. ${name} to act.` }),
  nextHand: (name: string): LocalizedText => ({
    zh: `下一手你就上桌，轮到 ${name}`,
    en: `You are in from the next hand. ${name} to act.`,
  }),
  youAreOut: (name: string): LocalizedText => ({ zh: `你的筹码输光了，轮到 ${name}`, en: `You are out of chips. ${name} to act.` }),
  runout: { zh: '全下！翻完公共牌见分晓', en: 'All-in! The board decides' },
  handsUp: { zh: '亮牌，比大小', en: 'Showdown!' },

  fold: MOVES.fold,
  check: MOVES.check,
  call: (n: number): LocalizedText => ({ zh: `跟注 ${chips(n)}`, en: `Call ${chips(n)}` }),
  callAllIn: (n: number): LocalizedText => ({ zh: `全下跟注 ${chips(n)}`, en: `Call all-in ${chips(n)}` }),
  bet: MOVES.bet,
  raise: { zh: '加注', en: 'Raise' },
  betTo: (n: number): LocalizedText => ({ zh: `下注 ${chips(n)}`, en: `Bet ${chips(n)}` }),
  raiseTo: (n: number): LocalizedText => ({ zh: `加注到 ${chips(n)}`, en: `Raise to ${chips(n)}` }),
  allIn: MOVES.all_in,
  allInFor: (n: number): LocalizedText => ({ zh: `全下 ${chips(n)}`, en: `All-in ${chips(n)}` }),
  sureAllIn: { zh: '确定全下？', en: 'All-in, sure?' },
  goBack: { zh: '返回', en: 'Back' },
  minimum: { zh: '最小', en: 'Min' },
  halfPot: { zh: '半池', en: '½ pot' },
  fullPot: { zh: '一池', en: 'Pot' },
  less: { zh: '少一点', en: 'Less' },
  more: { zh: '多一点', en: 'More' },
  amount: { zh: '金额', en: 'Amount' },

  planCheckFold: { zh: '过牌 / 弃牌', en: 'Check / fold' },
  planCallAny: { zh: '跟任何注', en: 'Call any' },
  planHint: { zh: '可以提前选，轮到你时自动执行', en: 'Choose now, it happens on your turn' },
  away: { zh: '你刚才超时了，现在每次只有 6 秒', en: 'You ran out of time, so your turns are 6 seconds now' },
  back: { zh: '我回来了', en: 'I am back' },
  isAway: { zh: '走开了', en: 'Away' },

  won: (results: TexasPotResult[], nameOf: (id: string) => string): LocalizedText => {
    const all = winnings(results);
    const names = who(all.map(([id]) => nameOf(id)));
    if (results.length === 1 && all.length > 1) {
      const n = chips(results[0].amount);
      return { zh: `${names.zh} 平分 ${n}`, en: `${names.en} split ${n}` };
    }
    // The amounts are listed pot by pot right below.
    if (all.length > 2) return { zh: `${names.zh} 分走了各个底池`, en: `${names.en} win the pots` };
    return {
      zh: all.map(([id, n]) => `${nameOf(id)} 赢下 ${chips(n)}`).join('，'),
      en: all.map(([id, n]) => `${nameOf(id)} wins ${chips(n)}`).join(', '),
    };
  },
  allFolded: { zh: '其他人都弃牌了', en: 'Everybody else folded' },
  goOn: (ready: number, all: number): LocalizedText => ({
    zh: all > 1 ? `继续（${ready}/${all}）` : '继续',
    en: all > 1 ? `Continue (${ready}/${all})` : 'Continue',
  }),
  isReady: { zh: '等其他人看完', en: 'Waiting for the others' },
  show: { zh: '亮出我的牌', en: 'Show my cards' },
  sureShow: { zh: '给大家看？', en: 'Show everyone?' },

  rebuyAsk: { zh: '筹码输光了，再买一份吗？', en: 'Out of chips. Buy in again?' },
  rebuy: (n: number): LocalizedText => ({ zh: `买入 ${chips(n)}`, en: `Buy in ${chips(n)}` }),
  sitOut: { zh: '先不买', en: 'Not now' },
  rebuyLater: (n: number): LocalizedText => ({
    zh: `买入 ${chips(n)}，下一手上桌`,
    en: `Buy in ${chips(n)} for the next hand`,
  }),
  waitRebuy: (names: string[]): LocalizedText => ({
    zh: `等 ${who(names).zh} 决定要不要买入`,
    en: `${who(names).en}: buy in again?`,
  }),
  out: { zh: '出局', en: 'Out' },
  joinsNext: { zh: '下一手上桌', en: 'Next hand' },
  noChips: { zh: '没筹码了', en: 'No chips' },

  myChips: (n: number, bet: number): LocalizedText => ({
    zh: `筹码 ${chips(n)}${bet ? ` · 已下 ${chips(bet)}` : ''}`,
    en: `${chips(n)} chips${bet ? ` · ${chips(bet)} bet` : ''}`,
  }),
  myCards: { zh: '你的底牌', en: 'Your cards' },
  settleAfter: { zh: '打完这一手就结算', en: 'Make this the last hand' },
  settleNow: { zh: '不打了，直接结算', en: 'Stop here and settle' },
  sureSettle: { zh: '确定结算？', en: 'End the session?' },
  settleUndo: { zh: '取消，继续打下去', en: 'Undo, keep playing' },

  champion: (name: string): LocalizedText => ({ zh: `本场大赢家：${name}！`, en: `${name} takes the table!` }),
  champions: (names: string[]): LocalizedText => ({
    zh: `${who(names).zh} 并列第一`,
    en: `${who(names).en} share first place`,
  }),
  standings: { zh: '最后结果', en: 'Final result' },
  yourPlace: ({ place, net }: TexasRanking): LocalizedText => ({
    zh: `${youFinished(place).zh}，${net === 0 ? '不赢不输' : net > 0 ? `赢了 ${chips(net)}` : `输了 ${chips(-net)}`}`,
    en: `${youFinished(place).en}, ${net === 0 ? 'even' : net > 0 ? `up ${chips(net)}` : `down ${chips(-net)}`}`,
  }),
  story: (r: TexasRanking): LocalizedText => {
    const zh = [`赢了 ${r.handsWon} 手`];
    const en = [`${r.handsWon} ${r.handsWon === 1 ? 'hand' : 'hands'} won`];
    if (r.biggestPot) {
      zh.push(`最大一池 ${chips(r.biggestPot)}`);
      en.push(`biggest pot ${chips(r.biggestPot)}`);
    }
    if (r.rebuys) {
      zh.push(`多买入 ${r.rebuys} 次`);
      en.push(`${r.rebuys} extra ${r.rebuys === 1 ? 'buy-in' : 'buy-ins'}`);
    }
    if (r.bustedAtHand) {
      zh.push(`第 ${r.bustedAtHand} 手出局`);
      en.push(`out in hand ${r.bustedAtHand}`);
    }
    return { zh: zh.join(' · '), en: en.join(' · ') };
  },
};

/** The hands have been compared and are still on the table. */
export const isCompared = (p: TexasPlayerPublic, pub: TexasPublicState) => Boolean(pub.results && p.handName);

/** What a seat did or is, in a few words. */
export function seatNote(p: TexasPlayerPublic, pub: TexasPublicState): LocalizedText | null {
  if (!p.dealtIn) return p.chips > 0 ? T.joinsNext : p.canRebuy ? T.noChips : T.out;
  if (isCompared(p, pub)) return p.handName!;
  return p.move ? moveText(p.move) : null;
}
