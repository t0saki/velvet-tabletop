import type { LocalizedText } from '../../../shared/types/common.js';
import {
  KAIJU_CARDS,
  KAIJU_RULES,
  kaijuFreePlace,
  readKaijuDice,
  type KaijuBeat,
  type KaijuCardObstacle,
  type KaijuEnding,
  type KaijuFace,
  type KaijuMonsterId,
  type KaijuPlace,
  type KaijuPublicState,
} from '../../../shared/types/kaiju.js';
import { youFinished } from '../../ui/results.js';
import { cardEffect, cardName } from './cards.js';

type NameOf = (id: string | null | undefined) => string;

export const MONSTER_NAMES: Record<KaijuMonsterId, LocalizedText> = {
  saurian: { zh: '轰隆角龙', en: 'Stompy' },
  kong: { zh: '独眼大毛', en: 'One-Eye' },
  squid: { zh: '鱿气冲天', en: 'Big Inky' },
  mecha: { zh: '铁皮罐头', en: 'Tin Titan' },
  bunny: { zh: '暴走兔兔', en: 'Mad Fluff' },
  moth: { zh: '扑棱蛾子', en: 'Dusty' },
};

export const PLACE_NAMES: Record<KaijuPlace, LocalizedText> = {
  city: { zh: '城里', en: 'City' },
  harbour: { zh: '港口', en: 'Harbour' },
};

const fameEn = (n: number) => `${n} fame`;
const join = (parts: LocalizedText[]): LocalizedText => ({
  zh: parts.map((p) => p.zh).join('，'),
  en: parts.map((p) => p.en).join(', '),
});

const listNames = (ids: string[], nameOf: NameOf): LocalizedText => ({
  zh: ids.map(nameOf).join('、'),
  en: ids.map(nameOf).join(ids.length === 2 ? ' and ' : ', '),
});

function hitsText(hits: Array<[id: string, damage: number]>, nameOf: NameOf): LocalizedText {
  const hurt = hits.filter(([, n]) => n > 0);
  if (hurt.length === 0) return { zh: '打不疼对面', en: 'hurts nobody' };
  const [[first, damage]] = hurt;
  if (hurt.length === 1) return { zh: `打 ${nameOf(first)} ${damage} 点`, en: `hits ${nameOf(first)} for ${damage}` };
  const same = hurt.every(([, n]) => n === damage);
  return same
    ? { zh: `打 ${hurt.length} 只各 ${damage} 点`, en: `hits ${hurt.length} rivals for ${damage} each` }
    : { zh: `打 ${hurt.length} 只最多 ${Math.max(...hurt.map(([, n]) => n))} 点`, en: `hits ${hurt.length} rivals for up to ${Math.max(...hurt.map(([, n]) => n))}` };
}

/** What the dice on the table would do if the player stopped now. */
export function outcomeText(pub: KaijuPublicState, nameOf: NameOf): LocalizedText {
  const me = pub.players.find((p) => p.playerId === pub.activeId);
  if (!me) return { zh: '', en: '' };
  const { fame, energy, heal, hits } = readKaijuDice(pub.players, me.playerId, pub.dice);
  const targets = Object.entries(hits);
  const claws = pub.dice.includes('claw');
  const parts: LocalizedText[] = [];
  if (fame > 0) parts.push({ zh: `+${fame} 名声`, en: `+${fameEn(fame)}` });
  if (energy > 0) parts.push({ zh: `+${energy} 电`, en: `+${energy} energy` });
  if (heal > 0) parts.push({ zh: `回 ${heal} 命`, en: `heals ${heal}` });
  if (targets.length > 0) parts.push(hitsText(targets, nameOf));
  else if (claws) parts.push({ zh: '爪子没人可打', en: 'nobody to claw' });
  if (parts.length === 0) parts.push({ zh: '什么都没有', en: 'nothing' });
  if (me.place === null && kaijuFreePlace(pub.players)) parts.push({ zh: '进城', en: 'then into the city' });
  return join(parts);
}

