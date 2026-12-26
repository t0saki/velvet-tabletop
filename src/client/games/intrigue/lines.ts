import type { LocalizedText } from '../../../shared/types/common.js';
import {
  INTRIGUE_COPIES,
  INTRIGUE_MOVES,
  INTRIGUE_MUST_BANISH,
  intrigueOpenCount,
  type IntrigueChallenge,
  type IntrigueLossReason,
  type IntrigueMove,
  type IntriguePlay,
  type IntriguePublicState,
  type IntrigueRole,
} from '../../../shared/types/intrigue.js';
import { LOSS_REASON, MOVE_NAME, ROLE_NAME, T, coinsText, withArticle } from './text.js';

/** What is happening at the table, told in sentences. */
type NameOf = (id: string | null | undefined) => string;

/** The move as a sentence, the way the actor says it. */
export function moveLine({ actorId, move, targetId }: IntriguePlay, name: NameOf): LocalizedText {
  const who = name(actorId);
  const whom = name(targetId);
  switch (move) {
    case 'wages':
      return { zh: `${who} 领俸，拿 1 枚金币`, en: `${who} takes wages: 1 coin` };
    case 'aid':
      return { zh: `${who} 求援，想拿 2 枚金币`, en: `${who} asks for aid: 2 coins` };
    case 'banish':
      return { zh: `${who} 付 7 枚金币，放逐 ${whom}`, en: `${who} pays 7 coins to banish ${whom}` };
    case 'treasurer':
      return { zh: `${who} 自称司库，拿 3 枚金币`, en: `${who} claims the Treasurer: 3 coins` };
    case 'assassin':
      return { zh: `${who} 自称刺客，要刺杀 ${whom}`, en: `${who} claims the Assassin and goes for ${whom}` };
    case 'thief':
      return { zh: `${who} 自称窃贼，要拿 ${whom} 2 枚`, en: `${who} claims the Thief: 2 coins from ${whom}` };
    case 'envoy':
      return { zh: `${who} 自称信使，要换牌`, en: `${who} claims the Envoy to swap cards` };
  }
}

const WHAT_IS_BLOCKED: Partial<Record<IntrigueMove, LocalizedText>> = {
  aid: { zh: '拦下求援', en: 'to stop the aid' },
  assassin: { zh: '挡下刺客', en: 'to stop the assassin' },
  thief: { zh: '拦住窃贼', en: 'to stop the thief' },
};

export function blockLine({ move, block }: IntriguePlay, name: NameOf): LocalizedText {
  const { playerId, role: claimed } = block!;
  const role = ROLE_NAME[claimed];
  const what = WHAT_IS_BLOCKED[move]!;
  return {
    zh: `${name(playerId)} 自称${role.zh}，${what.zh}`,
    en: `${name(playerId)} claims the ${role.en} ${what.en}`,
  };
}

export const challengeLine = ({ challengerId, accusedId, role }: IntrigueChallenge, name: NameOf): LocalizedText => ({
  zh: `${name(challengerId)} 不信：${name(accusedId)} 真有${ROLE_NAME[role].zh}吗？`,
  en: `${name(challengerId)} doubts it: does ${name(accusedId)} have ${withArticle(role)}?`,
});

export const proofLine = ({ accusedId, role, truthful }: IntrigueChallenge, name: NameOf): LocalizedText =>
  truthful
    ? { zh: `真有！${name(accusedId)} 亮出了${ROLE_NAME[role].zh}`, en: `True! ${name(accusedId)} shows the ${ROLE_NAME[role].en}` }
    : { zh: `没有！${name(accusedId)} 在吹牛`, en: `A lie! ${name(accusedId)} has no ${ROLE_NAME[role].en}` };

/** What the answer to a challenge leads to. */
export function proofConsequence(
  { challengerId, accusedId, truthful, on }: IntrigueChallenge,
  move: IntrigueMove,
  name: NameOf,
): LocalizedText {
  if (truthful) {
    return {
      zh: `${name(challengerId)} 丢 1 张牌，${name(accusedId)} 换一张新牌`,
      en: `${name(challengerId)} loses a card, ${name(accusedId)} gets a new one`,
    };
  }
  const { cost } = INTRIGUE_MOVES[move];
  const off =
    on === 'block'
      ? { zh: '这次没拦住', en: 'and the block fails' }
      : cost > 0
        ? { zh: `这一步作废，${cost} 枚退回`, en: `the move is off, ${cost} coins come back` }
        : { zh: '这一步作废', en: 'and the move is off' };
  return { zh: `${name(accusedId)} 丢 1 张牌，${off.zh}`, en: `${name(accusedId)} loses a card, ${off.en}` };
}

