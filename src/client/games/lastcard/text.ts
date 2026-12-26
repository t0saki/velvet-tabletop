import type { LocalizedText } from '../../../shared/types/common.js';
import {
  lastcardFace,
  type LastcardCard,
  type LastcardColor,
  type LastcardEvent,
  type LastcardPublicState,
} from '../../../shared/types/lastcard.js';
import { youFinished } from '../../ui/results.js';

export const COLOR_NAMES: Record<LastcardColor, LocalizedText> = {
  red: { zh: '红', en: 'Red' },
  yellow: { zh: '黄', en: 'Yellow' },
  green: { zh: '绿', en: 'Green' },
  blue: { zh: '蓝', en: 'Blue' },
};

const RANK_NAMES: Record<string, LocalizedText> = {
  skip: { zh: '跳过', en: 'Skip' },
  reverse: { zh: '反转', en: 'Reverse' },
  plus2: { zh: '+2', en: '+2' },
  wild: { zh: '变色', en: 'Wild' },
  plus4: { zh: '变色 +4', en: 'Wild +4' },
};

const rankName = (rank: number | string): LocalizedText =>
  typeof rank === 'number' ? { zh: String(rank), en: String(rank) } : RANK_NAMES[rank];

/** Chinese puts a space before figures, not before words. */
const spaced = (zh: string) => (/^[+\d]/.test(zh) ? ` ${zh}` : zh);

export function cardName(card: LastcardCard): LocalizedText {
  const { color, rank } = lastcardFace(card);
  const name = rankName(rank);
  if (!color) return name;
  const zh = `${COLOR_NAMES[color].zh}${typeof rank === 'number' || rank === 'plus2' ? '' : '色'}${spaced(name.zh)}`;
  return { zh, en: `${COLOR_NAMES[color].en} ${name.en}` };
}

const cards = (n: number): LocalizedText => ({ zh: `${n} 张`, en: n === 1 ? '1 card' : `${n} cards` });

type NameOf = (id: string | null | undefined) => string;

/** One line about what just happened, for phones and for the TV. */
export function eventText(event: LastcardEvent, nameOf: NameOf): LocalizedText {
  const who = nameOf('playerId' in event ? event.playerId : null);
  switch (event.type) {
    case 'play': {
      const name = cardName(event.card);
      const wild = lastcardFace(event.card).color === null;
      const color = COLOR_NAMES[event.color];
      const zh = [`${who} ${event.jumpedIn ? '抢出' : '出了'}${name.zh}${wild ? `，要${color.zh}色` : ''}`];
      const en = [`${who} ${event.jumpedIn ? 'jumps in with' : 'plays'} ${name.en}${wild ? `, wants ${color.en.toLowerCase()}` : ''}`];
      if (event.skippedId) {
        zh.push(`${nameOf(event.skippedId)} 停一轮`);
        en.push(`${nameOf(event.skippedId)} misses a turn`);
      }
      if (event.hit) {
        zh.push(`${nameOf(event.hit.playerId)} 摸了 ${event.hit.count} 张`);
        en.push(`${nameOf(event.hit.playerId)} draws ${event.hit.count}`);
      }
      if (event.swappedWith) {
        zh.push(`和 ${nameOf(event.swappedWith)} 换了牌`);
        en.push(`swaps hands with ${nameOf(event.swappedWith)}`);
      }
      if (event.passedHands) {
        zh.push('所有人的手牌往下传');
        en.push('all hands move on');
      }
      return { zh: zh.join('，'), en: en.join(', ') };
    }
    case 'draw': {
      const late = event.timedOut ? { zh: '（超时）', en: ' (time out)' } : { zh: '', en: '' };
      return { zh: `${who} 摸了 ${event.count} 张${late.zh}`, en: `${who} draws ${event.count}${late.en}` };
    }
    case 'keep':
      return { zh: `${who} 留着没出`, en: `${who} keeps the card` };
    case 'call':
      return { zh: `${who}：只剩一张！`, en: `${who}: last card!` };
    case 'catch':
      return {
        zh: `${who} 抓到 ${nameOf(event.victimId)} 没喊，罚 ${event.count} 张`,
        en: `${who} catches ${nameOf(event.victimId)}: ${event.count} cards`,
      };
    case 'pass':
      return { zh: `${who} 没出`, en: `${who} passes` };
    case 'closed':
      return { zh: '打太久了，牌堆封了，不再摸牌', en: 'The pile is closed: no more drawing' };
  }
}

