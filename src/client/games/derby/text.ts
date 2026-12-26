import type { LocalizedText } from '../../../shared/types/common.js';
import {
  DERBY_AWAY_SECONDS,
  DERBY_RACE_PAYS,
  DERBY_SECOND_PAYS,
  DERBY_WRONG_COSTS,
  racePayFor,
  type DerbyBoardSide,
  type DerbyEvent,
  type DerbyMove,
  type DerbyPile,
  type DerbyTortoise,
} from '../../../shared/types/derby.js';
import { youFinished } from '../../ui/results.js';

export type NameOf = (id: string | null | undefined) => string;

export const TORTOISE_NAMES: Record<DerbyTortoise, LocalizedText> = {
  coral: { zh: '红龟', en: 'Coral' },
  mustard: { zh: '黄龟', en: 'Mustard' },
  cobalt: { zh: '蓝龟', en: 'Cobalt' },
  olive: { zh: '绿龟', en: 'Olive' },
  ivory: { zh: '白龟', en: 'Ivory' },
};
const N = TORTOISE_NAMES;

export const SIDE_NAMES: Record<DerbyBoardSide, LocalizedText> = {
  spring: { zh: '助跑垫', en: 'Springboard' },
  mud: { zh: '烂泥', en: 'Mud' },
};

export const PILE_NAMES: Record<DerbyPile, LocalizedText> = {
  winner: { zh: '冠军', en: 'Winner' },
  last: { zh: '垫底', en: 'Last' },
};

/** A change with its sign, and a real minus. */
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
export const percent = (share: number) => `${Math.round(share * 100)}%`;

const coinWord = (n: number): LocalizedText => ({ zh: '币', en: n === 1 ? 'coin' : 'coins' });
const coins = (n: number) => `${n} ${coinWord(n).en}`;
const steps = (n: number) => (n === 1 ? '1 space' : `${n} spaces`);
const listZh = (names: DerbyTortoise[]) => names.map((t) => N[t].zh).join('、');
const listEn = (names: DerbyTortoise[]) => names.map((t) => N[t].en).join(' and ').replace(/ and (?=.* and )/g, ', ');

/** What a right bet on this pile can still pay: from the least to the most. */
export function payRange(before: number): LocalizedText {
  const least = racePayFor(before);
  const most = DERBY_RACE_PAYS[0];
  return before === 0
    ? { zh: `押对 +${most}，押错 −${DERBY_WRONG_COSTS}`, en: `Right +${most}, wrong −${DERBY_WRONG_COSTS}` }
    : {
        zh: `前面已有 ${before} 注：押对 +${least} 到 +${most}，押错 −${DERBY_WRONG_COSTS}`,
        en: `${before === 1 ? '1 earlier bet' : `${before} earlier bets`}: right +${least} to +${most}, wrong −${DERBY_WRONG_COSTS}`,
      };
}

const LANDED: Record<DerbyBoardSide, LocalizedText> = {
  spring: { zh: '，踩上助跑垫', en: ', onto a springboard' },
  mud: { zh: '，踩进烂泥', en: ', into mud' },
};

/** The last move of a player in a few words. */
export function eventText(event: DerbyEvent): LocalizedText {
  switch (event.kind) {
    case 'draw': {
      const { tortoise, roll, timedOut, board } = event;
      const landed = board ? LANDED[board.side] : { zh: '', en: '' };
      return {
        zh: `${timedOut ? '超时' : ''}开骰：${N[tortoise].zh}走 ${roll} 步${landed.zh}`,
        en: `${timedOut ? 'ran out of time: ' : 'rolled '}${roll} for ${N[tortoise].en}${landed.en}`,
      };
    }
    case 'slip':
      return { zh: `拿了${N[event.tortoise].zh}的 ${event.value} 币票`, en: `took ${N[event.tortoise].en}’s ${event.value}-coin slip` };
    case 'board':
      return {
        zh: `在第 ${event.space} 格放了${SIDE_NAMES[event.side].zh}`,
        en: `put ${event.side === 'mud' ? 'mud' : 'a springboard'} on space ${event.space}`,
      };
    case 'bet':
      return { zh: `暗押了${PILE_NAMES[event.pile].zh}`, en: `bet in secret on the ${event.pile === 'winner' ? 'winner' : 'last'}` };
  }
}