/** What the active player's dice would do to one other player, or 0. */
export const threatTo = (pub: KaijuPublicState, id: string | undefined): number =>
  (id && pub.activeId && readKaijuDice(pub.players, pub.activeId, pub.dice).hits[id]) || 0;

/** Buying a spare egg changes no life, being saved by it does. */
const isEggUsed = (beat: KaijuBeat): boolean => beat.card === 'spare_egg' && Boolean(beat.changes[beat.actorId]?.life);

function beatText(beat: KaijuBeat, nameOf: NameOf): LocalizedText {
  const name = nameOf(beat.actorId);
  const own = beat.changes[beat.actorId] ?? {};
  switch (beat.kind) {
    case 'turn':
      if (beat.returns) return { zh: `${name} 爬起来了，继续打！`, en: `${name} is back on their feet!` };
      return own.fame
        ? { zh: `${name} 守住了城，+${own.fame} 名声`, en: `${name} held the city: +${fameEn(own.fame)}` }
        : { zh: `轮到 ${name}`, en: `${name}’s turn` };
    case 'gain': {
      const parts: LocalizedText[] = [];
      if (own.fame) parts.push({ zh: `+${own.fame} 名声`, en: `+${fameEn(own.fame)}` });
      if (own.energy) parts.push({ zh: `+${own.energy} 电`, en: `+${own.energy} energy` });
      if (own.life) parts.push({ zh: `回 ${own.life} 命`, en: `heals ${own.life}` });
      const list = join(parts);
      return { zh: `${name}：${list.zh}`, en: `${name}: ${list.en}` };
    }
    case 'nothing':
      return { zh: `${name} 白忙一场`, en: `${name} gets nothing at all` };
    case 'claws': {
      const hits = Object.entries(beat.changes)
        .filter(([id, change]) => id !== beat.actorId && (change.life ?? 0) < 0)
        .map(([id, change]): [string, number] => [id, -change.life!]);
      const hit = hitsText(hits, nameOf);
      return hits.length > 0
        ? { zh: `${name} ${hit.zh}！`, en: `${name} ${hit.en}!` }
        : { zh: `铁鳞片挡住了 ${name} 的爪子`, en: `Iron Scales stop ${name}’s claws` };
    }
    case 'knockout': {
      const down = listNames(beat.downIds ?? [], nameOf);
      return { zh: `${down.zh} 被 ${name} 打倒了！`, en: `${name} knocks out ${down.en}!` };
    }
    case 'flight': {
      const { fledIds = [], stayedIds = [] } = beat;
      const parts: LocalizedText[] = [];
      if (fledIds.length > 0) {
        const who = listNames(fledIds, nameOf);
        parts.push({ zh: `${who.zh} 逃出城了`, en: `${who.en} ${fledIds.length > 1 ? 'flee' : 'flees'} the city` });
      }
      if (stayedIds.length > 0) {
        const who = listNames(stayedIds, nameOf);
        parts.push({ zh: `${who.zh} 硬扛，不走！`, en: `${who.en} ${stayedIds.length > 1 ? 'stand' : 'stands'} firm!` });
      }
      return join(parts);
    }
    case 'enter':
      return beat.place === 'harbour'
        ? { zh: `${name} 占了港口，+${KAIJU_RULES.enterFame} 名声`, en: `${name} takes the harbour: +${fameEn(KAIJU_RULES.enterFame)}` }
        : { zh: `${name} 进城了，+${KAIJU_RULES.enterFame} 名声`, en: `${name} enters the city: +${fameEn(KAIJU_RULES.enterFame)}` };
    case 'card': {
      const card = beat.card!;
      if (isEggUsed(beat)) {
        return { zh: `备用蛋救了 ${name}，还剩 ${KAIJU_CARDS.spare_egg.n} 命`, en: `A Spare Egg saves ${name}: ${KAIJU_CARDS.spare_egg.n} life left` };
      }
      return { zh: `${name} 买了「${cardName(card).zh}」`, en: `${name} buys ${cardName(card).en}` };
    }
  }
}