export function outcomeLine(play: IntriguePlay, name: NameOf): LocalizedText {
  const who = name(play.actorId);
  const whom = name(play.targetId);
  if (play.result === 'blocked') {
    const blocker = name(play.block?.playerId);
    return play.move === 'assassin'
      ? { zh: `${blocker} 挡下了刺客，3 枚金币白付了`, en: `${blocker} stopped the assassin. The 3 coins are gone.` }
      : { zh: `${blocker} 拦下了 ${who}`, en: `${blocker} stopped ${who}` };
  }
  if (play.move === 'wages') return moveLine(play, name);
  if (play.move === 'envoy') return { zh: `${who} 换好了牌`, en: `${who} has swapped cards` };
  if (play.move === 'thief') {
    return play.coins
      ? { zh: `${who} 从 ${whom} 那里拿走 ${coinsText(play.coins).zh}`, en: `${who} takes ${coinsText(play.coins).en} from ${whom}` }
      : { zh: `${whom} 已经出局，没有金币可拿`, en: `${whom} is out and has no coins left` };
  }
  if (play.coins) return { zh: `${who} 拿到 ${coinsText(play.coins).zh}`, en: `${who} gets ${coinsText(play.coins).en}` };
  return { zh: `${whom} 已经出局，刺客白跑一趟`, en: `${whom} is already out. The assassin came for nothing.` };
}

/** One finished turn in one line. */
export function logLine(play: IntriguePlay, name: NameOf): LocalizedText {
  const losses = play.losses.map(({ playerId, role, out }) => ({
    zh: `${name(playerId)} ${out ? '出局' : `丢了${ROLE_NAME[role].zh}`}`,
    en: `${name(playerId)} ${out ? 'is out' : `loses ${withArticle(role)}`}`,
  }));
  const target = play.targetId ? ` → ${name(play.targetId)}` : '';
  const end =
    play.result === 'blocked'
      ? { zh: `被${ROLE_NAME[play.block!.role].zh}拦下`, en: `blocked by ${withArticle(play.block!.role)}` }
      : play.result === 'exposed'
        ? { zh: '被拆穿', en: 'caught' }
        : play.coins
          ? { zh: `+${play.coins}`, en: `+${play.coins}` }
          : null;
  const parts = [end, ...losses].filter((part) => part !== null);
  const join = (lang: 'zh' | 'en', comma: string) =>
    [`${name(play.actorId)} ${MOVE_NAME[play.move][lang]}${target}`, ...parts.map((p) => p[lang])].join(comma);
  return { zh: join('zh', '，'), en: join('en', ', ') };
}

export const mustBanish = (pub: IntriguePublicState, id: string | null) =>
  id !== null && pub.players[id].coins >= INTRIGUE_MUST_BANISH;

/** Where nobody can do anything, the clock is of no interest. */
const SHOWS_ONLY: readonly IntriguePublicState['phase'][] = ['challenge', 'proof', 'card_lost', 'outcome'];
export const clockToShow = (pub: IntriguePublicState) => (SHOWS_ONLY.includes(pub.phase) ? undefined : pub.phaseDeadline);

/** What the TV says large, and every phone in its first panel. */
export function headline(pub: IntriguePublicState, name: NameOf): LocalizedText {
  const { play } = pub;
  switch (pub.phase) {
    case 'peek':
      return T.lookFirst;
    case 'turn':
      return mustBanish(pub, pub.currentPlayerId)
        ? { zh: `${name(pub.currentPlayerId)} 满 10 枚，必须放逐一个人`, en: `${name(pub.currentPlayerId)} has 10 coins and must banish somebody` }
        : { zh: `轮到 ${name(pub.currentPlayerId)}`, en: `${name(pub.currentPlayerId)} to move` };
    case 'claim':
      return moveLine(play!, name);
    case 'last_word':
      return { zh: `${name(play!.targetId)} 还能拦一次`, en: `${name(play!.targetId)} may still block` };
    case 'block':
      return blockLine(play!, name);
    case 'challenge':
      return challengeLine(play!.challenges.at(-1)!, name);
    case 'proof':
      return proofLine(play!.challenges.at(-1)!, name);
    case 'lose_card':
      return { zh: `${name(pub.losing!.playerId)} 要翻开一张牌`, en: `${name(pub.losing!.playerId)} has to turn a card up` };
    case 'card_lost': {
      const { playerId, role, out } = play!.losses.at(-1)!;
      return out
        ? { zh: `${name(playerId)} 出局`, en: `${name(playerId)} is out` }
        : { zh: `${name(playerId)} 丢了${ROLE_NAME[role].zh}`, en: `${name(playerId)} loses ${withArticle(role)}` };
    }
    case 'exchange':
      return { zh: `${name(play!.actorId)} 在挑牌`, en: `${name(play!.actorId)} is choosing cards` };
    case 'outcome':
      return outcomeLine(play!, name);
    case 'game_over':
      return T.winner(name(pub.rankings?.[0]?.playerId));
  }
}

/** How far somebody is from the one thing nobody can stop. */
export function banishText(coins: number): LocalizedText {
  const missing = INTRIGUE_MOVES.banish.cost - coins;
  return missing > 0
    ? { zh: `再有 ${missing} 枚就能放逐`, en: `${missing} more to banish` }
    : { zh: '够放逐一个人了', en: 'Enough to banish' };
}

