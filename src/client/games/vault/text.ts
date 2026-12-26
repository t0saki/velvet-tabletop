import type { LocalizedText } from '../../../shared/types/common.js';
import {
  RELIC_WORTH,
  VAULT_DOORS,
  VAULT_MAX_GUESS,
  cardsOfDanger,
  doorsLeft,
  relicsOnFloor,
  vaultPlaces,
  vaultRisk,
  type VaultDanger,
  type VaultPublicState,
  type VaultRoom,
  type VaultTurn,
} from '../../../shared/types/vault.js';
import { youFinished } from '../../ui/results.js';

const gems = (n: number): LocalizedText => ({ zh: `${n} 颗宝石`, en: n === 1 ? '1 gem' : `${n} gems` });
const short = (n: number): LocalizedText => ({ zh: `${n} 颗`, en: gems(n).en });

export const DANGER: Record<VaultDanger, LocalizedText> = {
  snakes: { zh: '毒蛇', en: 'Snakes' },
  spiders: { zh: '毒蛛', en: 'Spiders' },
  rocks: { zh: '落石', en: 'Rocks' },
  fire: { zh: '火焰', en: 'Fire' },
  mummy: { zh: '木乃伊', en: 'Mummy' },
};

/** Somebody by name, or a number of people. The Chinese text ends with a space where a name does. */
export function people(ids: readonly string[], nameOf: (id: string) => string): LocalizedText {
  if (ids.length > 2) return { zh: `${ids.length} 个人`, en: `${ids.length} players` };
  const names = ids.map(nameOf);
  return { zh: `${names.join('、')} `, en: names.join(' and ') };
}

/** The same, seen by one of them. */
function youAnd(others: readonly string[], nameOf: (id: string) => string): LocalizedText {
  if (others.length === 0) return { zh: '你', en: 'You' };
  if (others.length === 1) return { zh: `你和 ${nameOf(others[0])} `, en: `You and ${nameOf(others[0])}` };
  // Not to be broken after the number.
  return { zh: `你们\u00a0${others.length + 1}\u00a0个人`, en: `You and ${others.length} others` };
}

/** The last door is open and nothing happened: everybody still inside walks out. */
export const isWayOut = ({ phase, rooms }: VaultPublicState): boolean => phase === 'turn' && doorsLeft(rooms) === 0;

/** Rounded, but a small chance never reads as none. */
export function riskPercent(pub: VaultPublicState): number {
  const { deadly, hidden } = vaultRisk(pub);
  return deadly > 0 ? Math.max(1, Math.round((100 * deadly) / hidden)) : 0;
}

export function findText({ find }: VaultRoom): LocalizedText {
  switch (find.kind) {
    case 'gems':
      return gems(find.value);
    case 'relic':
      return { zh: `一件宝物，值 ${short(find.value).zh}`, en: `A relic worth ${gems(find.value).en}` };
    case 'danger':
      return { zh: `${DANGER[find.danger].zh}！`, en: `${DANGER[find.danger].en}!` };
  }
}

/** What the find means for those inside. */
export function findDetail({ find, share, floor }: VaultRoom, { removed, rooms }: VaultPublicState): LocalizedText {
  switch (find.kind) {
    case 'gems':
      if (share === 0) return { zh: '不够分，全留在地上', en: 'Too few to share: they stay on the floor' };
      return floor > 0
        ? { zh: `每人 ${share} 颗，地上留 ${floor} 颗`, en: `${share} each, ${floor} left on the floor` }
        : { zh: `每人 ${share} 颗，正好分完`, en: `${share} each, none left over` };
    case 'relic':
      return { zh: '独自回家的人才能带走', en: 'Only someone who goes home alone takes it' };
    case 'danger':
      if (doorsLeft(rooms) === 0) return { zh: '虚惊一场，出口就在眼前', en: 'Only a scare: the way out is right here' };
      return cardsOfDanger(find.danger, removed) > 1
        ? { zh: '再碰上一次，里面的人全丢', en: 'One more and everyone inside loses it all' }
        : { zh: '这是最后一个，不会再碰上', en: 'That was the last one. It cannot come back' };
  }
}

