import type { LocalizedText } from '../../../shared/types/common.js';
import {
  LIFTS_HAND,
  LIFTS_LIMIT,
  LIFTS_MAX_DEALS,
  liftsCheapest,
  liftsDealOf,
  liftsFines,
  liftsTarget,
  liftsTotal,
  liftsTurnOf,
  type LiftsPublicState,
  type LiftsStep,
} from '../../../shared/types/lifts.js';
import { ordinal, youFinished } from '../../ui/results.js';
import type { Boarding } from './useBoarding.js';

/** Letters, because everything else in this game is a number. */
export const LIFT_NAMES = ['A', 'B', 'C', 'D'];

const fines = (n: number): LocalizedText => ({ zh: `${n} 张罚单`, en: n === 1 ? '1 fine' : `${n} fines` });
const lift = (i: number): LocalizedText => ({ zh: `${LIFT_NAMES[i]} 梯`, en: `lift ${LIFT_NAMES[i]}` });

/** Where the match stands: which deal, which card. */
export function progressText(pub: LiftsPublicState): LocalizedText {
  const deal = liftsDealOf(pub.round);
  const turn = `${liftsTurnOf(pub.round)}/${LIFTS_HAND}`;
  const of = pub.deals > 1 ? `/${pub.deals}` : '';
  return pub.deals === 1
    ? { zh: `第 ${turn} 张牌`, en: `Card ${turn}` }
    : { zh: `第 ${deal}${of} 轮 · 第 ${turn} 张牌`, en: `Deal ${deal}${of} · Card ${turn}` };
}

export function goalText(pub: LiftsPublicState): LocalizedText {
  return pub.deals > 0
    ? { zh: '罚单最少的人赢', en: 'Fewest fines wins' }
    : {
        zh: `有人满 ${LIFTS_LIMIT} 张罚单就结束，最多 ${LIFTS_MAX_DEALS} 轮`,
        en: `Ends at ${LIFTS_LIMIT} fines, after ${LIFTS_MAX_DEALS} deals at most`,
      };
}

interface Preview {
  /** Null when the card is lower than every lift. */
  lift: number | null;
  outcome: LocalizedText;
  detail: LocalizedText;
}

/** What a card would do if nobody else got in the way. */
export function previewOf(pub: LiftsPublicState, hand: readonly number[], card: number): Preview {
  const target = liftsTarget(pub.lifts, card);
  if (target === null) {
    const costs = liftsFines(pub.lifts[liftsCheapest(pub.lifts)]);
    return {
      lift: null,
      outcome: { zh: '太小了：你要清空一部电梯', en: 'Too low: you empty a lift' },
      detail: { zh: `至少付 ${costs} 张，除非有人出得更小`, en: `At least ${fines(costs).en} if you are lowest` },
    };
  }
  const guests = pub.lifts[target];
  if (guests.length >= pub.liftRoom) {
    const costs = liftsFines(guests);
    return {
      lift: target,
      outcome: { zh: `${lift(target).zh}满了：你付 ${fines(costs).zh}`, en: `${LIFT_NAMES[target]} is full: you pay ${fines(costs).en}` },
      detail: { zh: '除非有人抢先付了', en: 'Unless somebody pays before you' },
    };
  }
  const last = guests[guests.length - 1];
  const known = new Set([...pub.seen, ...hand]);
  const between = Array.from({ length: card - last - 1 }, (_, i) => last + 1 + i).filter((c) => !known.has(c)).length;
  const place = guests.length + 1;
  return {
    lift: target,
    outcome: {
      zh: `进 ${lift(target).zh}，第 ${place} 个，不用付`,
      en: `Lift ${LIFT_NAMES[target]}, place ${place} of ${pub.liftRoom}: free`,
    },
    detail:
      between <= pub.liftRoom - place
        ? { zh: '中间没几个号码，比较稳', en: 'Few numbers between: quite safe' }
        : {
            zh: `${last} 和 ${card} 之间还有 ${between} 个号码可能抢先`,
            en: between === 1 ? '1 number could get in first' : `${between} numbers could get in first`,
          },
  };
}