/** Why somebody loses a card, and who did it to them. */
function lossLine(play: IntriguePlay, reason: IntrigueLossReason, name: NameOf): LocalizedText {
  const who = name(play.actorId);
  const whom = name(play.targetId);
  if (reason === 'assassin') return { zh: `${who} 的刺客得手了`, en: `${who}’s assassin struck` };
  if (reason !== 'banish') return LOSS_REASON[reason];
  return play.timedOut
    ? { zh: `${who} 超时，自动放逐最有钱的 ${whom}`, en: `${who} ran out of time: the richest, ${whom}, is banished` }
    : moveLine(play, name);
}

/** The strongest evidence there is: they have been caught without this card, or how many of its kind lie face up. */
function believe(pub: IntriguePublicState, claimantId: string, role: IntrigueRole): LocalizedText {
  if (pub.players[claimantId].claims.some((c) => c.role === role && c.exposed)) return T.believeCaught;
  const open = intrigueOpenCount(pub, role);
  if (open === 0) return T.believe;
  return open === INTRIGUE_COPIES ? T.believeNone(role) : T.believeSome(role, open);
}

/** The line below the headline: what is at stake, or why it happened. */
export function subline(pub: IntriguePublicState, name: NameOf): LocalizedText | null {
  const { play } = pub;
  switch (pub.phase) {
    case 'peek':
      return T.lookHint;
    case 'claim':
      return play!.move === 'aid' ? T.aidOpen : believe(pub, play!.actorId, play!.move as IntrigueRole);
    case 'last_word':
      return play!.move === 'assassin' ? T.lastWordAssassin : T.lastWordThief;
    case 'block':
      return believe(pub, play!.block!.playerId, play!.block!.role);
    case 'challenge':
      return T.stakes;
    case 'proof':
      return proofConsequence(play!.challenges.at(-1)!, play!.move, name);
    case 'lose_card':
      return lossLine(play!, pub.losing!.reason, name);
    case 'card_lost': {
      const { reason, timedOut } = play!.losses.at(-1)!;
      return timedOut ? T.cardByClock : lossLine(play!, reason, name);
    }
    case 'outcome':
      return play!.timedOut ? T.byClock : null;
    case 'turn':
      return banishText(pub.players[pub.currentPlayerId!].coins);
    default:
      return null;
  }
}

/** The same news for somebody it is about, or null where the headline will do. */
export function newsFor(pub: IntriguePublicState, me: string, name: NameOf): LocalizedText | null {
  const { play } = pub;
  switch (pub.phase) {
    case 'challenge':
    case 'proof':
      return challengeNews(play!.challenges.at(-1)!, me, name);
    case 'card_lost': {
      const { playerId, role, out } = play!.losses.at(-1)!;
      if (playerId !== me) return null;
      return out ? { zh: '你出局了', en: 'You are out' } : { zh: `你丢了${ROLE_NAME[role].zh}`, en: `You lose ${withArticle(role)}` };
    }
    case 'outcome':
      return outcomeNews(play!, me, name);
    default:
      return null;
  }
}

function challengeNews(
  { challengerId, accusedId, role, truthful }: IntrigueChallenge,
  me: string,
  name: NameOf,
): LocalizedText | null {
  if (me === challengerId) {
    if (truthful === undefined) {
      return { zh: `看 ${name(accusedId)} 有没有${ROLE_NAME[role].zh}……`, en: `Let’s see if ${name(accusedId)} has ${withArticle(role)}…` };
    }
    return truthful
      ? { zh: '是真的，你要丢 1 张牌', en: 'It was true: you lose a card' }
      : { zh: '质疑对了！', en: 'You were right!' };
  }
  if (me === accusedId) {
    if (truthful === undefined) return { zh: `${name(challengerId)} 不信你，亮牌！`, en: `${name(challengerId)} doubts you. Show it!` };
    return truthful
      ? { zh: '你没吹牛！亮过的牌换了一张新的', en: 'You told the truth! The card you showed is swapped for a new one' }
      : { zh: '被拆穿了，你要丢 1 张牌', en: 'Caught: you lose a card' };
  }
  return null;
}

function outcomeNews({ actorId, targetId, block, result, coins }: IntriguePlay, me: string, name: NameOf): LocalizedText | null {
  if (result === 'blocked') {
    if (me === actorId) return { zh: `${name(block!.playerId)} 拦下了你`, en: `${name(block!.playerId)} stopped you` };
    return me === block!.playerId ? { zh: '拦住了！', en: 'You stopped it!' } : null;
  }
  if (!coins) return null;
  if (me === actorId) return { zh: `你拿到 ${coinsText(coins).zh}`, en: `You get ${coinsText(coins).en}` };
  return me === targetId ? { zh: `${name(actorId)} 拿走你 ${coinsText(coins).zh}`, en: `${name(actorId)} takes ${coinsText(coins).en} from you` } : null;
}