/** What fits on the pile right now. */
export function wantedText({ top, color, debt }: Pick<LastcardPublicState, 'top' | 'color' | 'debt'>): LocalizedText {
  if (debt) {
    const sign = debt.sign === 'plus2' ? '+2' : '+4';
    return { zh: `只能接 ${sign}`, en: `Only ${sign} fits` };
  }
  const { rank, color: ownColor } = lastcardFace(top);
  const { zh, en } = COLOR_NAMES[color];
  if (ownColor === null) return { zh: `接${zh}色`, en: `Match ${en.toLowerCase()}` };
  const name = rankName(rank);
  return { zh: `接${zh}色，或${spaced(name.zh)}`, en: `Match ${en.toLowerCase()} or ${name.en}` };
}

export const T = {
  deal: (n: number, of: number) =>
    of === 1 ? { zh: '一副定胜负', en: 'One deal decides' } : { zh: `第 ${n} 副，共 ${of} 副`, en: `Deal ${n} of ${of}` },
  fewestWin: { zh: '罚分最少的赢', en: 'Fewest penalty points win' },
  closed: { zh: '已封', en: 'closed' },
  closedStamp: { zh: '牌堆封了！', en: 'Pile closed!' },
  closedRule: { zh: '不再摸牌，出不了就过', en: 'Play or pass, no drawing' },
  penalty: (n: number) => ({ zh: `罚 ${n} 分`, en: `Penalty ${n}` }),
  penaltyShort: (n: number) => ({ zh: `罚 ${n}`, en: `${n} pts` }),
  cards,
  you: { zh: '你', en: 'You' },
  drawPile: { zh: '牌堆', en: 'Draw pile' },
  noAnswer: { zh: '没反应', en: 'No answer' },

  starts: (name: string) => ({ zh: `${name} 先出`, en: `${name} starts` }),
  youStart: { zh: '你先出，先看看手牌', en: 'You start. Look at your cards' },
  lookAtCards: (name: string) => ({ zh: `先看看手牌，${name} 先出`, en: `Look at your cards. ${name} starts` }),
  turn: (name: string) => ({ zh: `轮到 ${name}`, en: `${name}’s turn` }),
  waitFor: (name: string) => ({ zh: `等 ${name} 出牌`, en: `Waiting for ${name}` }),
  mustAnswer: (name: string, sign: string, n: number) => ({
    zh: `${name}：再加一张 ${sign}，还是摸 ${n} 张？`,
    en: `${name}: another ${sign}, or draw ${n}?`,
  }),
  mayPlayDrawn: (name: string) => ({ zh: `${name} 摸到能出的牌了`, en: `${name} drew a card that fits` }),
  silent: (name: string) => ({ zh: `${name} 只剩一张，还没说！`, en: `${name} has one card and said nothing!` }),

  pickCard: { zh: '轮到你：点一张亮着的牌', en: 'Your turn: tap a bright card' },
  tapAgain: { zh: '再点一下这张牌，或按「出牌」', en: 'Tap it again, or press Play' },
  nothingFits: { zh: '没有能出的，摸一张吧', en: 'Nothing fits. Draw a card' },
  notThisOne: (wanted: LocalizedText) => ({ zh: `这张出不了，要${wanted.zh}`, en: `Does not fit. ${wanted.en}` }),
  chooseColor: { zh: '点一个颜色，牌就打出去', en: 'Tap a colour to play the card' },
  chooseSwap: { zh: '出 7，跟谁换手牌？', en: 'Swap hands with whom?' },
  answerDebt: (sign: string, n: number) => ({ zh: `接一张 ${sign} 就躲过，不然摸 ${n} 张`, en: `Pass it on with a ${sign}, or draw ${n}` }),
  takeDebt: (n: number) => ({ zh: `接不了，摸 ${n} 张，停一轮`, en: `Draw ${n} and miss a turn` }),
  drawnFits: { zh: '摸到的这张能出，出吗？', en: 'You drew this card. Play it?' },
  sayItNow: { zh: '快喊，别让人抓到！', en: 'Say it, or get caught!' },
  jumpNow: { zh: '你有一模一样的牌，抢！', en: 'You hold the same card. Jump in!' },

  play: { zh: '出牌', en: 'Play' },
  playThis: (card: LocalizedText) => ({ zh: `出${card.zh}`, en: `Play ${card.en}` }),
  playAndWin: { zh: '出最后一张', en: 'Play your last card' },
  jump: { zh: '抢出这张', en: 'Jump in' },
  drawOne: { zh: '摸一张', en: 'Draw one' },
  drawMany: (n: number) => ({ zh: `摸 ${n} 张`, en: `Draw ${n}` }),
  keep: { zh: '留着', en: 'Keep it' },
  pass: { zh: '过', en: 'Pass' },
  mustPass: { zh: '没有能出的，只能过', en: 'Nothing fits. Pass' },
  playAndCall: { zh: '出牌，喊只剩一张', en: 'Play and call' },
  callToggle: { zh: '出牌时一起喊「只剩一张」', en: 'Say “last card” with this play' },
  call: { zh: '只剩一张！', en: 'Last card!' },
  catchHim: (name: string) => ({ zh: `抓！${name} 没喊`, en: `Catch ${name}!` }),
  caughtStamp: { zh: '抓到了！', en: 'Caught!' },
  missesTurn: { zh: '停一轮', en: 'Skipped' },
  turnsRound: { zh: '反转', en: 'Reverse' },
  handsSwap: { zh: '换牌', en: 'Swap' },
  handsPass: { zh: '手牌往下传', en: 'Hands move on' },
  jumped: { zh: '抢！', en: 'Jump in!' },
  upNext: { zh: '接下来', en: 'Up next' },
  justDrawn: { zh: '新', en: 'New' },
  backButton: { zh: '我回来了', en: 'I am back' },
  back: { zh: '你没反应，每手只等几秒', en: 'You did not answer, so your turns are short' },
  myHand: { zh: '你的手牌', en: 'Your cards' },

  outOfCards: { zh: '出完了', en: 'Out of cards' },
  wentOut: (name: string) => ({ zh: `${name} 出完了！`, en: `${name} is out of cards!` }),
  youWentOut: { zh: '你出完了！', en: 'You are out of cards!' },
  stuck: { zh: '没人能出了，大家数牌', en: 'Nobody can play. Everybody counts' },
  scale: { zh: '数字按点数，符号 20，变色 50', en: 'Numbers face value, signs 20, wilds 50' },
  drewFirst: (n: number) => ({ zh: `先摸了 ${n} 张`, en: `drew ${n} first` }),
  leads: { zh: '领先', en: 'In the lead' },
  startsNext: { zh: '下一副先出', en: 'Starts next' },
  soFar: (n: number) => ({ zh: `累计 ${n}`, en: `Total ${n}` }),
  nextDeal: { zh: '下一副', en: 'Next deal' },
  toResult: { zh: '看结果', en: 'Final result' },
  waitReady: (n: number) => ({ zh: `等其他人（还有 ${n} 位）`, en: `Waiting for ${n} more` }),

  winner: (name: string) => ({ zh: `${name} 赢了！`, en: `${name} wins!` }),
  winners: (names: string) => ({ zh: `${names} 并列第一！`, en: `${names} share first place!` }),
  youWin: { zh: '你赢了！', en: 'You win!' },
  yourPlace: youFinished,
  results: { zh: '最后结果', en: 'Final result' },
  worstHit: (name: string, n: number) => ({ zh: `${name} 一口气摸了 ${n} 张`, en: `${name} drew ${n} cards in one go` }),
  bestCatcher: (name: string, n: number) => ({ zh: `${name} 抓到 ${n} 次忘喊`, en: `${name} caught ${n} forgotten ${n === 1 ? 'call' : 'calls'}` }),
};