export const OBSTACLES: Record<KaijuCardObstacle, LocalizedText> = {
  energy: { zh: '电不够', en: 'Not enough energy' },
  life: { zh: '命不够掉', en: 'Too little life' },
  healthy: { zh: '你的命是满的', en: 'Full life already' },
  in_city: { zh: '你已经在城里', en: 'Already there' },
  nobody_in_city: { zh: '城里没有对手', en: 'No rival in the city' },
  nothing_to_take: { zh: '对手都没有', en: 'Rivals have none' },
};

function endingText(ending: KaijuEnding | null, winners: string[], nameOf: NameOf): LocalizedText {
  const who = listNames(winners, nameOf);
  switch (ending) {
    case 'last':
      return { zh: `只剩 ${who.zh} 还站着！`, en: `Only ${who.en} is left standing!` };
    case 'dawn':
      return winners.length > 1
        ? { zh: `天亮了，${who.zh} 并列第一！`, en: `Dawn breaks: ${who.en} share the win!` }
        : { zh: `天亮了，${who.zh} 赢了！`, en: `Dawn breaks: ${who.en} wins!` };
    default:
      return { zh: `${who.zh} 称霸全城！`, en: `${who.en} rules the city!` };
  }
}

export const T = {
  you: { zh: '你', en: 'You' },
  round: (n: number) => ({ zh: `第 ${n} / ${KAIJU_RULES.lastRound} 轮`, en: `Round ${n} of ${KAIJU_RULES.lastRound}` }),
  lastRound: { zh: '最后一轮，天快亮了', en: 'Last round before dawn' },
  goal: { zh: `先到 ${KAIJU_RULES.fameToWin} 名声就赢`, en: `First to ${KAIJU_RULES.fameToWin} fame wins` },
  life: { zh: '命', en: 'Life' },
  fame: { zh: '名声', en: 'Fame' },
  energy: { zh: '电', en: 'Energy' },
  down: { zh: '倒下了', en: 'Down' },
  out: { zh: '出局', en: 'Out' },
  empty: { zh: '没人', en: 'Empty' },
  hold: { zh: '守一轮', en: 'Hold' },

  choose: { zh: '挑一只怪兽，本事都一样', en: 'Pick a monster. They all fight the same.' },
  chosen: (left: number) => ({
    zh: `选好了，还差 ${left} 个人；想换也行`,
    en: `Picked. Waiting for ${left} more; you can still change.`,
  }),
  chooseWatch: (left: number) => ({ zh: `大家在挑怪兽，还差 ${left} 个人`, en: `Picking monsters: ${left} to go` }),
  chooseTv: { zh: '在手机上挑一只怪兽', en: 'Pick your monster on your phone' },

  yourTurn: { zh: '轮到你了，掷骰子！', en: 'Your turn: roll the dice!' },
  roll: { zh: '掷骰子', en: 'Roll' },
  rolling: { zh: '骰子还在滚', en: 'The dice are rolling' },
  yourDice: { zh: '这把就算数了', en: 'These dice count' },
  keepHint: { zh: '点骰子留下，其余重掷', en: 'Tap dice to keep' },
  ifStop: { zh: '现在停手：', en: 'If you stop: ' },
  reroll: (dice: number, left: number) => ({
    zh: `重掷 ${dice} 颗（剩 ${left} 次）`,
    en: `Reroll ${dice} (${left} left)`,
  }),
  stop: { zh: '停手', en: 'Stop' },
  stopSure: { zh: '就这样？', en: 'Sure?' },
  stopAll: { zh: '全留下，就这样', en: 'Keep them all' },
  loose: { zh: '重掷', en: 'Roll' },
  tray: { zh: '留下', en: 'Keep' },
  keepDie: (face: string, kept: boolean) => ({
    zh: `${face}，${kept ? '已留下，点一下重掷' : '点一下留下'}`,
    en: `${face}, ${kept ? 'kept, tap to reroll' : 'tap to keep'}`,
  }),
  youAreNext: { zh: '下一个是你', en: 'You are next' },
  turnOf: (name: string) => ({ zh: `轮到 ${name}`, en: `${name}’s turn` }),
  rolls: (name: string) => ({ zh: `${name} 掷骰子`, en: `${name} rolls` }),
  decides: (name: string, left: number) => ({
    zh: `${name} 挑骰子，还能掷 ${left} 次`,
    en: `${name} picks: ${left} ${left === 1 ? 'roll' : 'rolls'} left`,
  }),
  lastThrow: (name: string) => ({ zh: `${name} 掷出来了`, en: `${name}’s final dice` }),
  hasEnergy: (n: number) => ({ zh: `手里有 ${n} 电`, en: `${n} energy to spend` }),
  shops: (name: string) => ({ zh: `${name} 在挑能力牌`, en: `${name} is shopping` }),
  threat: (n: number) => ({ zh: `这把会打你 ${n} 点`, en: `These dice would hit you for ${n}` }),
  timedOut: { zh: '超时，就用这把', en: 'Time is up: these dice count' },

  fleeAsk: (name: string, attackers: number) =>
    attackers > 0
      ? { zh: `${name} 打了你。下回合前还有 ${attackers} 只能打你，逃吗？`, en: `${name} hit you. ${attackers} more can attack before your turn. Flee?` }
      : { zh: `${name} 打了你。下一个就是你，逃吗？`, en: `${name} hit you. You are next. Flee?` },
  fleeWait: (names: LocalizedText) => ({ zh: `${names.zh}，逃还是硬扛？`, en: `${names.en}: flee or stand firm?` }),
  fleeAnswered: { zh: '决定了，等另一只', en: 'Decided. Waiting for the other one.' },
  stay: { zh: '硬扛', en: 'Stand firm' },
  stayGain: { zh: `守到下回合 +${KAIJU_RULES.holdFame} 名声`, en: `+${fameEn(KAIJU_RULES.holdFame)} on your next turn` },
  staySure: { zh: '确定硬扛？', en: 'Stand firm?' },
  flee: { zh: '逃出城', en: 'Flee' },
  fleeGain: (name: string) => ({ zh: `让 ${name} 进城`, en: `${name} moves in` }),
  fleeSure: { zh: '确定逃走？', en: 'Really flee?' },
  fleeStakes: (attacker: string) => ({
    zh: `守到下回合 +${KAIJU_RULES.holdFame} 名声，逃走就让 ${attacker} 进城`,
    en: `Hold on for +${fameEn(KAIJU_RULES.holdFame)}, or let ${attacker} in`,
  }),
  fleeLate: { zh: '超时没选', en: 'No answer in time' },

  shopTitle: { zh: '能力牌', en: 'Power cards' },
  shopPrompt: (energy: number) => ({ zh: `你有 ${energy} 电，要买牌吗？`, en: `${energy} energy: buy a card?` }),
  buySure: (name: LocalizedText, cost: number) => ({
    zh: `再点一下：花 ${cost} 电买「${name.zh}」`,
    en: `Tap again: ${name.en} for ${cost} energy`,
  }),
  sweep: { zh: `换三张（${KAIJU_RULES.sweepCost} 电）`, en: `New cards (${KAIJU_RULES.sweepCost})` },
  sweepSure: { zh: `花 ${KAIJU_RULES.sweepCost} 电？`, en: `Pay ${KAIJU_RULES.sweepCost}?` },
  done: { zh: '不买了', en: 'Done' },
  once: { zh: '马上生效', en: 'At once' },
  lasts: { zh: '一直有效', en: 'Lasting' },
  cardsOf: (name: string) => ({ zh: `${name} 的能力牌`, en: `${name}’s power cards` }),
  noCards: { zh: '还没有能力牌', en: 'No power cards yet' },

  howDice: { zh: '骰子怎么算', en: 'What the dice do' },

  youWin: { zh: '你称霸全城！', en: 'You rule the city!' },
  yourPlace: youFinished,
  results: { zh: '名次', en: 'Final places' },
  dealt: (n: number) => ({ zh: `伤害 ${n}`, en: `${n} damage` }),
  knockouts: (n: number) => ({ zh: `打倒 ${n}`, en: n === 1 ? '1 KO' : `${n} KOs` }),
};

