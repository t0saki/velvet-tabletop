import type { LocalizedText } from '../../../shared/types/common.js';
import {
  ONENIGHT_NOBODY,
  onenightVotedOut,
  type OnenightPublicState,
  type OnenightResult,
  type OnenightRole,
} from '../../../shared/types/onenight.js';
import { oneOf, roleName, type NameOf } from './roles.js';
import { both, stepText } from './storyText.js';
import type { Reveal } from './useReveal.js';

const text = (zh: string, en: string): LocalizedText => ({ zh, en });

function voteText(voter: string, target: string | undefined, nameOf: NameOf): LocalizedText {
  if (!target) return text(`${voter} 没有投`, `${voter} did not vote`);
  return target === ONENIGHT_NOBODY
    ? text(`${voter} 投“没有狼人”`, `${voter} votes “No werewolf”`)
    : text(`${voter} 投给 ${nameOf(target)}`, `${voter} votes for ${nameOf(target)}`);
}

function outsText(ids: string[], nameOf: NameOf): LocalizedText {
  if (ids.length === 0) return text('没有人出局', 'Nobody goes out');
  const zh = ids.map(nameOf).join('、');
  const en = ids.map(nameOf).join(', ');
  return text(`${zh} 出局`, `${en} ${ids.length > 1 ? 'go' : 'goes'} out`);
}

export function winnerText({ winners, reason }: OnenightResult): LocalizedText {
  if (winners.length > 1) return text('村民和皮匠一起赢了', 'The village and the tanner win');
  if (reason === 'minion_hidden') return text('爪牙赢了', 'The minion wins');
  switch (winners[0]) {
    case 'village':
      return text('村民赢了', 'The village wins');
    case 'wolves':
      return text('狼人赢了', 'The werewolves win');
    case 'tanner':
      return text('皮匠赢了', 'The tanner wins');
    default:
      return text('谁都没赢', 'Nobody wins');
  }
}

/** Why it ended like this. */
export function reasonText({ result, outs }: OnenightPublicState, nameOf: NameOf): LocalizedText {
  const wolves = result?.wolfIds.map(nameOf) ?? [];
  switch (result?.reason) {
    case 'wolf_out': {
      const caught = outs?.filter((o) => o.role === 'werewolf').map((o) => nameOf(o.playerId)) ?? [];
      return text(
        `狼人 ${caught.join('、')} 出局了`,
        `${caught.join(' and ')} ${caught.length > 1 ? 'were werewolves' : 'was a werewolf'}`,
      );
    }
    case 'wolves_hidden':
      return text(
        `狼人是 ${wolves.join('、')}，没被抓到`,
        `${wolves.join(' and ')} ${wolves.length > 1 ? 'were the werewolves' : 'was the werewolf'} and got away`,
      );
    case 'tanner_out': {
      const tanner = nameOf(outs?.find((o) => o.role === 'tanner')?.playerId);
      return text(`皮匠 ${tanner} 就等着被你们投出去`, `${tanner}, the Tanner, wanted to go out all along`);
    }
    case 'nobody_out':
      return text('狼人都在中间，你们也没有错怪谁', 'Both werewolves were in the middle, and you blamed nobody');
    case 'minion_out':
      return text('狼人都在中间，顶替他们的爪牙出局了', 'Both werewolves were in the middle, and their minion went out');
    case 'minion_hidden':
      return text('狼人都在中间，爪牙让你们错怪了人', 'Both werewolves were in the middle, and the minion let you blame the wrong one');
    case 'innocent_out':
      return text('狼人都在中间，你们错怪了好人', 'Both werewolves were in the middle, and you blamed an innocent');
    default:
      return T.verdict;
  }
}

