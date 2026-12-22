import type { LocalizedText } from '../../../shared/types/common.js';
import {
  GD_BIG_JOKER,
  GD_KIND_NAMES,
  GD_MAX_ACE_FAILURES,
  GD_SMALL_JOKER,
  gdRankOfPower,
  type GuandanReading,
  type GuandanResult,
  type GuandanTeam,
} from '../../../shared/types/guandan.js';

const FACES: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const levelText = (rank: number) => FACES[rank] ?? String(rank);

export const rankText = (rank: number): LocalizedText => {
  if (rank === GD_SMALL_JOKER) return { zh: '小王', en: 'Black' };
  if (rank === GD_BIG_JOKER) return { zh: '大王', en: 'Red' };
  return { zh: levelText(rank), en: levelText(rank) };
};

const PLURALS: Record<number, string> = { 11: 'jacks', 12: 'queens', 13: 'kings', 14: 'aces', 15: 'black jokers', 16: 'red jokers' };
const plural = (rank: number) => PLURALS[rank] ?? `${rank}s`;

export const TEAM_NAMES: Record<GuandanTeam, LocalizedText> = {
  0: { zh: '红方', en: 'Red' },
  1: { zh: '蓝方', en: 'Blue' },
};

/** Such as "Straight, 9 high" or "三带二 · 三张 K". */
export function readingText({ kind, size, rank }: GuandanReading, level: number): LocalizedText {
  const name = GD_KIND_NAMES[kind];
  const printed = gdRankOfPower(rank, level);
  const main = rankText(printed);
  const top = levelText(rank);
  switch (kind) {
    case 'single':
      return { zh: `单张 ${main.zh}`, en: printed >= GD_SMALL_JOKER ? `${main.en} joker` : `Single ${main.en}` };
    case 'pair':
      return { zh: `一对 ${main.zh}`, en: `Pair of ${plural(printed)}` };
    case 'triple':
      return { zh: `三张 ${main.zh}`, en: `Three ${plural(printed)}` };
    case 'fullHouse':
      return { zh: `三带二 · 三张 ${main.zh}`, en: `Full house, three ${plural(printed)}` };
    case 'bomb':
      return { zh: `炸弹 · ${size} 张 ${main.zh}`, en: `Bomb, ${size} ${plural(printed)}` };
    case 'jokerBomb':
      return name;
    default:
      return { zh: `${name.zh} · 到 ${top}`, en: `${name.en} up to ${top}` };
  }
}

export const placeText = (place: number, doubleWin: boolean): LocalizedText => {
  if (doubleWin && place > 2) return { zh: '没出完', en: 'Still in' };
  return [
    { zh: '头游', en: '1st' },
    { zh: '二游', en: '2nd' },
    { zh: '三游', en: '3rd' },
    { zh: '末游', en: 'Last' },
  ][place - 1];
};

export function gainReason({ team, gain }: GuandanResult): LocalizedText {
  const { zh, en } = TEAM_NAMES[team];
  if (gain === 3) return { zh: `${zh}包下头游和二游`, en: `${en} came first and second` };
  if (gain === 2) return { zh: `${zh}拿下头游和三游`, en: `${en} came first and third` };
  return { zh: `${zh}拿下头游，搭档末游`, en: `${en} came first, but the partner came last` };
}

/** What the deal changed, in one line. */
export function resultHeadline({ team, before, after, gain }: GuandanResult): LocalizedText {
  const { zh, en } = TEAM_NAMES[team];
  const climbed = after[team] - before[team];
  if (climbed > 0) {
    return { zh: `${zh}升 ${climbed} 级`, en: `${en} climbs ${climbed} level${climbed > 1 ? 's' : ''}` };
  }
  if (gain > 1) return { zh: `${zh}赢下这一副，下一副打 A`, en: `${en} wins and plays its ace next` };
  if (climbed === 0) return { zh: `${zh}拿下头游，还是打 A`, en: `${en} comes first but stays at the ace` };
  const start = levelText(after[team]);
  return { zh: `${zh}退回 ${start}`, en: `${en} goes back to ${start}` };
}

export function aceFailureText(
  { aceFailedBy, sentBack, after }: GuandanResult,
  failures: readonly [number, number],
): LocalizedText | null {
  if (aceFailedBy === null) return null;
  const { zh, en } = TEAM_NAMES[aceFailedBy];
  if (!sentBack) {
    const count = T.aceFailures(failures[aceFailedBy]);
    return { zh: `${zh}${count.zh}`, en: `${en} ${count.en}` };
  }
  const start = levelText(after[aceFailedBy]);
  return {
    zh: `${zh}第 ${GD_MAX_ACE_FAILURES} 次没打过 A，退回 ${start}`,
    en: `${en} failed at the ace ${GD_MAX_ACE_FAILURES} times and goes back to ${start}`,
  };
}

