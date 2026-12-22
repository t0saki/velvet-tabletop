import type { LocalizedText } from '../../../shared/types/common.js';
import {
  MONOPOLY_BAIL,
  MONOPOLY_CARDS,
  MONOPOLY_SALARY,
  MONOPOLY_TAX,
  MONOPOLY_TILES,
  type MonopolyCard,
  type MonopolyDebt,
  type MonopolyEvent,
  type MonopolyGroup,
  type MonopolySale,
  type MonopolySpecial,
} from '../../../shared/types/monopoly.js';
import { ordinal, youFinished } from '../../ui/results.js';

export type NameOf = (playerId: string) => string;

const say = (zh: string, en: string): LocalizedText => ({ zh, en });
export const yen = (n: number) => `¥${n.toLocaleString('en-US')}`;

const tileZh = (index: number) => `「${MONOPOLY_TILES[index].name.zh}」`;
const tileEn = (index: number) => MONOPOLY_TILES[index].name.en;
const list = (items: string[], and: string, comma: string) =>
  items.length > 1 ? `${items.slice(0, -1).join(comma)}${and}${items.at(-1)}` : (items[0] ?? '');
const listZh = (items: string[]) => list(items, '和', '、');
const listEn = (items: string[]) => list(items, ' and ', ', ');
const floorsEn = (n: number) => (n === 1 ? '1 floor' : `${n} floors`);

export const GROUP_NAMES: Record<MonopolyGroup, LocalizedText> = {
  violet: say('紫色', 'violet'),
  emerald: say('绿色', 'green'),
  copper: say('橙色', 'orange'),
  sapphire: say('蓝色', 'blue'),
  rose: say('粉色', 'pink'),
  ruby: say('红色', 'red'),
  gold: say('金色', 'gold'),
};

/** What happens on the squares nobody can buy. */
export const SPECIAL_TEXT: Record<MonopolySpecial['kind'], LocalizedText> = {
  start: say(`路过就领 ${yen(MONOPOLY_SALARY)}`, `Collect ${yen(MONOPOLY_SALARY)} every time you pass`),
  chance: say('抽一张机会卡', 'Draw a chance card'),
  vault: say('抽一张金库卡', 'Draw a vault card'),
  tax: say(`交 ${yen(MONOPOLY_TAX)}，进奖池`, `Pay ${yen(MONOPOLY_TAX)} into the jackpot`),
  jail: say(
    `路过没事。被送进来的人掷出双数、付 ${yen(MONOPOLY_BAIL)} 或用释放卡才能走，第三次掷骰一定能走`,
    `Just visiting? Nothing happens. If you were sent here, you leave with doubles, ${yen(MONOPOLY_BAIL)} or a release card, and at the latest on your third throw`,
  ),
  park: say('停在这里，拿走整个奖池', 'Land here and take the whole jackpot'),
  go_jail: say('直接去拘留所', 'Go straight to jail'),
};

const CARDS: { [D in keyof typeof MONOPOLY_CARDS]: LocalizedText[] } = {
  chance: [
    say('投资赚了一笔，领 ¥1,000', 'Your investment paid off. Collect ¥1,000'),
    say('开车超速，罚 ¥500，进奖池', 'Speeding fine: pay ¥500 into the jackpot'),
    say(`直接去起点，领 ${yen(MONOPOLY_SALARY)}`, `Go to Start and collect ${yen(MONOPOLY_SALARY)}`),
    say('去奖池广场，奖池归你', 'Go to the Jackpot square. It is all yours'),
    say('坐上磁浮列车，去深海磁浮', 'Take the train to Maglev Port'),
    say('受邀登顶，去帝国顶峰', 'You are invited to Imperial Peak'),
    say('账目有问题，去拘留所', 'Something is wrong with your books. Go to jail'),
    say('今天你生日，每人给你 ¥200', 'It is your birthday. Everyone gives you ¥200'),
    say('最富的人请客，给你 ¥600', 'The richest player treats you to ¥600'),
  ],
  vault: [
    say('收到分红，领 ¥800', 'Dividends: collect ¥800'),
    say('退税到账，领 ¥600', 'Tax refund: collect ¥600'),
    say('卖掉旧画，领 ¥400', 'You sold an old painting. Collect ¥400'),
    say('请全公司吃饭，付 ¥400，进奖池', 'Dinner for the whole company: pay ¥400 into the jackpot'),
    say('游艇要修，付 ¥600，进奖池', 'Your yacht needs repairs: pay ¥600 into the jackpot'),
    say('打赌赢了，每人给你 ¥100', 'You won a bet. Everyone gives you ¥100'),
    say('整修房子，每层付 ¥150，进奖池', 'Repairs: pay ¥150 per floor into the jackpot'),
    say('得到一张释放卡，进拘留所时可以用', 'A release card. Keep it for when you are in jail'),
  ],
};
export const cardText = ({ deck, index }: MonopolyCard) => CARDS[deck][index];