/** What is happening right now, in one line for the TV and for phones that have nothing to do. */
export function headlineOf(pub: OnenightPublicState, reveal: Reveal, nameOf: NameOf): LocalizedText {
  switch (pub.phase) {
    case 'role_peek':
      return T.peekTv;
    case 'night':
      return T.nightTv;
    case 'dawn':
      return T.dawnTv;
    case 'discussion':
      return T.talkTv;
    case 'vote':
      return T.voteTv;
    case 'vote_reveal': {
      const votes = pub.votes ?? {};
      if (reveal.counted) return outsText(onenightVotedOut(pub.playerIds, votes), nameOf);
      const voter = pub.playerIds[reveal.opened - 1];
      return voter ? voteText(nameOf(voter), votes[voter], nameOf) : T.opening;
    }
    case 'cards': {
      const out = pub.outs?.[Math.max(0, reveal.called - 1)];
      if (!out) return T.opening;
      const isTurned = reveal.turned > 0 && reveal.turned >= reveal.called;
      return isTurned ? T.wasRole(nameOf(out.playerId), out.role) : T.turning(nameOf(out.playerId));
    }
    case 'winner':
      return reasonText(pub, nameOf);
    case 'game_over':
      return pub.result ? winnerText(pub.result) : T.finalCards;
    case 'replay': {
      const step = pub.truth?.night[reveal.told - 1];
      return step ? stepText(step, nameOf) : T.replayStart;
    }
  }
}

/** "Werewolf ×2 · Seer · ..." */
export function deckCounts(deck: readonly OnenightRole[]): { role: OnenightRole; count: number }[] {
  return [...new Set(deck)].map((role) => ({ role, count: deck.filter((r) => r === role).length }));
}

export const visibleDeadline = (pub: OnenightPublicState): number | undefined =>
  ['role_peek', 'night', 'discussion', 'vote'].includes(pub.phase) ? pub.phaseDeadline : undefined;

