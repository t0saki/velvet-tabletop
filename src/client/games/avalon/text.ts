import type { LocalizedText } from '../../../shared/types/common.js';
import type { AvalonFaction, AvalonPublicState, AvalonRole } from '../../../shared/types/avalon.js';

const say = (zh: string, en: string): LocalizedText => ({ zh, en });

export const ROLE_NAMES: Record<AvalonRole, LocalizedText> = {
  merlin: say('梅林', 'Merlin'),
  percival: say('派西维尔', 'Percival'),
  loyal: say('忠臣', 'Loyal Knight'),
  morgana: say('莫甘娜', 'Morgana'),
  assassin: say('刺客', 'Assassin'),
  mordred: say('莫德雷德', 'Mordred'),
  oberon: say('奥伯伦', 'Oberon'),
  minion: say('爪牙', 'Minion'),
};

/** What to do with the role, for someone playing it for the first time. */
export const ROLE_GUIDE: Record<AvalonRole, LocalizedText> = {
  merlin: say(
    '你认得坏人。帮好人选对队伍，但别说得太准：刺客最后会来找你。',
    'You know who is evil. Steer the team choices, but not too obviously: the Assassin will look for you.',
  ),
  percival: say(
    '这两人里，一个是真梅林，一个是莫甘娜假扮的。认出真的，替他挡住刺客。',
    'One of these two is Merlin, the other is Morgana in disguise. Work out which, and cover for Merlin.',
  ),
  loyal: say(
    '你没有特别的线索。看谁投了什么票、谁在失败的队伍里，找出坏人。',
    'You have no special clues. Watch the votes and the failed teams to find the evil players.',
  ),
  morgana: say(
    '派西维尔会把你看成梅林。装得像一点，骗他信你。',
    'Percival sees you as a possible Merlin. Play the part and win his trust.',
  ),
  assassin: say(
    '留意谁好像早就知道答案。好人完成三次任务后，由你指出梅林。',
    'Notice who seems to know too much. If good completes three quests, you get to name Merlin.',
  ),
  mordred: say(
    '梅林看不见你。大胆混进队伍，让任务失败。',
    'Merlin cannot see you. Get onto teams and make quests fail.',
  ),
  oberon: say(
    '你是坏人，但和同伴互不认识。梅林看得见你。自己找机会让任务失败。',
    'You are evil, but you and your allies do not know each other. Merlin can see you. Sabotage on your own.',
  ),
  minion: say(
    '和同伴配合，混进队伍，让任务失败。',
    'Work with your allies, get onto teams and make quests fail.',
  ),
};

export const TEXT = {
  good: say('好人', 'Good'),
  evil: say('坏人', 'Evil'),
  seesEvil: say('这些人是坏人', 'These players are evil'),
  seesAlly: say('你的同伴', 'Your allies'),
  seesPair: say('其中一个是梅林', 'One of these is Merlin'),
  mordredHidden: say('还有莫德雷德，你看不见他。', 'Mordred is also out there, hidden from you.'),
  oberonHidden: say('还有奥伯伦，你们互不认识。', 'Oberon is evil too, but you do not know who.'),
  ladySaid: say('湖中仙女告诉你', 'The Lady of the Lake told you'),
  peekTitle: say('你的身份', 'Your role'),
  peekHint: say('只给自己看', 'For your eyes only'),

  leader: say('队长', 'Leader'),
  lady: say('湖中仙女', 'Lady of the Lake'),
  approve: say('赞成', 'Approve'),
  reject: say('反对', 'Reject'),
  noVote: say('没投', 'No vote'),
  success: say('成功', 'Success'),
  fail: say('失败', 'Fail'),
  thinking: say('还没好', 'Not yet'),
  done: say('好了', 'Done'),
  current: say('进行中', 'Now'),
  twoFails: say('要两张失败', 'Needs two fails'),
  twoFailsShort: say('要两张', 'Needs 2'),
  rejections: say('连续否决', 'Rejected in a row'),
  nextLeaders: say('接下来的队长', 'Next leaders'),
  nextLeader: say('下任队长', 'Next to lead'),
  deck: say('本局角色', 'Roles in play'),
  noTeamYet: say('还没选人', 'Nobody picked yet'),

  seenRole: say('我看好了', 'Got it'),
  peekFirst: say('按住身份牌，看清自己是谁', 'Hold the card to see who you are'),
  submitTeam: say('就这支队伍，开始投票', 'This is the team: start the vote'),
  submitTeamSure: say('再点一次，开始投票', 'Tap again to start the vote'),
  canChange: say('投好了，还可以改', 'Vote in. You can still change it'),
  cardIn: say('你的牌交上去了', 'Your card is in'),
  chooseCard: say('先按住看牌，再选一张交出去', 'Hold to look, then pick a card to hand in'),
  holdCards: say('按住看这两张', 'Hold to look'),
  handIn: say('交出选中的牌', 'Hand it in'),
  goodCards: say('你是好人，交哪张都算成功', 'You are good: either card counts as Success'),
  evilCards: say('你是坏人，交哪张由你定', 'You are evil: play whichever you like'),
  coveredCards: say('两张牌，一张成功，一张失败', 'Two cards: one Success, one Fail'),
  readLady: say('结果在身份牌里，按住看', 'The answer is on your role card: hold to read it'),
  readLadyDone: say('看完了', 'I have read it'),
  assassinPick: say('谁是梅林？和同伴商量好再选', 'Who is Merlin? Talk it over with your allies'),

  history: say('任务和投票', 'Quests and votes'),
  notes: say('我的笔记', 'My notes'),
  notesHint: say('只存在这台手机上。点名字旁边的标记来切换。', 'Kept on this phone only. Tap a mark to change it.'),
  noHistory: say('还没有投过票', 'No votes yet'),
  unsure: say('不确定', 'Unsure'),
  looksGood: say('像好人', 'Seems good'),
  looksEvil: say('像坏人', 'Seems evil'),

  goodWins: say('圆桌终局，正义阵营胜利！', 'Dawn over Camelot: Good wins!'),
  evilWins: say('暗影吞噬王座，邪恶阵营胜利！', 'Shadows take the throne: Evil wins!'),
  target: say('刺客的目标', 'Assassin’s pick'),
  player: say('玩家', 'Player'),
  role: say('身份', 'Role'),
  votes: say('每次投票（金框：自己在队里）', 'Votes (gold edge: on the team)'),
  lastStrike: say('最后一击', 'The last strike'),
  cardByClock: say('没出，算成功', 'Not played, counted as Success'),
};