export const T = {
  progress: (pub: VaultPublicState) => {
    const door = pub.rooms.length + (pub.phase === 'door' ? 1 : 0);
    const now = { zh: `第 ${pub.expedition}/${pub.expeditions} 次探险`, en: `Expedition ${pub.expedition} of ${pub.expeditions}` };
    if (door === 0) return now;
    return { zh: `${now.zh} · 第 ${door}/${VAULT_DOORS} 扇门`, en: `${now.en} · Door ${door} of ${VAULT_DOORS}` };
  },
  enter: (pub: VaultPublicState) =>
    pub.expedition === pub.expeditions
      ? { zh: '最后一次探险，一起进去！', en: 'The last expedition. In you go!' }
      : { zh: `第 ${pub.expedition} 次探险，一起进去！`, en: `Expedition ${pub.expedition}. In you go!` },
  newRelic: (pub: VaultPublicState) => {
    const worth = RELIC_WORTH[pub.expedition - 1];
    return pub.expedition === 1
      ? { zh: `里面藏着一件宝物，值 ${worth} 颗`, en: `A relic is hidden inside, worth ${worth}` }
      : { zh: `又多了一件宝物，值 ${worth} 颗`, en: `One more relic is hidden inside, worth ${worth}` };
  },
  door: (n: number) =>
    n === VAULT_DOORS
      ? { zh: '最后一扇门要开了……', en: 'The last door is opening…' }
      : { zh: `第 ${n} 扇门要开了……`, en: `Door ${n} is opening…` },
  hints: {
    gems: { zh: '宝石大家平分，分不完的留在地上', en: 'Gems are shared. The rest stays on the floor' },
    danger: { zh: '同一种危险出现两次，里面的人全丢光', en: 'The same danger twice: all inside lose their gems' },
    relic: { zh: '独自回家的人，才能带走宝物', en: 'Go home alone to take a relic' },
    // Spaces that do not break: the lines on the TV end at the comma.
    wayOut: { zh: `过了第\u00a0${VAULT_DOORS}\u00a0扇门，就平安出去了`, en: `Get past door ${VAULT_DOORS} and you are out, safe` },
  },

  seeFirst: { zh: '先看门后有什么，再选继续还是回家', en: 'See what is behind the door, then decide' },
  onOrHome: { zh: '再开一扇门，还是带着宝石回家？', en: 'Open one more door, or take your gems home?' },
  onOrHomeAtLast: { zh: '再开最后一扇门，还是现在回家？', en: 'Open the last door, or go home now?' },
  changeable: (done: number, all: number) => ({
    zh: `选好了，还能改（${done}/${all}）`,
    en: `Chosen. You can still change (${done}/${all})`,
  }),
  tableChooses: (done: number, all: number) => ({
    zh: `继续，还是回家？${done}/${all} 选好了`,
    en: `Go on, or go home? ${done} of ${all} ready`,
  }),
  aloneInside: { zh: '只剩你一个人了，继续还是回家？', en: 'You are the last one inside. Go on, or go home?' },
  lastOne: (name: string) => ({ zh: `只剩 ${name} 一个人：继续，还是回家？`, en: `${name} is the last one inside. Go on, or go home?` }),
  on: { zh: '继续', en: 'Go on' },
  home: { zh: '回家', en: 'Go home' },
  keeps: (n: number) => ({ zh: `带走 ${n} 颗`, en: `Keep ${n}` }),
  keepsAtLeast: (n: number) => ({ zh: `至少带走 ${n} 颗`, en: `Keep at least ${n}` }),
  alone: (n: number) => ({ zh: `独自走有 ${n} 颗`, en: `${n} if you go alone` }),
  mayLose: (percent: number) => ({ zh: `${percent}% 会全丢`, en: `${percent}% to lose it all` }),
  safe: { zh: '下一扇门不会出事', en: 'Next door is safe' },
  oneMore: { zh: '再开一扇门', en: 'Open one more door' },
  toTheWayOut: (doors: number) =>
    doors === 1 ? { zh: '过了就是出口', en: 'Then the way out' } : { zh: `离出口还有 ${doors} 扇`, en: `${doors} doors to go` },

  guess: { zh: '你到家了。猜猜几个人回头？', en: 'You are home. How many turn back?' },
  guesses: (n: number, inside: number) => {
    if (n === 0) return { zh: '没人', en: 'None' };
    return n === VAULT_MAX_GUESS && inside > n ? { zh: `${n} 人以上`, en: `${n} or more` } : { zh: `${n} 人`, en: `${n}` };
  },
  guessedWrong: { zh: '这次没猜中', en: 'Not this time' },
  guessedRight: (n: number) => ({ zh: `猜对了！已经猜中 ${n} 次`, en: `You guessed right! ${n} so far` }),

  suspense: { zh: '大家的决定是……', en: 'And they decide…' },
  foundTheWayOut: { zh: '到出口了！', en: 'The way out!' },
  nobodyLeaves: { zh: '没有人回头！', en: 'Nobody turns back!' },
  youAreHome: (n: number) => ({ zh: `你带着 ${n} 颗到家了`, en: `You are home with ${gems(n).en}` }),
  timeUp: (n: number) => ({ zh: `时间到，你带着 ${n} 颗回家了`, en: `Time is up: you go home with ${gems(n).en}` }),
  youGoOn: { zh: '你继续往里走', en: 'You go on' },
  timedOut: { zh: '超时', en: 'time out' },

  again: (danger: VaultDanger) => ({ zh: `又是${DANGER[danger].zh}！`, en: `${DANGER[danger].en} again!` }),
  allLost: { zh: '还在里面的人，身上的全丢了', en: 'Everyone still inside loses what they carried' },
  youLose: (n: number) => ({ zh: `你丢了身上的 ${n} 颗`, en: `You lose the ${n} you carried` }),
  youWereSafe: { zh: '幸好你已经到家了', en: 'Good thing you were home' },
  lost: (n: number) => ({ zh: `丢了 ${n} 颗`, en: `Lost ${n}` }),

  camp: (n: number) => ({ zh: `第 ${n} 次探险结束`, en: `Expedition ${n} is over` }),
  nextUp: (pub: VaultPublicState) =>
    pub.expedition + 1 === pub.expeditions
      ? { zh: '接下来是最后一次探险', en: 'One last expedition comes next' }
      : { zh: `马上开始第 ${pub.expedition + 1} 次探险`, en: `Expedition ${pub.expedition + 1} is about to start` },
  allHome: { zh: '这次大家都平安到家', en: 'Everyone made it home this time' },
  gone: (danger: VaultDanger, left: number) => ({
    zh: `以后${DANGER[danger].zh}只剩 ${left} 处`,
    en: `${DANGER[danger].en}: only ${left} left from now on`,
  }),
  chests: { zh: '宝箱里', en: 'In the chests' },

  bag: { zh: '身上', en: 'Carried' },
  lostNow: { zh: '丢了', en: 'Lost' },
  floor: { zh: '地上', en: 'On the floor' },
  chest: { zh: '箱子', en: 'Chest' },
  inside: { zh: '在里面', en: 'Inside' },
  atHome: { zh: '到家了', en: 'Home' },
  nextDoor: { zh: '下一扇门', en: 'Next door' },
  lastDoor: { zh: '最后一扇门', en: 'Last door' },
  wayOut: { zh: '出口', en: 'Way out' },
  chance: { zh: '会出事', en: 'risk of disaster' },
  noDangerYet: { zh: '不会出事', en: 'is safe' },
  riskCount: ({ deadly, hidden }: { deadly: number; hidden: number }) => ({
    zh: `还藏着 ${hidden} 样东西，${deadly} 样会出事`,
    en: `${deadly} of ${hidden} things still hidden end it`,
  }),
  hiding: (n: number) =>
    n > 0 ? { zh: `藏着 ${n} 处`, en: `${n} hidden` } : { zh: '不会再来', en: 'None left' },
  trail: { zh: '走过的门', en: 'Doors so far' },
  closed: { zh: '还没开', en: 'Closed' },
  you: { zh: '你', en: 'You' },

  youWin: { zh: '你赢了！', en: 'You win!' },
  yourPlace: youFinished,
  results: { zh: '名次', en: 'Final places' },
  memories: {
    bestHaul: { zh: '一次带回最多', en: 'Biggest haul' },
    buried: { zh: '丢得最多', en: 'Lost the most' },
    goodGuesses: { zh: '最会看人', en: 'Reads people best' },
  },
  memory: {
    bestHaul: short,
    buried: short,
    goodGuesses: (n: number) => ({ zh: `猜中 ${n} 次`, en: `${n} right` }),
  },
};

