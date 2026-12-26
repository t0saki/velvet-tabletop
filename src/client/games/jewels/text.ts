import type { LocalizedText } from '../../../shared/types/common.js';
import {
  JEWELS_CARDS,
  JEWELS_GUEST_POINTS,
  JEWELS_MAX_TOKENS,
  type JewelsGuestId,
  type JewelsLevel,
  type JewelsMove,
  type JewelsPublicState,
  type JewelsRanking,
  type JewelsToken,
} from '../../../shared/types/jewels.js';
import { youFinished } from '../../ui/results.js';

const say = (zh: string, en: string): LocalizedText => ({ zh, en });
const pointsEn = (n: number) => (n === 1 ? '1 point' : `${n} points`);
const gemsEn = (n: number) => (n === 1 ? '1 gem' : `${n} gems`);

export const TOKEN_NAMES: Record<JewelsToken, LocalizedText> = {
  ruby: say('红玉', 'ruby'),
  sapphire: say('蓝玉', 'sapphire'),
  emerald: say('翠玉', 'emerald'),
  pearl: say('白玉', 'pearl'),
  onyx: say('墨玉', 'onyx'),
  gold: say('金子', 'gold'),
};

export const LEVEL_NAMES: Record<JewelsLevel, LocalizedText> = {
  1: say('矿场', 'Mine'),
  2: say('作坊', 'Workshop'),
  3: say('珠宝行', 'Boutique'),
};

export const GUEST_NAMES: Record<JewelsGuestId, LocalizedText> = {
  duchess: say('女公爵', 'Duchess'),
  admiral: say('海军上将', 'Admiral'),
  actress: say('女演员', 'Actress'),
  banker: say('银行家', 'Banker'),
  explorer: say('探险家', 'Explorer'),
  pianist: say('钢琴家', 'Pianist'),
  merchant: say('大商人', 'Merchant'),
  princess: say('公主', 'Princess'),
  collector: say('收藏家', 'Collector'),
  envoy: say('使节', 'Envoy'),
};

/** A purchase lands with its owner before a guest or the last round is announced over it. */
export const MOMENT_DELAY_MS = 900;

/** What a move was, without the gems: those are drawn next to it. */
export function moveText({ kind, cardId, level, timedOut, returned }: JewelsMove): LocalizedText {
  const card = cardId === null ? null : JEWELS_CARDS[cardId];
  if (kind === 'pass') return timedOut ? say('超时，跳过', 'ran out of time') : say('没得选，跳过', 'had to pass');
  if (kind === 'take') {
    if (timedOut) return say('超时，自动拿了', 'ran out of time and got');
    return returned.length ? say('换宝石', 'swapped gems') : say('拿了', 'took');
  }
  // Late in a match a row also holds cards of the next level, so the card itself comes first.
  const place = LEVEL_NAMES[card?.level ?? level!];
  if (kind === 'reserve') {
    return card === null
      ? say(`暗订了一张${place.zh}`, `reserved an unseen ${place.en}`)
      : say(`预订了${place.zh}`, `reserved a ${place.en}`);
  }
  return card && card.points > 0
    ? say(`买下${place.zh}，+${card.points} 分`, `bought a ${place.en}, +${pointsEn(card.points)}`)
    : say(`买下${place.zh}`, `bought a ${place.en}`);
}