/** What was sold, for example "2 floors of Velvet Club and Neon Alley". */
export function salesText(sales: MonopolySale[]): LocalizedText {
  return say(
    listZh(sales.map((s) => (s.land ? tileZh(s.tile) : `${tileZh(s.tile)}的 ${s.floors} 层楼`))),
    listEn(sales.map((s) => (s.land ? tileEn(s.tile) : `${floorsEn(s.floors)} of ${tileEn(s.tile)}`))),
  );
}

export function debtText({ amount, toId, reason, tile }: MonopolyDebt, nameOf: NameOf): LocalizedText {
  const sum = yen(amount);
  if (toId) return say(` ${nameOf(toId)} 的${tileZh(tile)}租金 ${sum}`, `${sum} rent to ${nameOf(toId)} for ${tileEn(tile)}`);
  return reason === 'tax' ? say(`奢侈品税 ${sum}`, `${sum} luxury tax`) : say(`卡片上的 ${sum}`, `${sum} for a card`);
}

export function eventText(e: MonopolyEvent, nameOf: NameOf): LocalizedText {
  const who = 'playerId' in e && e.playerId ? nameOf(e.playerId) : '';
  const other = 'toId' in e && e.toId ? nameOf(e.toId) : '';
  switch (e.kind) {
    case 'opening':
      return say(
        `${who} 先走，后面的人依次多带一点钱`,
        `${who} goes first. Everyone after that starts with a little more money`,
      );
    case 'salary':
      return say(`${who} 经过起点，领了 ${yen(MONOPOLY_SALARY)}`, `${who} passed Start and collected ${yen(MONOPOLY_SALARY)}`);
    case 'visit':
      return say(`${who} 停在${tileZh(e.tile)}，没事发生`, `${who} stopped at ${tileEn(e.tile)}. Nothing happens`);
    case 'own':
      return say(`${who} 回到自己的${tileZh(e.tile)}`, `${who} is back at their own ${tileEn(e.tile)}`);
    case 'bought':
      return say(`${who} 花 ${yen(e.amount)} 买下${tileZh(e.tile)}`, `${who} bought ${tileEn(e.tile)} for ${yen(e.amount)}`);
    case 'declined':
      return e.timedOut
        ? say(`${who} 超时，没买${tileZh(e.tile)}`, `${who} ran out of time and did not buy ${tileEn(e.tile)}`)
        : say(`${who} 不买${tileZh(e.tile)}`, `${who} did not buy ${tileEn(e.tile)}`);
    case 'no_buyer':
      return say(`${who} 停在${tileZh(e.tile)}，买不起`, `${who} landed on ${tileEn(e.tile)} but cannot afford it`);
    case 'auction':
      return e.reason === 'round'
        ? say(`这一轮走完，拍卖${tileZh(e.tile)}`, `End of the round: ${tileEn(e.tile)} is up for auction`)
        : e.reason === 'short'
          ? say(`${who} 买不起${tileZh(e.tile)}，开始拍卖`, `${who} cannot afford ${tileEn(e.tile)}, so it goes to auction`)
          : say(`${tileZh(e.tile)}开始拍卖`, `${tileEn(e.tile)} goes to auction`);
    case 'auction_won':
      return say(`${who} 以 ${yen(e.amount)} 拍下${tileZh(e.tile)}`, `${who} won ${tileEn(e.tile)} for ${yen(e.amount)}`);
    case 'auction_unsold':
      return say(`没人要${tileZh(e.tile)}`, `Nobody wanted ${tileEn(e.tile)}`);
    case 'set':
      return say(
        `${who} 凑齐${GROUP_NAMES[e.group].zh}一套，租金翻倍`,
        `${who} owns the whole ${GROUP_NAMES[e.group].en} set. Its rent doubles`,
      );
    case 'built':
      return say(
        `${who} 花 ${yen(e.amount)}，${tileZh(e.tile)}盖到 ${e.floors} 层`,
        `${who} paid ${yen(e.amount)}. ${tileEn(e.tile)} now has ${floorsEn(e.floors)}`,
      );
    case 'rent':
      return say(
        `${who} 停在${tileZh(e.tile)}，付给 ${other} ${yen(e.amount)}`,
        `${who} landed on ${tileEn(e.tile)} and paid ${other} ${yen(e.amount)}`,
      );
    case 'tax':
      return say(`${who} 在${tileZh(e.tile)}交了 ${yen(e.amount)}`, `${who} paid ${yen(e.amount)} at ${tileEn(e.tile)}`);
    case 'card': {
      const text = cardText(e.card);
      const { kind } = MONOPOLY_CARDS[e.card.deck][e.card.index];
      const sum = yen(Math.abs(e.amount ?? 0));
      // Those who are short pay less, so say what it came to.
      const more =
        kind === 'collect' || kind === 'repairs'
          ? say(`（共 ${sum}）`, ` (${sum} in total)`)
          : kind === 'richest'
            ? say(`（${other}，${sum}）`, ` (${other}, ${sum})`)
            : say('', '');
      return say(`${who}：${text.zh}${more.zh}`, `${who}: ${text.en}${more.en}`);
    }
    case 'jackpot':
      return say(`${who} 拿走奖池 ${yen(e.amount)}`, `${who} took the jackpot of ${yen(e.amount)}`);
    case 'jailed':
      return e.reason === 'doubles'
        ? say(`${who} 连掷三次双数，进拘留所`, `${who} rolled three doubles in a row and goes to jail`)
        : say(`${who} 进了拘留所`, `${who} goes to jail`);
    case 'jail_stays':
      return say(`${who} 没掷出双数，还在拘留所`, `${who} did not roll doubles and stays in jail`);
    case 'freed':
      return {
        doubles: say(`${who} 掷出双数，离开拘留所`, `${who} rolled doubles and leaves jail`),
        third: say(`${who} 第三次了，离开拘留所`, `${who} leaves jail after the third try`),
        cash: say(`${who} 付 ${yen(MONOPOLY_BAIL)} 离开拘留所`, `${who} paid ${yen(MONOPOLY_BAIL)} to leave jail`),
        card: say(`${who} 用释放卡离开拘留所`, `${who} used a release card to leave jail`),
      }[e.how];
    case 'offer':
      return say(
        `${who} 出 ${yen(e.amount)} 买 ${other} 的${tileZh(e.tile)}`,
        `${who} offers ${other} ${yen(e.amount)} for ${tileEn(e.tile)}`,
      );
    case 'offer_yes':
      return say(
        `${other} 把${tileZh(e.tile)}卖给 ${who}，收了 ${yen(e.amount)}`,
        `${other} sold ${tileEn(e.tile)} to ${who} for ${yen(e.amount)}`,
      );
    case 'offer_no':
      return e.timedOut
        ? say(`${other} 没有回应，${tileZh(e.tile)}没卖`, `${other} did not answer and keeps ${tileEn(e.tile)}`)
        : say(`${other} 不卖${tileZh(e.tile)}`, `${other} keeps ${tileEn(e.tile)}`);
    case 'short': {
      const debt = debtText(e.debt, nameOf);
      return say(`${who} 付不起${debt.zh}，要变卖`, `${who} cannot pay ${debt.en} and has to sell`);
    }
    case 'sold': {
      const what = salesText(e.sales);
      return say(
        `${who} ${e.timedOut ? '超时，自动' : ''}卖掉${what.zh}，得到 ${yen(e.amount)}`,
        `${who} ${e.timedOut ? 'ran out of time and automatically ' : ''}sold ${what.en} for ${yen(e.amount)}`,
      );
    }
    case 'bankrupt': {
      const debt = debtText(e.debt, nameOf);
      const lost = salesText(e.tiles.map((tile) => ({ tile, floors: 0, land: true })));
      const back = e.tiles.length ? say(`。${lost.zh}归银行`, `. The bank takes ${lost.en}`) : say('', '');
      return say(`${who} 付不起${debt.zh}，破产出局${back.zh}`, `${who} cannot pay ${debt.en} and is bankrupt${back.en}`);
    }
  }
}