/** What is happening in this step. Without a name it is the reader who boards. */
function stepText(step: LiftsStep, stage: Boarding['stage'], name?: string): LocalizedText {
  const cost = fines(liftsFines(step.paid));
  const { zh, en } = lift(step.lift);
  if (stage === 'pay') {
    return name ? { zh: `${name} 付 ${cost.zh}`, en: `${name} pays ${cost.en}` } : { zh: `你付 ${cost.zh}`, en: `You pay ${cost.en}` };
  }
  if (step.kind === 'empty') {
    const late = step.timedOut ? { zh: '超时：', en: 'Time is up: ' } : { zh: '', en: '' };
    return name
      ? { zh: `${late.zh}${name} 清空 ${zh}`, en: `${late.en}${name} empties ${en}` }
      : { zh: `${late.zh}你清空 ${zh}`, en: step.timedOut ? `Time is up: you empty ${en}` : `You empty ${en}` };
  }
  if (stage === 'shake') return { zh: `${zh}超员！`, en: `One too many in ${en}!` };
  const boards = step.kind === 'overload' ? { zh: '挤进', en: 'squeezes into' } : { zh: '进', en: 'takes' };
  return {
    zh: `${name ? `${name} ` : '你'}的 ${step.card} ${boards.zh} ${zh}`,
    en: `${name ? `${name}’s` : 'Your'} ${step.card} ${boards.en} ${en}`,
  };
}

const fewestFines = (pub: LiftsPublicState) => Math.min(...pub.seatOrder.map((id) => liftsTotal(pub.fines, id)));

function leadersText(pub: LiftsPublicState, nameOf: (id: string) => string): LocalizedText {
  const fewest = fewestFines(pub);
  const leaders = pub.seatOrder.filter((id) => liftsTotal(pub.fines, id) === fewest);
  return T.leads(leaders.map(nameOf).join(' · '), fewest);
}

function standingText(pub: LiftsPublicState, me: string): LocalizedText {
  const mine = liftsTotal(pub.fines, me);
  const better = pub.seatOrder.filter((id) => liftsTotal(pub.fines, id) < mine).length;
  return T.youStand(better + 1, mine);
}

/** For a player between two deals: how far away the first place is. */
export function gapText(pub: LiftsPublicState, me: string): LocalizedText {
  const gap = liftsTotal(pub.fines, me) - fewestFines(pub);
  return gap === 0 ? T.goalAgain : T.behind(gap);
}

/** The one thing that is happening now. `me` is left out on the TV and for spectators. */
export function headlineOf(
  pub: LiftsPublicState,
  { current, stage, turnedUp }: Boarding,
  nameOf: (id: string) => string,
  me?: string,
): LocalizedText {
  switch (pub.phase) {
    case 'choose': {
      const late = pub.seatOrder.filter((id) => !pub.chosenIds.includes(id));
      return pub.chosenIds.length > 0 && late.length <= 2 ? T.waitingFor(late.map(nameOf).join(' · ')) : T.tvChoose;
    }
    case 'pick_lift': {
      const { playerId, card } = pub.played[0];
      if (playerId === me) return T.youEmpty(card);
      return turnedUp === 0 ? T.turningUp : T.tooLow(nameOf(playerId), card);
    }
    case 'boarding': {
      if (current) return stepText(current, stage, current.playerId === me ? undefined : nameOf(current.playerId));
      const mine = pub.played.find((p) => p.playerId === me);
      if (mine?.timedOut) return T.pickedForYou(mine.card);
      return liftsTurnOf(pub.round) === LIFTS_HAND ? T.lastCard : T.turningUp;
    }
    case 'deal_over':
      return me === undefined ? leadersText(pub, nameOf) : standingText(pub, me);
    case 'game_over': {
      const winners = (pub.rankings ?? []).filter((r) => r.place === 1).map((r) => r.playerId);
      const mine = pub.rankings?.find((r) => r.playerId === me);
      if (mine) return mine.place === 1 ? T.youWin : T.yourPlace(mine.place);
      return winners.length === 1 ? T.winner(nameOf(winners[0])) : T.winners(winners.map(nameOf).join(' · '));
    }
  }
}