export const T = {
  you: say('你', 'You'),
  turnOf: (name: string) => say(`轮到 ${name}`, `${name}’s turn`),
  round: (n: number, target: number) =>
    say(`第 ${n} 轮 · 有人到 ${target} 分，打完这一轮就结束`, `Round ${n} · Ends after the round in which someone reaches ${target}`),
  roundShort: (n: number, target: number) => say(`第 ${n} 轮 · 打到 ${target} 分`, `Round ${n} · Played to ${target} points`),
  lastRound: say('最后一轮', 'Last round'),
  lastRoundShort: say('最后一轮，打完就算分', 'Last round, then we count'),
  lastRoundWhy: (target: number) => say(`有人到 ${target} 分了，打完这一轮就算分`, `Someone has reached ${target}. We finish this round, then count`),
  lastCall: (name: string, points: number) => say(`${name} 到了 ${points} 分`, `${name} has ${pointsEn(points)}`),
  lastCallYou: (points: number) => say(`你到了 ${points} 分`, `You have ${pointsEn(points)}`),
  lastRoundCap: say('打完这一轮就算分', 'We finish this round, then count'),
  points: (n: number) => say(`${n} 分`, pointsEn(n)),
  empty: say('卖完了', 'Sold out'),
  deckLeft: (n: number) => say(`还剩 ${n} 张`, `${n} left`),

  // the shop on the phone
  canBuy: say('买得起', 'you can buy it'),
  short: say('差', 'need'),
  isShort: (n: number) => say(`还差 ${n} 颗`, `${gemsEn(n)} short`),
  goalMark: say('目标', 'goal'),
  cardLabel: (level: string, points: number, color: string) =>
    say(`${level}，${points} 分，便宜一颗${color}`, `${level}, ${pointsEn(points)}, saves one ${color}`),
  drawLabel: (level: string) => say(`从${level}牌堆预订一张`, `Reserve from the ${level} deck`),
  myReserved: say('我预订的', 'My reserved cards'),
  guests: say(`贵客：有了这些牌就会来，每位 ${JEWELS_GUEST_POINTS} 分`, `Guests come once you own these cards, ${JEWELS_GUEST_POINTS} points each`),
  noGuests: say('贵客都来过了', 'All guests have been'),
  players: say('大家的店', 'Everyone’s shops'),
  moves: say('刚才', 'Just now'),
  unseen: (level: string) => say(`暗订的${level}`, `An unseen ${level}`),
  reservedBy: say('预订', 'Reserved'),
  returned: say('还回', 'returned'),

  // my gems
  bank: say('桌上', 'Table'),
  discount: say('折扣', 'Saves'),
  mine: say('手里', 'Mine'),

  needs: (n: number) => say(`缺 ${n}`, `need ${n}`),

  // prompts
  start: say('轮到你：拿三颗不同颜色的宝石，好去买牌', 'Your turn: take three different gems'),
  startFew: say('轮到你：宝石不多了，拿剩下的，或预订一张牌', 'Your turn: take what is left, or reserve a card'),
  startEmpty: say('轮到你：宝石拿光了，预订一张牌', 'Your turn: no gems left. Reserve a card'),
  startRich: say('轮到你：点发亮的牌来买，或者再拿宝石', 'Your turn: buy a glowing card, or take gems'),
  startFull: say('轮到你：宝石满了，买一张、订一张，或换几颗', 'Your turn: your hands are full. Buy, reserve or swap'),
  waiting: (name: string) => say(`等 ${name}，先选好下一步`, `${name}’s turn. Plan ahead`),
  goalGone: (name: string) => say(`${name} 拿走了你的目标，再选一张`, `${name} took your goal!`),
  idleNow: say('上回合超时了，这次时间短，点一下就恢复', 'You timed out last turn. Tap for your full time'),
  idleNext: say('你超时了，点一下手机，下回合时间照常', 'You timed out. Tap for a full turn next time'),
  back: say('我回来了', 'I’m back'),
  oneMore: say('还能再选一颗别的颜色', 'You may add another colour'),
  twoMore: say('再选别的颜色，或同色再来一颗', 'Add other colours, or a second one of this'),
  onePlain: say('还能再选两颗别的颜色', 'You may add two other colours'),
  ready: say('选好了，可以拿走', 'Ready to take'),
  planned: say('选好了，轮到你再拿', 'Ready. Take them on your turn'),
  giveBack: (n: number) =>
    say(`最多留 ${JEWELS_MAX_TOKENS} 颗：点“手里”的宝石还回 ${n} 颗`, `Keep ${JEWELS_MAX_TOKENS}: tap ${n} of “Mine” to return`),
  returnOne: (gem: string) => say(`还回一颗${gem}`, `Give back one ${gem}`),
  pay: say('付', 'Pay'),
  savesLater: say('以后每次都省一颗', 'and always save one'),
  guestWillCome: (guest: string) => say(`${guest}会来，+${JEWELS_GUEST_POINTS} 分`, `the ${guest} will come, +${JEWELS_GUEST_POINTS}`),
  payNothing: say('折扣够了，不用付', 'Your discounts cover it all'),
  lacks: (n: number) => say(`还差 ${n} 颗：`, `${gemsEn(n)} short:`),
  goldHelps: (n: number) => say(`金子抵 ${n} 颗`, `gold covers ${n}`),
  drawInfo: (level: string) =>
    say(`预订最上面一张${level}，别人看不到`, `The top ${level} card, unseen`),
  mustPass: say('现在什么都做不了，只能跳过', 'There is nothing you can do. You have to pass'),

  // buttons
  undo: say('重选', 'Clear'),
  take: (n: number) => say(`拿走 ${n} 颗`, `Take ${n}`),
  swap: (n: number, back: number) => say(`拿 ${n} 还 ${back}`, `Take ${n}, return ${back}`),
  buy: say('买下', 'Buy'),
  reserve: say('预订', 'Reserve'),
  reserveReady: say('选好了，可以预订', 'Ready to reserve'),
  reserveBack: say('预订，还回 1 颗', 'Reserve, return 1'),
  handFull: say('已经预订了 3 张', 'You already hold 3'),
  goal: say('目标', 'Goal'),
  setGoal: say('设为目标', 'Set as goal'),
  dropGoal: say('取消目标', 'Drop goal'),
  goalHint: say('点一张牌设为目标，这里就会显示还差什么', 'Tap a card and set it as your goal to see here what it still needs'),
  goalLacks: say('目标还差', 'Goal needs'),
  goalReady: say('目标买得起了', 'You can buy your goal'),
  pass: say('跳过', 'Pass'),

  // guests
  chooseGuest: say('几位贵客都想来，先请哪一位？', 'Several guests want in. Who comes first?'),
  guestChoosing: (name: string) => say(`${name} 在挑贵客`, `${name} is choosing a guest`),
  guestCame: (guest: string) => say(`${guest}来了，+${JEWELS_GUEST_POINTS} 分`, `the ${guest} came, +${JEWELS_GUEST_POINTS}`),
  guestAtDoor: say('有贵客上门', 'A guest is at the door'),
  guestVisitsYou: (guest: string) => say(`${guest}来你店里了，+${JEWELS_GUEST_POINTS} 分`, `The ${guest} comes to you: +${JEWELS_GUEST_POINTS}`),
  guestVisitsOther: (guest: string, name: string) =>
    say(`${guest}去了 ${name} 的店，+${JEWELS_GUEST_POINTS} 分`, `The ${guest} visits ${name}: +${JEWELS_GUEST_POINTS}`),
  guestPoints: say(`+${JEWELS_GUEST_POINTS} 分`, `+${JEWELS_GUEST_POINTS} points`),

  // the end
  closing: say('打烊了，来算分', 'Closing time. Let’s count'),
  winner: (names: string) => say(`今晚的头号工匠：${names}！`, `${names} wins!`),
  youWin: say('你赢了，生意最红火！', 'You win! Business is booming'),
  yourPlace: youFinished,
  results: say('最后得分', 'Final scores'),
  cards: (n: number) => say(`${n} 张牌`, n === 1 ? '1 card' : `${n} cards`),
  tieRule: say('同分时牌少的在前', 'On equal points, fewer cards rank higher'),
};

/** Several names when the first place is shared. */
export const winnersOf = (pub: JewelsPublicState, nameOf: (id: string) => string) =>
  (pub.rankings ?? [])
    .filter((r) => r.place === 1)
    .map((r) => nameOf(r.playerId))
    .join(' & ');

/** Only then does it matter how many cards everybody has. */
export const hasTie = (rankings: readonly JewelsRanking[]) => new Set(rankings.map((r) => r.score)).size < rankings.length;

export const lastRoundReason = ({ players, target }: JewelsPublicState): LocalizedText =>
  players.some((p) => p.points >= target) ? T.lastRoundWhy(target) : T.lastRoundCap;
