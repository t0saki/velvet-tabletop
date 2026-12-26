import type { LocalizedText } from '../../../shared/types/common.js';
import {
  ISLES_GUARD_TITLE_FROM,
  ISLES_HAND_LIMIT,
  ISLES_RESOURCES,
  ISLES_ROAD_TITLE_FROM,
  type IslesBuildable,
  type IslesCards,
  type IslesChanceKind,
  type IslesEvent,
  type IslesGain,
  type IslesPublicState,
  type IslesRanking,
  type IslesResource,
  type IslesTerrain,
} from '../../../shared/types/isles.js';
import { youFinished } from '../../ui/results.js';
import { landmarksShown, type FinaleStage } from './useFinale.js';

export type NameOf = (playerId: string) => string;

const say = (zh: string, en: string): LocalizedText => ({ zh, en });
const list = (items: string[], and: string, comma: string) =>
  items.length > 1 ? `${items.slice(0, -1).join(comma)}${and}${items.at(-1)}` : (items[0] ?? '');
const listZh = (items: string[]) => list(items, ' 和 ', '、');
const listEn = (items: string[]) => list(items, ' and ', ', ');
const names = (all: string[]) => say(listZh(all), listEn(all));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const RESOURCE_NAMES: Record<IslesResource, LocalizedText> = {
  wood: say('木材', 'wood'),
  brick: say('砖块', 'brick'),
  wool: say('羊毛', 'wool'),
  grain: say('麦子', 'grain'),
  ore: say('矿石', 'ore'),
};
export const TERRAIN_NAMES: Record<IslesTerrain, LocalizedText> = {
  wood: say('森林', 'forest'),
  brick: say('丘陵', 'hills'),
  wool: say('牧场', 'pasture'),
  grain: say('麦田', 'wheat field'),
  ore: say('山地', 'mountains'),
  desert: say('荒漠', 'desert'),
};
export const BUILD_NAMES: Record<IslesBuildable, LocalizedText> = {
  road: say('道路', 'Road'),
  village: say('村庄', 'Village'),
  town: say('城镇', 'Town'),
  chance: say('锦囊', 'Card'),
};
export const BUILD_HINTS: Record<IslesBuildable, LocalizedText> = {
  road: say('通向下一个村庄', 'Leads to your next village'),
  village: say('1 分，旁边的地给你产出', '1 point, and the land around it pays you'),
  town: say('村庄升级，共 2 分，产出翻倍', 'Upgrades a village: 2 points in all, double income'),
  chance: say('抽一张，随机的好处', 'Draw one for a surprise that helps you'),
};

export const CHANCE_TEXT: Record<IslesChanceKind, { name: LocalizedText; effect: LocalizedText }> = {
  guard: {
    name: say('护卫', 'Guard'),
    effect: say('把海盗赶到别的地方，再偷那里一个人的一张牌', 'Move the pirate somewhere else and steal a card from someone there'),
  },
  roads: { name: say('修路队', 'Road crew'), effect: say('免费修两段路', 'Build two roads for free') },
  harvest: { name: say('丰收', 'Good harvest'), effect: say('从银行拿任意两张资源', 'Take any two resources from the bank') },
  corner: {
    name: say('包揽', 'Clean sweep'),
    effect: say('说一种资源，别人手里的这种全归你', 'Name a resource. Everyone gives you all they have of it'),
  },
  landmark: {
    name: say('名胜', 'Landmark'),
    effect: say('值 1 分。别人看不到，结束时才亮出来', 'Worth 1 point. Nobody sees it until the end'),
  },
};

/** For example "2 wood and 1 ore". */
export function cardsText(cards: IslesCards): LocalizedText {
  const held = ISLES_RESOURCES.filter((r) => cards[r] > 0);
  return say(
    list(held.map((r) => `${cards[r]} ${RESOURCE_NAMES[r].zh}`), '和 ', '、'),
    listEn(held.map((r) => `${cards[r]} ${RESOURCE_NAMES[r].en}`)),
  );
}