/** One line about the latest event. Who is out matters more than what the bank takes; that is in the history. */
export const newsText = (e: MonopolyEvent, nameOf: NameOf): LocalizedText =>
  e.kind === 'bankrupt' ? T.goesOut(nameOf(e.playerId)) : eventText(e, nameOf);

export const T = {
  round: (n: number, of: number) => (n === of ? say('最后一轮', 'Last round') : say(`第 ${n} / ${of} 轮`, `Round ${n} of ${of}`)),
  pot: (n: number) => say(`奖池 ${yen(n)}`, `Jackpot ${yen(n)}`),
  turbo: say('租金 +25%', 'Rents +25%'),
  results: say('结算', 'Final result'),

  turnOf: (name: string) => say(`轮到 ${name}`, `${name}’s turn`),
  again: (name: string) => say(`双数，${name} 再走一次`, `Doubles: ${name} goes again`),
  jailTurn: (name: string, n: number) => say(`${name} 在拘留所，第 ${n} 次掷骰`, `${name} is in jail, try ${n} of 3`),
  rolling: (name: string) => say(`${name} 掷骰子`, `${name} rolls the dice`),
  rolled: (name: string, n: number) => say(`${name} 掷出 ${n} 点`, `${name} rolled ${n}`),
  deciding: (name: string, tile: LocalizedText) => say(`${name} 要不要买「${tile.zh}」？`, `Will ${name} buy ${tile.en}?`),
  selling: (name: string, missing: number) => say(`${name} 还差 ${yen(missing)}，在挑卖什么`, `${name} is ${yen(missing)} short and has to sell`),
  auctionOf: (tile: LocalizedText) => say(`拍卖「${tile.zh}」`, `Auction: ${tile.en}`),
  offerFor: (from: string, to: string, tile: LocalizedText, price: number) =>
    say(`${from} 出 ${yen(price)} 买 ${to} 的「${tile.zh}」`, `${from} offers ${to} ${yen(price)} for ${tile.en}`),

  yourRoll: say('轮到你，掷骰子', 'Your turn: roll the dice'),
  yourAgain: say('双数，你再走一次', 'Doubles: you go again'),
  yourExtra: say('掷骰前，可以盖楼或者向别人买地', 'Before you roll, you may build or make an offer'),
  yourJail: (n: number) => say(`你在拘留所，掷出双数就能走（第 ${n}/3 次）`, `You are in jail. Doubles get you out (try ${n} of 3)`),
  roll: say('掷骰子', 'Roll'),
  rollInJail: say('掷双数', 'Roll for doubles'),
  payBail: say(`付 ${yen(MONOPOLY_BAIL)} 离开`, `Pay ${yen(MONOPOLY_BAIL)} to leave`),
  usePardon: say('用释放卡', 'Use release card'),
  build: say('盖楼', 'Build'),
  makeOffer: say('向别人买地', 'Make an offer'),
  waitRoll: (name: string) => say(`等 ${name} 掷骰子`, `Waiting for ${name} to roll`),
  waitBuy: (name: string) => say(`等 ${name} 决定买不买`, `Waiting for ${name} to decide`),
  waitAnswer: (name: string) => say(`等 ${name} 回应`, `Waiting for ${name} to answer`),

  youBuy: (tile: LocalizedText) => say(`买下「${tile.zh}」吗？`, `Buy ${tile.en}?`),
  buyFor: (n: number) => say(`买，${yen(n)}`, `Buy for ${yen(n)}`),
  dontBuy: say('不买，拿去拍卖', 'No, auction it'),
  leftAfter: (n: number) => say(`买完还剩 ${yen(n)}`, `You would have ${yen(n)} left`),

  bidNow: (n: number) => say(`出多少？至少 ${yen(n)}`, `Your bid? At least ${yen(n)}`),
  leave: say('我不要', 'Not for me'),
  youLead: (n: number) => say(`现在你最高，${yen(n)}`, `You are leading with ${yen(n)}`),
  youLeft: say('你退出了，看他们拍', 'You are out of this one'),
  tooPoor: (n: number) => say(`你的现金不够出 ${yen(n)}`, `You cannot afford ${yen(n)}`),
  noBid: say('还没人出价', 'No bids yet'),
  highest: (name: string) => say(`${name} 最高`, `${name} is leading`),
  highestBid: say('最高出价', 'Highest bid'),
  openingBid: say('起拍价', 'Opening bid'),
  bidOnPhone: say('想要的，在手机上出价', 'Want it? Bid on your phone'),
  stillIn: say('还在拍', 'Still in'),
  bankPrice: say('原价', 'Price'),

  answerNow: (name: string, price: number, tile: LocalizedText) =>
    say(`${name} 出 ${yen(price)} 买你的「${tile.zh}」`, `${name} offers ${yen(price)} for your ${tile.en}`),
  refuse: say('不卖', 'Keep it'),
  accept: (n: number) => say(`卖，收 ${yen(n)}`, `Sell for ${yen(n)}`),
  sellSure: say('再点一次就卖', 'Tap again to sell'),

  owe: (n: number) => say(`你还差 ${yen(n)}，挑些东西卖掉`, `You are ${yen(n)} short. Choose what to sell`),
  youOwe: (debt: LocalizedText) => say(`你要付${debt.zh}，现金不够`, `You owe ${debt.en}, more than your cash`),
  oweCovered: say('够了，可以付了', 'That covers it'),
  sellAndPay: (n: number) => say(`卖掉，得 ${yen(n)}，付清`, `Sell for ${yen(n)} and pay`),
  halfPrice: say('银行按半价收。先替你选好了，可以改。', 'The bank pays half price. A choice is made for you; change it if you like.'),
  keep: say('不卖', 'Keep'),
  sellFloors: (n: number, sum: number) => say(`卖 ${n} 层，得 ${yen(sum)}`, `Sell ${floorsEn(n)}: ${yen(sum)}`),
  sellAll: (sum: number) => say(`整块卖，得 ${yen(sum)}`, `Sell it all: ${yen(sum)}`),
  sellLess: say('少卖一点', 'Sell less'),
  sellMore: say('多卖一点', 'Sell more'),

  awayPrompt: say('你超时了，之后每步只有 6 秒', 'You ran out of time, so your turns are now 6 seconds'),
  back: say('我回来了', 'I’m back'),
  away: say('不在', 'Away'),

  youAreOut: (place: number) => say(`你破产出局，第 ${place} 名`, `You are bankrupt and finish ${ordinal(place)}`),
  outWatch: say('你破产了，看他们玩完吧', 'You are bankrupt. Watch how it ends'),
  goesOut: (name: string) => say(`${name} 破产出局`, `${name} is bankrupt`),
  out: (place: number) => say(`出局，第 ${place} 名`, `Out, ${ordinal(place)}`),

  totalOf: (n: number) => say(`总 ${yen(n)}`, `Total ${yen(n)}`),
  you: say('你', 'You'),
  nothingYet: say('还没有地产', 'Nothing yet'),
  pardons: (n: number) => say(n > 1 ? `释放卡 ${n} 张` : '释放卡', n > 1 ? `${n} release cards` : 'Release card'),
  inJail: say('拘留中', 'In jail'),
  players: say('所有人', 'Everyone'),
  history: say('刚才发生的', 'What happened'),

  ownedBy: (name: string) => say(`${name} 的`, `Owned by ${name}`),
  yours: say('你的', 'Yours'),
  rent: say('租金', 'Rent'),
  rentBy: ['空地', '1 层', '2 层', '3 层'].map((zh, i) => say(zh, i === 0 ? 'No floors' : floorsEn(i))),
  rentPips: (n: number) => say(`点数 × ${yen(n)}`, `${yen(n)} × dice`),
  stations: (n: number) => say(`有 ${n} 个车站`, n === 1 ? '1 station' : `${n} stations`),
  utilities: (n: number) => say(`有 ${n} 处能源`, n === 1 ? '1 utility' : `${n} utilities`),
  floorCosts: (n: number) => say(`盖一层 ${yen(n)}`, `A floor costs ${yen(n)}`),
  oneOf: say('单块', 'Single'),
  wholeSet: say('成套', 'Set'),
  setRule: (g: LocalizedText) => say(`两块${g.zh}归同一个人就成套`, `Both ${g.en} streets make a set`),
  rentPair: (one: number, set: number) => say(`租金 ${yen(one)}，成套 ${yen(set)}`, `Rent ${yen(one)}, as a set ${yen(set)}`),
  completes: say('拿下它就凑齐一套，租金翻倍', 'This completes your set and doubles its rent'),
  completesFor: (name: string) => say(`${name} 拿下它就凑齐一套`, `This completes ${name}’s set`),
  blocks: (name: string) => say(`${name} 有同色的另一块`, `${name} owns the other one of this colour`),

  buildTitle: say('在哪里盖楼？', 'Build where?'),
  buildHint: say('每回合掷骰前可以盖一层，或者向别人出一次价。', 'Before rolling, once per turn: build one floor or make one offer.'),
  buildRow: (from: number, to: number) => say(`租金 ${yen(from)} → ${yen(to)}`, `Rent ${yen(from)} → ${yen(to)}`),
  buildFor: (n: number) => say(`盖，${yen(n)}`, `Build, ${yen(n)}`),
  noFunds: say('现金不够', 'Not enough cash'),
  offerTitle: say('想买谁的地？', 'Which property?'),
  offerHint: say('对方可以答应，也可以拒绝。每回合一次。', 'The owner may accept or refuse. Once per turn.'),
  offerWorth: (n: number) => say(`按原价值 ${yen(n)}`, `Bank price ${yen(n)}`),
  offerSend: (name: string, n: number) => say(`向 ${name} 出 ${yen(n)}`, `Offer ${name} ${yen(n)}`),
  makesSet: say('能凑齐一套', 'Completes your set'),
  less: say('少 100', '100 less'),
  more: say('多 100', '100 more'),

  wins: (names: string[]) =>
    names.length > 1 ? say(`${listZh(names)} 并列第一`, `${listEn(names)} share first place`) : say(`新任首富：${names[0]}！`, `${names[0]} is the new tycoon!`),
  youWin: say('你就是新任首富！', 'You are the new tycoon!'),
  yourPlace: youFinished,
  summary: (properties: number, rent: number) =>
    say(`${properties} 处地产 · 收租 ${yen(rent)}`, `${properties === 1 ? '1 property' : `${properties} properties`} · ${yen(rent)} in rent`),
  bankrupt: say('破产', 'Bankrupt'),
};