export const T = {
  leg: (n: number) => ({ zh: `第 ${n} 轮`, en: `Leg ${n}` }),
  diceToCome: (n: number) => ({ zh: `还有 ${n} 颗骰子，开完就结算`, en: `${n === 1 ? '1 die' : `${n} dice`} to come, then slips are paid` }),
  mayFinish: (chance: number) =>
    chance > 0.995
      ? { zh: '这一轮一定冲线', en: 'the race ends in this leg' }
      : { zh: `这一轮有 ${percent(chance)} 机会冲线`, en: `${percent(chance)} chance to finish in this leg` },
  settling: { zh: '结算', en: 'slips are paid' },
  dieShows: (n: number) => ({ zh: `走了 ${n} 步`, en: `Moved ${n}` }),
  dieToCome: { zh: '骰子还没开', en: 'Die still to come' },
  coins: (n: number) => ({ zh: `${n} 币`, en: coins(n) }),
  coinWord,
  you: { zh: '你', en: 'You' },
  finish: { zh: '终点', en: 'Finish' },
  leads: { zh: '领先', en: 'leads' },
  noSlips: { zh: '票已拿完', en: 'none left' },
  lately: { zh: '刚才', en: 'Just now' },
  secretBets: { zh: '终局暗注', en: 'Secret race bets' },
  nobodyYet: { zh: '还没有人押', en: 'nobody yet' },

  lineup: { zh: '乌龟们慢慢爬上赛道', en: 'The tortoises take their places' },
  nobodyOwns: { zh: '乌龟不归任何人，最后币最多的赢', en: 'Nobody owns a tortoise. Most coins win.' },
  champion: { zh: '夺冠', en: 'wins the race' },
  starts: (name: string) => ({ zh: `${name} 先来`, en: `${name} goes first` }),
  turnOf: (name: string) => ({ zh: `轮到 ${name}`, en: `${name} to move` }),
  drawing: (name: string) => ({ zh: `${name} 请裁判开骰……`, en: `${name} has a die drawn…` }),
  autoDrawing: (name: string) => ({ zh: `${name} 超时，自动开骰……`, en: `${name} ran out of time: a die is drawn…` }),
  walks: ({ tortoise, roll, group }: DerbyMove) => {
    const riders = group.slice(1);
    return riders.length > 0
      ? { zh: `${N[tortoise].zh}驮着${listZh(riders)}，走 ${roll} 步`, en: `${N[tortoise].en} moves ${roll}, carrying ${listEn(riders)}` }
      : { zh: `${N[tortoise].zh}走 ${roll} 步`, en: `${N[tortoise].en} moves ${steps(roll)}` };
  },
  onBoard: (side: DerbyBoardSide, owner: string) =>
    side === 'spring'
      ? { zh: `踩上 ${owner} 的助跑垫，再进一格！`, en: `${owner}’s springboard: one space on!` }
      : { zh: `踩进 ${owner} 的烂泥，退一格，垫到最下面！`, en: `${owner}’s mud: one space back, and to the bottom!` },
  crosses: (winner: DerbyTortoise) => ({ zh: `冲线！${N[winner].zh}夺冠！`, en: `Over the line! ${N[winner].en} wins!` }),
  legDone: (first: DerbyTortoise, second: DerbyTortoise) => ({
    zh: `这一轮：${N[first].zh}领先，${N[second].zh}第二`,
    en: `This leg: ${N[first].en} leads, ${N[second].en} is second`,
  }),
  raceDone: (first: DerbyTortoise, last: DerbyTortoise) => ({
    zh: `比赛结束：${N[first].zh}夺冠，${N[last].zh}垫底`,
    en: `Race over: ${N[first].en} wins, ${N[last].en} is last`,
  }),
  first: { zh: '第一', en: '1st' },
  second: { zh: '第二', en: '2nd' },
  nobodyBet: { zh: '这一轮没有人拿票', en: 'Nobody took a slip in this leg' },
  paysFace: { zh: '按票面给', en: 'pays in full' },
  paysOne: { zh: `每张 ${DERBY_SECOND_PAYS} 币`, en: `pays ${coins(DERBY_SECOND_PAYS)}` },
  othersCost: { zh: `押别的，每张扣 ${DERBY_WRONG_COSTS} 币`, en: `any other slip costs ${coins(DERBY_WRONG_COSTS)}` },
  legGain: (gain: number) =>
    gain > 0
      ? { zh: `这一轮你赚了 ${gain} 币`, en: `You made ${coins(gain)} in this leg` }
      : gain < 0
        ? { zh: `这一轮你亏了 ${-gain} 币`, en: `You lost ${coins(-gain)} in this leg` }
        : { zh: '这一轮你不赚不亏', en: 'You broke even in this leg' },
  reveal: (pile: DerbyPile, tortoise: DerbyTortoise) =>
    pile === 'winner'
      ? { zh: `谁押中了冠军${N[tortoise].zh}？`, en: `Who bet on ${N[tortoise].en} to win?` }
      : { zh: `谁押中了垫底的${N[tortoise].zh}？`, en: `Who bet on ${N[tortoise].en} to come last?` },
  hadBet: (name: string, tortoise: DerbyTortoise, pile: DerbyPile) => ({
    zh: `${name} 押的是${N[tortoise].zh}${pile === 'winner' ? '夺冠' : '垫底'}`,
    en: `${name} bet on ${N[tortoise].en} ${pile === 'winner' ? 'to win' : 'to come last'}`,
  }),

  yourTurn: { zh: '轮到你：选个办法赚币', en: 'Your turn to earn coins' },
  waitFor: (name: string, ahead: number) =>
    ahead === 1
      ? { zh: `等 ${name}，下一个就是你`, en: `${name} to move, then you` }
      : { zh: `等 ${name}，再过 ${ahead} 人到你`, en: `${name} to move, you in ${ahead}` },
  watching: (name: string) => ({ zh: `等 ${name}`, en: `Waiting for ${name}` }),
  away: {
    zh: `你刚才超时了，现在每次只等 ${DERBY_AWAY_SECONDS} 秒`,
    en: `Your time ran out: ${DERBY_AWAY_SECONDS}-second turns for now`,
  },
  back: { zh: '我回来了', en: 'I am back' },

  tabs: {
    draw: { title: { zh: '开骰', en: 'Roll' }, hint: { zh: '稳拿 1 币', en: '+1 coin' } },
    slip: { title: { zh: '押本轮', en: 'Leg' }, hint: { zh: '最多 +5', en: 'up to +5' } },
    board: { title: { zh: '放机关', en: 'Board' }, hint: { zh: '踩一次 +1', en: '+1 a visit' } },
    bet: { title: { zh: '押终局', en: 'Race' }, hint: { zh: '最多 +8', en: 'up to +8' } },
  } satisfies Record<string, Record<'title' | 'hint', LocalizedText>>,
  notYet: { zh: '还没轮到你', en: 'Not your turn yet' },

  drawHow: { zh: '从这些骰子里随机开一颗，走 1 到 3 步', en: 'One of these, at random, moves 1 to 3 spaces' },
  drawNow: { zh: '开骰，拿 1 币', en: 'Draw a die, take 1 coin' },

  slipHow: { zh: '这一轮结束时，谁会领先？', en: 'Who will lead when this leg ends?' },
  slipPays: (value: number) => ({
    zh: `领先 +${value}，第二 +${DERBY_SECOND_PAYS}，其他 −${DERBY_WRONG_COSTS}`,
    en: `Leads: +${value}. Second: +${DERBY_SECOND_PAYS}. Else: −${DERBY_WRONG_COSTS}.`,
  }),
  chooseTortoise: { zh: '选一只乌龟', en: 'Choose a tortoise' },
  takeSlip: (t: DerbyTortoise, value: number) => ({ zh: `拿${N[t].zh}的 ${value} 币票`, en: `Take ${N[t].en}’s ${value}-coin slip` }),

  boardEffect: {
    spring: { zh: '再进 1 格', en: '1 forward' },
    mud: { zh: '退 1 格，垫到最下面', en: '1 back, underneath' },
  } satisfies Record<DerbyBoardSide, LocalizedText>,
  space: (n: number) => ({ zh: `第 ${n} 格`, en: `Space ${n}` }),
  hitChance: (share: number) => ({ zh: `${percent(share)} 会被踩到`, en: `${percent(share)} chance of a visit` }),
  hitPays: { zh: '踩一次你拿 1 币', en: '1 coin per visit' },
  previousSpace: { zh: '往后一格', en: 'Earlier space' },
  nextSpace: { zh: '往前一格', en: 'Later space' },
  putBoard: (side: DerbyBoardSide, n: number, moving: boolean) => ({
    zh: `把${SIDE_NAMES[side].zh}${moving ? '移到' : '放在'}第 ${n} 格`,
    en: `${SIDE_NAMES[side].en} on space ${n}`,
  }),
  boardThere: { zh: '你的机关已经在这里', en: 'Your board is already here' },
  spaceTaken: (n: number) => ({ zh: `第 ${n} 格现在不能放，换一格`, en: `Space ${n} is taken, pick another` }),
  noSpace: { zh: '现在没有能放的空格', en: 'No space is free for a board' },

  betOn: {
    winner: { zh: '谁第一个冲线', en: 'First over the line' },
    last: { zh: '谁落在最后面', en: 'Furthest behind' },
  } satisfies Record<DerbyPile, LocalizedText>,
  allUsed: { zh: '五张都押完了', en: 'You have used all five cards' },
  placeBet: (pile: DerbyPile, t: DerbyTortoise) => ({
    zh: `暗押${N[t].zh}${pile === 'winner' ? '夺冠' : '垫底'}`,
    en: `Bet on ${N[t].en} ${pile === 'winner' ? 'to win' : 'to be last'}`,
  }),

  wins: (names: string[], n: number) => ({
    zh: `${names.join('、')} 赢了，${n} 币！`,
    en: `${names.join(' and ')} ${names.length > 1 ? 'win' : 'wins'} with ${coins(n)}!`,
  }),
  youWin: (n: number) => ({ zh: `你赢了，${n} 币！`, en: `You win with ${coins(n)}!` }),
  yourPlace: youFinished,
  results: { zh: '最后结算', en: 'Final result' },
};