export const T = {
  deckTitle: text('这一局的牌', 'The cards in this match'),
  deckNote: (n: number) => text(`一共 ${n} 张，每人一张，3 张在中间`, `${n} cards: one each, 3 in the middle`),
  deckButton: text('角色说明', 'Roles'),
  nightOrder: text('夜里的先后', 'Order of the night'),
  inMiddle: text('在中间', 'in the middle'),

  peekNow: text('按住看你的牌，记住了就点下面', 'Hold to see your card, then tap below'),
  peekDone: text('看过了', 'Got it'),
  /** More than three names would not fit into the line. */
  waitingFor: (names: string[]) =>
    names.length > 3
      ? text(`还有 ${names.length} 个人在看牌`, `${names.length} players are still looking`)
      : text(`等 ${names.join('、')} 看牌`, `Waiting for ${names.join(', ')}`),
  peekTv: text('按住手机，看看你是谁', 'Hold your phone to see who you are'),
  myCard: text('你的牌', 'Your card'),
  dealtAs: text('你拿到的牌', 'You were dealt'),
  nowYouAre: text('你现在是', 'You are now'),
  wasDealt: (role: OnenightRole) => text(`一开始拿到的是${roleName(role).zh}`, `You were dealt ${oneOf(role)}`),
  cardMoves: text('夜里牌可能被换。输赢只看最后你面前那张', 'Cards may be swapped at night. Only the one in front of you at the end counts'),

  nightTv: text('天黑了，每个人都在手机上选一个', 'Night has fallen. Everyone picks on the phone'),
  nightTvNote: text('大家同时选，谁也看不出谁在行动', 'Everyone picks at once, so nobody stands out'),
  nightPrompt: text('天黑了，翻开手机选一个', 'Night has fallen. Open up and pick'),
  nightDone: text('选好了，等其他人。现在还能改', 'Done. You can still change it'),
  nightTitle: text('夜晚', 'Night'),
  nightHow: text('一只手按住下面的按钮，另一只手选。松手就盖上', 'Hold the button below with one hand and pick with the other. Let go to cover'),
  holdOpen: text('按住翻开', 'Hold to open'),
  keepOpen: text('保持翻开', 'Keep open'),
  cover: text('盖上', 'Cover'),
  pickFirst: text('先选一个', 'Pick first'),
  confirmNothing: text('就这样', 'Confirm'),
  chosen: text('已选好', 'Chosen'),

  dawnTv: text('天亮了。你面前的牌，还是原来那张吗？', 'Morning. Is the card in front of you still yours?'),
  dawnPrompt: text('天亮了。按住牌，看看昨晚的事', 'Morning. Hold the card to see what happened'),
  lastNight: text('昨晚', 'Last night'),

  talkTv: text('谁是狼人？把话说清楚', 'Who is the werewolf? Talk it out'),
  talkPrompt: text('边聊边报身份，真话假话都行', 'Talk, and say who you are, true or not'),
  talkStart: text('在手机上报身份，这里就会出现', 'Say on your phone who you are, and it appears here'),
  claims: text('每个人的说法', 'What everyone says'),
  noClaim: text('还没说', 'Nothing yet'),
  takenBack: text('收回了', 'Taken back'),
  earlier: (roles: OnenightRole[]) => {
    const names = both(roles.map(roleName), '、', ', ');
    return text(`之前说：${names.zh}`, `Before: ${names.en}`);
  },
  makeClaim: text('报身份', 'Say who I am'),
  changeClaim: text('改口', 'Change story'),
  claimTitle: text('我说我是……', 'I say I am…'),
  claimHint: text('大家都会看到。真假由你，随时能改口', 'Everyone sees it. True or not is up to you, and you can change it'),
  claimPublish: text('就这么说', 'Tell everyone'),
  claimOnlyRole: text('只说身份', 'Only the role'),
  claimMore: text('再选一个', 'Pick one more'),
  claimWithdraw: text('收回', 'Take back'),
  withdrawSure: text('真的收回？', 'Take it back?'),
  whatWasIt: (where: LocalizedText) => text(`${where.zh}是什么？`, `What was ${where.en}?`),
  startVote: text('开始投票', 'Start the vote'),
  startVoteSure: text('现在就投？', 'Vote now?'),
  readyToVote: text('可以投了', 'Ready to vote'),

  voteTv: text('投票：谁是狼人？', 'Vote: who is a werewolf?'),
  voteRule: text('票最多的出局，平票都出局。最多也只有 1 票，就没人出局', 'Most votes go out, all of them if level. If nobody has 2 votes, nobody goes out'),
  votePrompt: text('谁是狼人？票最多的人出局', 'Who is a werewolf? Most votes go out'),
  voteDone: (n: number, all: number) => text(`投好了，还能改（${n}/${all}）`, `Voted. You can still change it (${n}/${all})`),
  voteWaiting: (n: number, all: number) => text(`大家在投票（${n}/${all}）`, `Everyone is voting (${n}/${all})`),
  voteNobody: text('没有狼人', 'No werewolf'),
  hasVoted: text('已投', 'Voted'),
  opening: text('开票', 'Opening the votes'),
  turningCards: text('翻牌', 'Turning the cards'),

  out: text('出局', 'Out'),
  turning: (name: string) => text(`${name} 的牌是……`, `${name} was…`),
  wasRole: (name: string, role: OnenightRole) => text(`${name} 是${roleName(role).zh}`, `${name} was ${oneOf(role)}`),
  shotBy: (name: string) => text(`被猎人 ${name} 带走`, `Taken along by ${name}, the Hunter`),

  replay: text('昨晚到底发生了什么', 'What really happened last night'),
  replayStart: text('先看每个人一开始拿到的牌', 'First, the cards as they were dealt'),
  finalCards: text('最后的牌', 'The final cards'),
  finalCounts: text('夜里换过的牌，以现在这张为准', 'If a card was swapped at night, the one there now counts'),
  verdict: text('结果', 'The verdict'),
  and: text('、', ' and '),
  said: (role: OnenightRole) => text(`说自己是${roleName(role).zh}`, `Said: ${roleName(role).en}`),
  saidNothing: text('什么也没说', 'Said nothing'),
  middle: text('中间', 'Middle'),
  you: text('你', 'You'),
  youWin: text('你赢了', 'You win'),
  youLose: text('这局你输了', 'You lose this one'),
  hunches: (names: string[]) => text(`夜里凭直觉就猜中狼人：${names.join('、')}`, `Guessed a werewolf at night on a hunch: ${names.join(', ')}`),
};