export const T = {
  deal: (n: number) => ({ zh: `第 ${n} 副`, en: `Deal ${n}` }),
  playing: (level: number) => ({ zh: `打 ${levelText(level)}`, en: `Level ${levelText(level)}` }),
  oneDeal: { zh: '只打一副', en: 'One deal' },
  wild: { zh: '万能牌', en: 'Wild' },
  wildMark: { zh: '配', en: 'W' },
  aceFailures: (n: number) => ({
    zh: `打 A 失败 ${n}/${GD_MAX_ACE_FAILURES}`,
    en: `failed at the ace ${n}/${GD_MAX_ACE_FAILURES}`,
  }),
  failures: (n: number) => ({ zh: `失败 ${n}/${GD_MAX_ACE_FAILURES}`, en: `failed ${n}/${GD_MAX_ACE_FAILURES}` }),
  you: { zh: '你', en: 'You' },
  partner: { zh: '对家', en: 'Partner' },
  cards: (n: number) => ({ zh: `${n} 张`, en: n === 1 ? '1 card' : `${n} cards` }),
  passed: { zh: '不出', en: 'Pass' },
  timedOut: { zh: '超时', en: 'Out of time' },

  yourTurn: { zh: '轮到你：压过它，或者不出', en: 'Your turn: beat it or pass' },
  partnerAhead: { zh: '轮到你：对家最大，可以不出', en: 'Your partner is ahead, you can pass' },
  yourLead: { zh: '你先出，出什么都行', en: 'You lead: play anything' },
  yourTakeover: { zh: '对家出完了，你接风先出', en: 'Your partner is out: you lead' },
  turn: (name: string) => ({ zh: `轮到 ${name}`, en: `${name}’s turn` }),
  leads: (name: string) => ({ zh: `${name} 先出`, en: `${name} leads` }),
  takesOver: (name: string) => ({ zh: `接风：${name} 先出`, en: `${name} leads for the partner` }),
  waitFor: (name: string) => ({ zh: `等 ${name} 出牌`, en: `Waiting for ${name}` }),
  toBeat: (name: string, what: LocalizedText) => ({ zh: `最大：${name}，${what.zh}`, en: `To beat: ${name}, ${what.en}` }),
  freeLead: { zh: '新一轮，还没有人出牌', en: 'New trick, nothing to beat' },
  isOut: (name: string) => ({ zh: `${name} 出完了`, en: `${name} is out of cards` }),
  dealOver: { zh: '这一副打完了', en: 'The deal is over' },

  hint: { zh: '提示', en: 'Hint' },
  clear: { zh: '清空', en: 'Clear' },
  pass: { zh: '不出', en: 'Pass' },
  confirmPass: { zh: '确定不出', en: 'Sure?' },
  play: { zh: '出牌', en: 'Play' },
  playIt: ({ kind }: GuandanReading) => ({ zh: `出${GD_KIND_NAMES[kind].zh}`, en: GD_KIND_NAMES[kind].en }),

  myHand: { zh: '我的手牌', en: 'My hand' },
  tapToOpen: { zh: '点一下，看自己的牌', en: 'Tap to see your cards' },
  keepHidden: { zh: '别让旁边的人看到', en: 'Keep them from your neighbours' },
  cover: { zh: '盖住', en: 'Cover' },
  tapOrSwipe: { zh: '点选，或划过几张', en: 'Tap or swipe to select' },
  selected: (n: number) => ({ zh: `已选 ${n} 张`, en: `${n} selected` }),
  noCombination: { zh: '不成牌型', en: 'No combination' },
  tooLow: (what: LocalizedText) => ({ zh: `${what.zh}，压不过`, en: `${what.en}: too low` }),
  nothingBeats: { zh: '没有压得过的牌', en: 'Nothing here beats it' },
  otherReading: { zh: '换牌型', en: 'Read as' },
  byRank: { zh: '按点数', en: 'By rank' },
  byFlush: { zh: '同花顺', en: 'Flushes' },
  noFlush: { zh: '手里没有同花顺', en: 'No straight flush here' },

  giving: (names: string) => ({ zh: `${names} 进贡最大的牌`, en: `${names} give${names.includes(' & ') ? '' : 's'} the highest card` }),
  returning: (names: string) => ({ zh: `${names} 还一张小牌`, en: `${names} return${names.includes(' & ') ? '' : 's'} a low card` }),
  youGive: { zh: '进贡：交出最大的一张', en: 'Tribute: give your highest card' },
  youReturn: { zh: '还牌：选一张 10 或更小的', en: 'Give back a card of 10 or lower' },
  anySuit: { zh: '最大的牌已选好，同样大的可以换', en: 'Your highest card is selected' },
  brightCards: { zh: '亮着的牌都可以还', en: 'You can return any bright card' },
  give: { zh: '进贡这张', en: 'Give this card' },
  giveBack: { zh: '还这张', en: 'Give this card back' },
  gave: { zh: '进贡', en: 'gives' },
  gaveBack: { zh: '还牌', en: 'returns' },
  refused: (names: string) => ({
    zh: `抗贡：两张大王在 ${names} 手里，不用进贡`,
    en: `No tribute: ${names} hold${names.includes(' & ') ? '' : 's'} both red jokers`,
  }),

  continue: { zh: '继续', en: 'Continue' },
  waitContinue: (n: number) => ({ zh: `等其他人点继续（还差 ${n} 位）`, en: `Waiting for ${n} more to continue` }),
  nextDeal: { zh: '看完了就点继续', en: 'Tap continue when you are ready' },
  wins: (team: GuandanTeam, single: boolean) => ({
    zh: `${TEAM_NAMES[team].zh}${single ? '赢了' : '打过 A，赢下整场'}`,
    en: `${TEAM_NAMES[team].en} ${single ? 'wins' : 'gets past the ace and wins'}`,
  }),
  youWin: { zh: '你们赢了！', en: 'Your side wins!' },
  youLose: { zh: '这次对面赢了', en: 'The other side wins this time' },
  youFinished: (place: LocalizedText) => ({ zh: `你是${place.zh}`, en: `You finished ${place.en}` }),
  helpPartner: { zh: '牌出完了，看对家的', en: 'You are out. Now it is up to your partner' },
};

export const joinNames = (names: string[], lang: 'zh' | 'en') => names.join(lang === 'zh' ? '、' : ' & ');