export const T = {
  lift: (i: number) => ({ zh: lift(i).zh, en: `Lift ${LIFT_NAMES[i]}` }),
  above: { zh: '大于', en: 'above' },
  full: { zh: '满员', en: 'Full' },
  nextPays: (n: number) => ({ zh: `下一个付 ${n} 张`, en: `Next one pays ${n}` }),
  holds: (n: number) => ({ zh: `每部限载 ${n} 人，超员要付罚单`, en: `Each lift holds ${n}` }),
  sum: { zh: '罚单', en: 'Fines' },
  inside: (n: number, room: number) => ({ zh: `${n}/${room} 人`, en: `${n} of ${room}` }),

  pickCard: { zh: '选一张牌，大家一起翻开', en: 'Pick a card to play' },
  pickCardWhy: { zh: '谁挤进满员的电梯，谁付里面的罚单', en: 'A full lift makes you pay its fines' },
  play: (card: number) => ({ zh: `出 ${card}`, en: `Play ${card}` }),
  change: (card: number) => ({ zh: `换成 ${card}`, en: `Change to ${card}` }),
  noCard: { zh: '先点一张牌', en: 'Tap a card first' },
  chosen: (card: number) => ({ zh: `已出 ${card}`, en: `${card} is played` }),
  waitChoice: (n: number) => ({ zh: `等另外 ${n} 人，现在还能换`, en: `${n} still choosing. You can change.` }),
  waitChoiceOf: (name: string) => ({ zh: `就等 ${name} 了，现在还能换`, en: `Waiting for ${name}. You can change.` }),
  waitingFor: (names: string) => ({ zh: `就等 ${names} 了`, en: `Waiting for ${names}` }),
  tableChooses: (done: number, all: number) => ({ zh: `大家在选牌（${done}/${all}）`, en: `Everyone is choosing (${done}/${all})` }),
  tvChoose: { zh: '每人选一张牌，一起翻开', en: 'Everyone picks a card' },
  turningUp: { zh: '翻牌！', en: 'Cards up!' },
  lastCard: { zh: '最后一张，没得选了', en: 'Last card, no choice' },
  yourCards: { zh: '你剩下的牌', en: 'Your other cards' },
  timedOut: { zh: '超时代出', en: 'Timed out' },
  pickedForYou: (card: number) => ({ zh: `时间到，替你出了 ${card}`, en: `Time is up: ${card} was played for you` }),

  tooLow: (name: string, card: number) => ({
    zh: `${name} 的 ${card} 哪部都进不去，要清空一部`,
    en: `${name}’s ${card} must empty a lift`,
  }),
  youEmpty: (card: number) => ({ zh: `${card} 太小：选一部电梯清空`, en: `${card} is too low: empty a lift` }),
  youEmptyWhy: { zh: '付里面所有人的罚单，你的牌进去', en: 'You pay its fines and move in' },
  pay: (n: number) => ({ zh: `付 ${n} 张？`, en: `Pay ${n}?` }),

  leads: (names: string, n: number) => ({ zh: `目前最少：${names}，${fines(n).zh}`, en: `Fewest so far: ${names}, ${fines(n).en}` }),
  youStand: (place: number, n: number) => ({
    zh: `你目前第 ${place} 名，${fines(n).zh}`,
    en: `You are ${ordinal(place)} with ${fines(n).en}`,
  }),
  behind: (n: number) => ({ zh: `比最少的人多 ${n} 张`, en: `${n} more than the leader` }),
  goalAgain: { zh: '罚单最少的人赢，保持住', en: 'The fewest fines win. Keep it up' },
  continue: { zh: '下一轮', en: 'Next deal' },
  waitContinue: (n: number) => ({ zh: `等 ${n} 人看完`, en: `Waiting for ${n} more` }),
  thisDeal: { zh: '这一轮', en: 'This deal' },
  standings: { zh: '罚单排名', en: 'Fines so far' },

  winner: (name: string) => ({ zh: `${name} 罚单最少，赢了！`, en: `${name} wins with the fewest fines!` }),
  winners: (names: string) => ({ zh: `${names} 并列第一！`, en: `${names} share first place!` }),
  youWin: { zh: '你罚单最少，赢了！', en: 'Fewest fines: you win!' },
  yourPlace: youFinished,
  results: { zh: '最终名次', en: 'Final places' },
  worstRide: { zh: '最贵的一趟', en: 'The priciest ride' },
  worstRideBy: (name: string, card: number, n: number) => ({
    zh: `${name} 用 ${card} 付了 ${fines(n).zh}`,
    en: `${name}’s ${card} cost ${fines(n).en}`,
  }),
};