export const questName = (index: number) => say(`第 ${index + 1} 次任务`, `Quest ${index + 1}`);

export const failCountText = (n: number) =>
  n === 0 ? say('全是成功', 'No fails') : say(`${n} 张失败`, n === 1 ? '1 fail' : `${n} fails`);

/** During a reveal the cards set the pace, and a running clock would only distract from them. */
export const visibleDeadline = (pub: AvalonPublicState): number | undefined =>
  pub.waitingIds.length > 0 ? pub.phaseDeadline : undefined;

/** Before the first proposal nobody has led yet, so the first leader is still to come. */
export const upcomingLeaders = (pub: AvalonPublicState): string[] =>
  pub.phase === 'role_peek' ? [pub.leaderId, ...pub.nextLeaderIds] : pub.nextLeaderIds;

/** From naming a team to its cards; afterwards the last team is no longer the topic. */
export const isTeamPhase = (pub: AvalonPublicState): boolean =>
  ['team_propose', 'team_vote', 'vote_reveal', 'quest_execute', 'quest_reveal'].includes(pub.phase);

export const isEndgame = (pub: AvalonPublicState): boolean =>
  pub.phase === 'assassin_shot' || pub.phase === 'assassin_reveal';

export type NameOf = (id: string | undefined) => string;

export const list = (names: string[]) => say(names.join('、'), names.join(', '));

/** The one thing everybody should know right now. */
export function headline(
  pub: AvalonPublicState,
  name: NameOf,
  verdictShown: boolean,
): LocalizedText {
  const quest = pub.quests[pub.questIndex];
  switch (pub.phase) {
    case 'role_peek':
      return say('先看自己的身份，别让旁边的人看到', 'Check your role. Keep it to yourself');
    case 'team_propose':
      return say(
        `${name(pub.leaderId)} 选 ${quest.teamSize} 个人去做任务`,
        `${name(pub.leaderId)} picks ${quest.teamSize} players for the quest`,
      );
    case 'team_vote':
      return pub.rejectTrack === 4
        ? say('再否决一次，邪恶阵营直接获胜！', 'One more rejection and Evil wins!')
        : say('圆桌表决：同意这支队伍出征吗？', 'The Round Table votes: do you trust this team?');
    case 'vote_reveal': {
      if (!verdictShown || !pub.voteResult) return say('开票', 'The votes are in');
      const votes = Object.values(pub.voteResult.votes);
      const yes = votes.filter((v) => v === 'approve').length;
      return pub.voteResult.approved
        ? say(`通过！${yes} 票赞成`, `Approved: ${yes} of ${votes.length}`)
        : say(`没通过，只有 ${yes} 票赞成`, `Voted down: only ${yes} of ${votes.length} approve`);
    }
    case 'quest_execute':
      return say('圣杯远征：队员正在秘密抉择', 'The quest is on: the team chooses in secret');
    case 'quest_reveal':
      return say('圣杯揭晓时刻！', 'The Chalice reveals…');
    case 'quest_result': {
      const n = pub.questIndex + 1;
      return quest.status === 'success'
        ? say(`圣杯闪耀，第 ${n} 次任务成功！`, `The Chalice shines: quest ${n} succeeds!`)
        : say(`阴影笼罩，第 ${n} 次任务失败！`, `Betrayal! Quest ${n} fails`);
    }
    case 'lady_peek':
      return say(
        `${name(pub.lady?.holderId)} 请湖中仙女查一个人`,
        `${name(pub.lady?.holderId)} asks the Lady about one player`,
      );
    case 'lady_result': {
      const last = pub.lady?.history.at(-1);
      return say(
        `${name(last?.holderId)} 查了 ${name(last?.targetId)}`,
        `${name(last?.holderId)} checked ${name(last?.targetId)}`,
      );
    }
    case 'assassin_shot':
      return say(
        `刺客 ${name(pub.assassinId)} 正在寻找梅林的踪迹…`,
        `${name(pub.assassinId)}, the Assassin, is hunting for Merlin…`,
      );
    case 'assassin_reveal':
      return say(
        `匕首指向了 ${name(pub.assassinTargetId)}…`,
        `The dagger points at ${name(pub.assassinTargetId)}…`,
      );
    case 'game_over':
      return pub.winner === 'good' ? TEXT.goodWins : TEXT.evilWins;
  }
}