/** Says so when what is happening now was decided by the clock. */
export function lateNote({ phase, beat, timedOut }: KaijuPublicState): LocalizedText | null {
  if (phase !== 'resolve' || !beat) return null;
  if (beat.kind === 'flight') return beat.lateIds?.length ? T.fleeLate : null;
  return timedOut && ['gain', 'nothing', 'claws'].includes(beat.kind) ? T.timedOut : null;
}

/** The sentences leave spaces around names. In Chinese the word for "you" wants none. */
export const closeUpYou = (text: string): string => text.replace(/你 (?=[\u4e00-\u9fff「])/g, '你').replace(/(?<=[\u4e00-\u9fff]) 你/g, '你');

/** What the six faces do, for people who play for the first time. */
export const DICE_HELP: ReadonlyArray<{ faces: readonly KaijuFace[]; text: LocalizedText }> = [
  { faces: [3, 3, 3], text: { zh: '三个一样，是几就得几名声，多一个 +1', en: 'Three alike: their number in fame, +1 per extra' } },
  { faces: ['claw'], text: { zh: '在城外打城里的，在城里打城外的每一只', en: 'From outside hit the city, from inside everyone outside' } },
  { faces: ['heart'], text: { zh: '回 1 命，在城里不行', en: 'Heal 1, but not in the city' } },
  { faces: ['bolt'], text: { zh: '得 1 电，用来买能力牌', en: '1 energy, to buy power cards' } },
];