/** One line per player who got something. */
export function gainsOf(gains: readonly IslesGain[], playerId: string): IslesCards {
  const cards = { wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
  for (const g of gains) if (g.playerId === playerId) cards[g.resource] += g.count;
  return cards;
}

export function eventText(e: IslesEvent, nameOf: NameOf): LocalizedText {
  const who = nameOf(e.playerId);
  const late = e.kind !== 'time_up' && 'timedOut' in e && e.timedOut;
  const lateZh = late ? '超时，自动' : '';
  const lateEn = late ? 'Time ran out: ' : '';
  switch (e.kind) {
    case 'quick_start':
      return say(`大家各有两座村庄，${who} 先掷骰子`, `Everybody has two villages. ${who} rolls first`);
    case 'settled':
      return e.what === 'village'
        ? say(`${who} ${lateZh}建起一座村庄`, `${lateEn}${who} settles a village`)
        : say(`${who} ${lateZh}修了一段路`, `${lateEn}${who} builds a road`);
    case 'threw': {
      if (e.sum === 7) return say(`${who} ${lateZh}掷出 7，海盗来了`, `${lateEn}${who} rolls a 7. The pirate is coming`);
      const ids = [...new Set(e.gains.map((g) => g.playerId))];
      const parts = ids.map((id) => {
        const cards = cardsText(gainsOf(e.gains, id));
        return say(`${nameOf(id)} 得 ${cards.zh}`, `${nameOf(id)} gets ${cards.en}`);
      });
      const nothing = say('没有人得到东西', 'nobody gets anything');
      const got = parts.length > 0 ? say(parts.map((p) => p.zh).join('，'), parts.map((p) => p.en).join('; ')) : nothing;
      const short = e.short.length > 0 ? names(e.short.map((r) => RESOURCE_NAMES[r].zh)).zh : '';
      const shortEn = names(e.short.map((r) => RESOURCE_NAMES[r].en)).en;
      return say(
        `${who} ${lateZh}掷出 ${e.sum}：${got.zh}${short && `。银行的${short}不够分`}`,
        `${lateEn}${who} rolls ${e.sum}: ${got.en}${shortEn && `. The bank is short of ${shortEn}`}`,
      );
    }
    case 'discarded':
      return say(`${who} ${lateZh}扔掉 ${e.count} 张牌`, `${lateEn}${who} drops ${plural(e.count, 'card')}`);
    case 'pirate': {
      if (late) return say(`${who} 超时，海盗留在原地`, `${who} ran out of time. The pirate stays where it is`);
      const byZh = e.byGuard ? '派出护卫，' : '';
      if (!e.victimId) {
        const byEn = e.byGuard ? 'sends a guard and ' : '';
        return say(`${who} ${byZh}移走海盗，没有人可偷`, `${who} ${byEn}moves the pirate. There is nobody to steal from`);
      }
      const byEn = e.byGuard ? 'sends a guard, ' : '';
      const from = nameOf(e.victimId);
      return say(`${who} ${byZh}移走海盗，偷了 ${from} 一张牌`, `${who} ${byEn}moves the pirate and steals a card from ${from}`);
    }
    case 'banked':
      return say(
        `${who} 用 ${e.count} ${RESOURCE_NAMES[e.give].zh}跟银行换了 1 ${RESOURCE_NAMES[e.get].zh}`,
        `${who} swaps ${e.count} ${RESOURCE_NAMES[e.give].en} for 1 ${RESOURCE_NAMES[e.get].en} at the bank`,
      );
    case 'traded': {
      const [give, want] = [cardsText(e.give), cardsText(e.want)];
      return say(
        `${who} 用 ${give.zh}换了 ${nameOf(e.withId)} 的 ${want.zh}`,
        `${who} gives ${nameOf(e.withId)} ${give.en} for ${want.en}`,
      );
    }
    case 'no_deal':
      return say(`${who} 没换成`, `${who} finds no deal`);
    case 'built':
      return {
        road: say(`${who} 修了一段路`, `${who} builds a road`),
        village: say(`${who} 盖了一座村庄`, `${who} builds a village`),
        town: say(`${who} 把村庄升成城镇`, `${who} turns a village into a town`),
        chance: say(`${who} 买了一张锦囊`, `${who} buys a chance card`),
      }[e.what];
    case 'played_roads':
      return say(`${who} 用了「修路队」，免费修 ${e.count} 段路`, `${who} plays Road crew: ${plural(e.count, 'free road')}`);
    case 'played_harvest': {
      const cards = cardsText(e.cards);
      return say(`${who} 用了「丰收」，拿了 ${cards.zh}`, `${who} plays Good harvest and takes ${cards.en}`);
    }
    case 'played_corner':
      return say(
        `${who} 用了「包揽」，收走大家的 ${e.count} ${RESOURCE_NAMES[e.resource].zh}`,
        `${who} plays Clean sweep and collects ${e.count} ${RESOURCE_NAMES[e.resource].en}`,
      );
    case 'title':
      return e.title === 'road'
        ? say(`${who} 拿下「最长的路」，${e.count} 段，+2 分`, `${who} takes the longest road with ${e.count}: +2 points`)
        : say(`${who} 拿下「最多护卫」，${e.count} 名，+2 分`, `${who} takes the most guards with ${e.count}: +2 points`);
    case 'title_lost':
      return say(`${who} 的路断了，「最长的路」暂时没有主人`, `${who}’s road is cut. Nobody has the longest road for now`);
    case 'time_up':
      return say(`${who} 的时间到了`, `${who} is out of time`);
  }
}

export const T = {
  /** The end of the last round is only worth a word when it is near. The corner of the island on a phone has room for little more. */
  round: (n: number, of: number) => {
    if (n >= of) return say('最后一轮', 'Last round');
    return n >= of - 2 ? say(`第 ${n}/${of} 轮`, `Round ${n}/${of}`) : say(`第 ${n} 轮`, `Round ${n}`);
  },
  goal: (n: number) => say(`先到 ${n} 分赢`, `Goal: ${n} points`),
  results: say('结算', 'Final result'),
  you: say('你', 'You'),

  // Settling
  setUp: say('安家落户', 'Settling in'),
  pickVillage: (nth: number) =>
    nth === 1 ? say('选第一座村庄的位置', 'Place your first village') : say('选第二座村庄的位置', 'Place your second village'),
  pickVillageHint: (nth: number) =>
    nth === 1
      ? say('掷出旁边的数字就得资源，星星最好', 'It earns when a number beside it is rolled. Stars are best')
      : say('它会马上给你旁边每块地的资源', 'It pays you at once for all the land around it'),
  pickRoad: say('从村庄修一段路', 'Build a road next to it'),
  pickRoadHint: say('朝白圈修，那里还能盖村庄', 'Head for a white ring: there is room for a village'),
  helpMe: say('帮我选', 'Pick for me'),
  settleHere: say('在这里安家', 'Settle here'),
  roadHere: say('修在这里', 'Build here'),
  waitSettle: (name: string) => say(`等 ${name} 选位置`, `Waiting for ${name} to choose a place`),
  tvSettle: (name: string, nth: number) => say(`${name} 选第 ${nth === 1 ? '一' : '二'}座村庄的位置`, `${name} is choosing village ${nth} of 2`),
  tvSettleRoad: (name: string) => say(`${name} 修第一段路`, `${name} is building a road`),
  opening: say('大家都安顿好了，马上开始', 'Everybody has settled. Here we go'),

  // Rolling
  yourRoll: say('轮到你，掷骰子', 'Your turn: roll the dice'),
  roll: say('掷骰子', 'Roll'),
  turnOf: (name: string) => say(`轮到 ${name}`, `${name}’s turn`),
  waitRoll: (name: string) => say(`等 ${name} 掷骰子`, `Waiting for ${name} to roll`),
  rolling: (name: string) => say(`${name} 掷骰子…`, `${name} rolls the dice…`),
  rolled: (n: number) => say(`${n} 点！`, `It’s ${n}!`),
  rolledBy: (name: string, n: number) => say(`${name} 掷出 ${n}`, `${name} rolled ${n}`),
  pirateComes: say('7 点！海盗来了', 'A 7! The pirate is coming'),
  youGet: (cards: LocalizedText) => say(`你得到 ${cards.zh}`, `You get ${cards.en}`),
  youGetNothing: say('这次没有你的', 'Nothing for you this time'),

  // Seven
  dropHalf: (have: number, drop: number) =>
    say(`你有 ${have} 张牌，超过 ${ISLES_HAND_LIMIT} 张，要扔掉 ${drop} 张`, `You hold ${have} cards, more than ${ISLES_HAND_LIMIT}. Drop ${drop}`),
  dropMore: (n: number) => say(`还要选 ${n} 张`, `Choose ${n} more`),
  drop: (n: number) => say(`扔掉这 ${n} 张`, `Drop these ${n}`),
  mustDrop: (n: number) => say(`要扔 ${n} 张`, `Has to drop ${n}`),
  waitDrop: (all: string[]) => say(`等 ${names(all).zh} 扔掉一半的牌`, `Waiting for ${names(all).en} to drop half their cards`),
  tvDrop: say(`超过 ${ISLES_HAND_LIMIT} 张牌的，扔掉一半`, `More than ${ISLES_HAND_LIMIT} cards? Drop half`),
  movePirate: say('把海盗派到哪块地？', 'Where do you send the pirate?'),
  movePirateHint: say('那里不再产出，你还能偷一张牌', 'That land stops producing, and you steal a card'),
  pirateHere: (land: LocalizedText, hit: LocalizedText[]) =>
    hit.length > 0
      ? say(`${land.zh} 停产，影响 ${listZh(hit.map((h) => h.zh))}`, `Stops ${land.en}. It hurts ${listEn(hit.map((h) => h.en))}`)
      : say(`${land.zh} 停产，旁边没有人`, `Stops ${land.en}. Nobody lives there`),
  yourself: say('你自己', 'you'),
  stealFrom: (name: string) => say(`偷 ${name}`, `Steal from ${name}`),
  cardsHeld: (n: number) => say(`${n} 张`, plural(n, 'card')),
  stealNobody: say('放这里，没有人可偷', 'Put it here, steal nothing'),
  waitPirate: (name: string) => say(`等 ${name} 移动海盗`, `Waiting for ${name} to move the pirate`),
  tvPirate: (name: string) => say(`${name} 把海盗派到哪里？`, `Where will ${name} send the pirate?`),
  youStole: (r: IslesResource) => say(`你偷到 1 ${RESOURCE_NAMES[r].zh}`, `You stole 1 ${RESOURCE_NAMES[r].en}`),
  youLost: (r: IslesResource) => say(`你被偷走 1 ${RESOURCE_NAMES[r].zh}`, `You lost 1 ${RESOURCE_NAMES[r].en}`),

  // Building
  yourAct: say('轮到你：亮着的现在就能盖', 'Your turn: build what is lit, or trade'),
  yourActPoor: say('还盖不了：交换，或结束回合', 'You can’t build yet. Trade, or end your turn'),
  yourFreeRoads: (n: number) => say(`还能免费修 ${n} 段路`, `${n === 1 ? '1 free road' : `${n} free roads`} to build`),
  waitAct: (name: string) => say(`${name} 在建造和交换`, `${name} is building and trading`),
  chooseRoad: say('在亮的地方选一段路', 'Choose one of the lit paths'),
  chooseVillage: say('在亮的路口选一处', 'Choose one of the lit corners'),
  chooseTown: say('把哪座村庄升成城镇？', 'Which village becomes a town?'),
  buildHere: { road: say('修在这里', 'Build here'), village: say('盖在这里', 'Build here'), town: say('升级这座', 'Upgrade this one') },
  cancel: say('先不了', 'Not now'),
  free: say('免费', 'Free'),
  endTurn: say('结束回合', 'End turn'),
  forfeitRoads: say('免费的路还没修', 'Free roads are left'),
  buyCard: say('买一张锦囊？', 'Buy a chance card?'),
  buyIt: say('买一张', 'Buy one'),
  noRoom: {
    road: say('现在没有能修路的地方', 'There is nowhere to build a road now'),
    village: say('先把路修到一个空路口，离别的村庄至少两段路', 'First reach a free corner by road, two paths away from any village'),
    town: say('先要有一座村庄', 'You need a village first'),
    chance: say('锦囊已经抽完了', 'There are no chance cards left'),
  },
  stillMissing: (cards: LocalizedText) => say(`还差 ${cards.zh}`, `Missing ${cards.en}`),
  askForIt: say('找人换', 'Ask the table'),

  // Between turns
  yourExtra: say('你现在也能盖，不用等到自己的回合', 'You may build now, before your turn comes'),
  waitExtra: say('其他人也可以趁现在盖', 'The others may build now too'),
  pass: say('不用', 'No, thanks'),
  rest: say('轮到我之前别再问', 'Not until my turn'),

  // Trading
  trade: say('交换', 'Trade'),
  tradeTitle: say('交换资源', 'Trade'),
  withPlayers: say('跟大家换', 'With players'),
  withBank: say('跟银行换', 'With the bank'),
  iGive: say('我给', 'I give'),
  iWant: say('我要', 'I want'),
  less: (r: IslesResource) => say(`少 1 ${RESOURCE_NAMES[r].zh}`, `1 less ${RESOURCE_NAMES[r].en}`),
  chooseTerms: say('选好你给什么、要什么', 'Choose what you give and what you want'),
  ask: say('问大家', 'Ask everyone'),
  offersLeft: (n: number) => say(`这回合还能问 ${n} 次`, `${plural(n, 'offer')} left this turn`),
  noOffersLeft: say('这回合问完了', 'No offers left this turn'),
  bankGives: say('给银行', 'Give the bank'),
  bankTakes: say('换成 1 张', 'Get one of'),
  bankHint: say('平时 4 换 1。村庄在港口旁边，换得更便宜。', 'Usually 4 for 1. A village at a harbour makes it cheaper.'),
  bankSwap: (give: IslesResource, n: number, get: IslesResource) =>
    say(`${n} ${RESOURCE_NAMES[give].zh} 换 1 ${RESOURCE_NAMES[get].zh}`, `${n} ${RESOURCE_NAMES[give].en} for 1 ${RESOURCE_NAMES[get].en}`),
  swap: say('换', 'Swap'),
  offerFrom: (name: string) => say(`跟 ${name} 换吗？`, `Trade with ${name}?`),
  youGive: say('你给', 'You give'),
  youReceive: say('你得', 'You get'),
  yes: say('换', 'Yes'),
  no: say('不换', 'No'),
  counter: say('还价', 'Counter'),
  counterTitle: say('你想怎么换？', 'Your terms'),
  sendCounter: say('还价', 'Send'),
  cannotGive: (cards: LocalizedText) => say(`你没有 ${cards.zh}`, `You do not have ${cards.en}`),
  answered: (name: string) => say(`等 ${name} 挑一个人`, `Waiting for ${name} to pick someone`),
  waitAnswers: say('等大家回应', 'Waiting for answers'),
  pickPartner: say('跟谁换？', 'Trade with whom?'),
  acceptWith: (name: string) => say(`跟 ${name} 换`, `Trade with ${name}`),
  withdraw: say('不换了', 'Never mind'),
  offerTerms: (give: LocalizedText, want: LocalizedText) => say(`给 ${give.zh}，要 ${want.zh}`, `Gives ${give.en}, wants ${want.en}`),
  tvOffer: (name: string) => say(`${name} 想换`, `${name} wants to trade`),
  inExchangeFor: say('换', 'for'),
  thinking: say('在想', 'Thinking'),
  tvGives: say('给', 'Gives'),
  tvWants: say('要', 'Wants'),

  // Chance cards
  chance: say('我的锦囊', 'My cards'),
  chanceTitle: say('你的锦囊', 'Your chance cards'),
  chanceRule: say('一个回合可以用一张，掷骰子之前也行。', 'You may use one per turn, even before you roll.'),
  noChance: say('还没有锦囊。买一张要羊毛、麦子、矿石各 1。', 'None yet. One costs 1 wool, 1 grain and 1 ore.'),
  fresh: say('刚买的，下个回合能用', 'New: ready on your next turn'),
  usedOne: say('这回合已经用过一张', 'You already used one this turn'),
  notYourTurn: say('轮到你时可以用', 'Ready on your turn'),
  useIt: say('用', 'Use'),
  chooseTwo: say('选两张', 'Choose two'),
  chooseKind: say('选一种', 'Choose one'),
  take: (cards: LocalizedText) => say(`拿 ${cards.zh}`, `Take ${cards.en}`),
  collect: (r: IslesResource) => say(`收走大家的${RESOURCE_NAMES[r].zh}`, `Collect everyone’s ${RESOURCE_NAMES[r].en}`),

  // Players
  hiddenPoints: (n: number) => say(`含名胜 ${n} 分`, `${n} from landmarks`),
  cards: say('手牌', 'cards'),
  chanceCards: say('锦囊', 'chance'),
  roads: say('路长', 'road'),
  guards: say('护卫', 'guards'),
  titleRoad: say(`最长的路：连续 ${ISLES_ROAD_TITLE_FROM} 段以上，2 分`, `Longest road: ${ISLES_ROAD_TITLE_FROM} or more in a row, 2 points`),
  titleGuards: say(`最多护卫：用过 ${ISLES_GUARD_TITLE_FROM} 名以上，2 分`, `Most guards: ${ISLES_GUARD_TITLE_FROM} or more used, 2 points`),
  history: say('刚才发生的', 'What happened'),
  costs: say('要花什么', 'What things cost'),
  harbourRule: say('村庄挨着港口，就能按牌子上的比例跟银行换。', 'A village at a harbour lets you swap at the rate on its sign.'),
  numberRule: say('圆牌上的数字掷出来，旁边的每座村庄得 1 张，城镇得 2 张。小点越多越常见。', 'When a number is rolled, every village next to it gets 1 card, a town 2. More dots, more often.'),
  zoomIn: say('放大', 'Zoom in'),
  zoomOut: say('看全图', 'Whole island'),

  // Away
  away: say('不在', 'Away'),
  awayPrompt: say('你超时了，之后会很快跳过你', 'You ran out of time, so your turns are now skipped quickly'),
  back: say('我回来了', 'I’m back'),

  // The end
  landmarksTell: (name: string) => say(`${name} 翻开藏着的名胜…`, `${name} turns over the hidden landmarks…`),
  reached: (name: string, n: number) => say(`${name} 到 ${n} 分了！`, `${name} has reached ${n} points!`),
  lastRoundOver: say('最后一轮结束，看看谁分最高', 'The last round is over. Who has the most?'),
  landmarkOwners: (owners: string[]) => say(`名胜：${owners.join('，')}`, `Landmarks: ${owners.join(', ')}`),
  landmarks: (n: number) => say(`名胜 +${n}`, `Landmarks +${n}`),
  wins: (all: string[]) => (all.length > 1 ? say(`${listZh(all)} 并列第一`, `${listEn(all)} share first place`) : say(`${all[0]} 赢下了这座岛！`, `${all[0]} wins the island!`)),
  youWin: say('你赢下了这座岛！', 'You win the island!'),
  yourPlace: youFinished,
};

/** The announcement of the finale. Points that were hidden until now get a moment of their own. */
export function finaleText(
  { winnerId, players, target }: Pick<IslesPublicState, 'winnerId' | 'players' | 'target'>,
  stage: FinaleStage,
  nameOf: NameOf,
): LocalizedText {
  const winner = players.find((p) => p.playerId === winnerId);
  if (!winner) return T.lastRoundOver;
  const name = nameOf(winner.playerId);
  const points = winner.points + landmarksShown(winner, stage);
  return points >= target ? T.reached(name, points) : T.landmarksTell(name);
}

/** Where somebody's points come from. */
export function scoreParts(r: IslesRanking): LocalizedText[] {
  return [
    r.villages > 0 && say(`村庄 ${r.villages}`, plural(r.villages, 'village')),
    r.towns > 0 && say(`城镇 ${r.towns}×2`, `${plural(r.towns, 'town')} ×2`),
    r.road && say('最长的路 2', 'longest road 2'),
    r.guards && say('最多护卫 2', 'most guards 2'),
    r.landmarks > 0 && say(`名胜 ${r.landmarks}`, plural(r.landmarks, 'landmark')),
  ].filter((part) => part !== false);
}