/** A second line under the headline: why something happened, or what is at stake. */
export function sideNote(pub: AvalonPublicState, name: NameOf): LocalizedText | null {
  if (pub.phase === 'game_over') return pub.winReason ?? null;
  if (pub.phase === 'role_peek' && pub.leftOutRoles.length > 0) {
    const out = pub.leftOutRoles.map((r) => ROLE_NAMES[r]);
    return say(
      `人数不够，这局没有${out.map((r) => r.zh).join('、')}`,
      `Too few players this time for ${out.map((r) => r.en).join(' and ')}`,
    );
  }
  if (pub.phase === 'team_propose' && pub.notice) {
    const who = name(pub.notice.playerId);
    return pub.notice.kind === 'lead_passed'
      ? say(`${who} 没选好人，队长轮到下一位`, `${who} ran out of time, so the lead moves on`)
      : say(`${who} 这次没有查人`, `${who} did not check anyone`);
  }
  if (pub.phase === 'team_vote' && pub.proposedBy === 'clock') {
    return say('时间到，就按队长选的人投票', 'Time is up, so the leader’s pick goes to a vote');
  }
  if (pub.phase === 'team_vote' && pub.proposedBy === 'random') {
    return say('一直没人选队伍，这支是抽签抽的', 'Nobody picked a team, so this one was drawn by lot');
  }
  if (pub.phase === 'assassin_shot') {
    return say('坏人可以公开商量，好人别说漏嘴', 'Evil may talk it over openly. Good, give nothing away');
  }
  if (isTeamPhase(pub) && pub.quests[pub.questIndex].requiredFails === 2) {
    return say('这次任务要两张失败才算失败', 'It takes two fails to sink this quest');
  }
  return isTeamPhase(pub) ? ladyNote(pub, name) : null;
}

/** Who holds the Lady and whom she has checked so far; what she said stays with the holder. */
function ladyNote(pub: AvalonPublicState, name: NameOf): LocalizedText | null {
  if (!pub.lady) return null;
  const holder = name(pub.lady.holderId);
  const checks = pub.lady.history.map((c) => ladyCheck(c, name));
  if (checks.length === 0) return say(`湖中仙女在 ${holder} 手上`, `${holder} holds the Lady of the Lake`);
  return say(
    `湖中仙女：${checks.map((c) => c.zh).join('，')}，现在归 ${holder}`,
    `Lady of the Lake: ${checks.map((c) => c.en).join(', ')}, who holds her now`,
  );
}

/** One check, with the answer once the match is over. */
export function ladyCheck(
  check: { holderId: string; targetId: string; faction?: AvalonFaction },
  name: NameOf,
): LocalizedText {
  const [holder, target] = [name(check.holderId), name(check.targetId)];
  if (!check.faction) return say(`${holder} 查过 ${target}`, `${holder} checked ${target}`);
  const side = TEXT[check.faction];
  return say(`${holder} 查过 ${target}：${side.zh}`, `${holder} checked ${target}: ${side.en.toLowerCase()}`);
}

/** "Waiting for Ann, Bob" — the people who are holding things up, by name while it is short. */
export function waitingFor(pub: AvalonPublicState, name: NameOf, maxNames = 3): LocalizedText | null {
  const { waitingIds } = pub;
  if (waitingIds.length === 0) return null;
  if (waitingIds.length > maxNames) {
    return say(`还在等 ${waitingIds.length} 个人`, `Waiting for ${waitingIds.length} players`);
  }
  const names = list(waitingIds.map(name));
  return say(`在等 ${names.zh}`, `Waiting for ${names.en}`);
}