/** Where the match stands. */
export const roundTitle = ({ round }: KaijuPublicState): LocalizedText => {
  const now = round === KAIJU_RULES.lastRound ? T.lastRound : T.round(round);
  return { zh: `${now.zh} · ${T.goal.zh}`, en: `${now.en} · ${T.goal.en}` };
};

/** The headline, and for a card also what it does: phones have no stage to show it on. */
export function newsOf(pub: KaijuPublicState, nameOf: NameOf): LocalizedText {
  const headline = headlineOf(pub, nameOf);
  const { beat } = pub;
  if (pub.phase !== 'resolve' || !beat?.card || isEggUsed(beat)) return headline;
  const effect = cardEffect(beat.card);
  return { zh: `${headline.zh}：${effect.zh}`, en: `${headline.en}: ${effect.en}` };
}

/** The one line that says what is going on, on the TV and wherever a phone has nothing to decide. */
export function headlineOf(pub: KaijuPublicState, nameOf: NameOf): LocalizedText {
  const name = nameOf(pub.activeId);
  switch (pub.phase) {
    case 'choose':
      return T.chooseWatch(pub.players.filter((p) => !p.monster).length);
    case 'ready':
    case 'resolve':
      return pub.beat ? beatText(pub.beat, nameOf) : T.turnOf(name);
    case 'rolling':
      return T.rolls(name);
    case 'decide':
      return T.decides(name, pub.rollsLeft);
    case 'landed':
      return T.lastThrow(name);
    case 'flee': {
      const { askedIds, answeredIds } = pub.flight!;
      return T.fleeWait(listNames(askedIds.filter((id) => !answeredIds.includes(id)), nameOf));
    }
    case 'shop':
      return T.shops(name);
    case 'game_over': {
      const winners = (pub.rankings ?? []).filter((r) => r.place === 1).map((r) => r.playerId);
      return endingText(pub.ending, winners, nameOf);
    }
  }
}