const firstOf = (pub: VaultPublicState) => vaultPlaces(pub).filter((p) => p.place === 1);

export function leadText(pub: VaultPublicState, nameOf: (id: string) => string): LocalizedText {
  const first = firstOf(pub);
  const { total } = first[0];
  if (total === 0) return { zh: '大家的箱子都还空着', en: 'All the chests are still empty' };
  const who = people(first.map((p) => p.playerId), nameOf);
  return first.length > 1
    ? { zh: `${who.zh}并列第一，各有 ${total} 颗`, en: `${who.en} lead with ${gems(total).en} each` }
    : { zh: `${who.zh}领先，有 ${total} 颗`, en: `${who.en} leads with ${gems(total).en}` };
}

export function winnerText(pub: VaultPublicState, nameOf: (id: string) => string): LocalizedText {
  const first = firstOf(pub);
  const who = people(first.map((p) => p.playerId), nameOf);
  return { zh: `${who.zh}赢了！`, en: `${who.en} ${first.length > 1 ? 'win' : 'wins'}!` };
}

/** Who turned back, or got out at the far end. On a phone, `me` is spoken to directly. */
export function turnText(
  pub: VaultPublicState,
  turned: boolean,
  nameOf: (id: string) => string,
  me?: string,
): LocalizedText {
  const out = isWayOut(pub);
  if (!turned || !pub.turn) return out ? T.foundTheWayOut : T.suspense;
  const { homeIds } = pub.turn;
  if (homeIds.length === 0) return T.nobodyLeaves;
  const mine = me !== undefined && homeIds.includes(me);
  const who = mine ? youAnd(homeIds.filter((id) => id !== me), nameOf) : people(homeIds, nameOf);
  if (out) return { zh: `${who.zh}走出来了！`, en: `${who.en} made it out!` };
  return { zh: `${who.zh}回家了`, en: `${who.en} ${mine || homeIds.length > 1 ? 'go' : 'goes'} home` };
}

/** What those going home take along besides the gems they carried. */
export function turnDetail(turn: VaultTurn, rooms: readonly VaultRoom[]): LocalizedText {
  const { homeIds, floorShare, relics } = turn;
  if (homeIds.length === 0) return { zh: '所有人继续往里走', en: 'Everyone goes on' };
  if (homeIds.length > 1) {
    if (relicsOnFloor(rooms).length > 0) return { zh: '不止一个人走，宝物谁也拿不到', en: 'More than one leaves: nobody gets the relic' };
    if (floorShare > 0) return { zh: `每人从地上捡了 ${floorShare} 颗`, en: `With ${gems(floorShare).en} each from the floor` };
  }
  if (relics.length > 0) {
    return floorShare > 0
      ? { zh: `带走宝物和地上的 ${floorShare} 颗`, en: `With the relic and ${gems(floorShare).en} from the floor` }
      : { zh: '带走了宝物！', en: 'With the relic!' };
  }
  if (floorShare > 0) return { zh: `捡走了地上的 ${floorShare} 颗`, en: `With ${gems(floorShare).en} from the floor` };
  return { zh: '身上的宝石都进了箱子', en: 'The gems are safe in the chest' };
}
