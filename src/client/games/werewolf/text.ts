import type { LocalizedText } from '../../../shared/types/common.js';
import type {
  WerewolfDeathCause,
  WerewolfPublicState,
  WerewolfRole,
  WerewolfSpeechTopic,
  WerewolfVoteRecord,
} from '../../../shared/types/werewolf.js';

export const text = (zh: string, en: string): LocalizedText => ({ zh, en });

export interface RoleInfo {
  name: LocalizedText;
  image: string;
  /** What the player can do, in the words of a host explaining it at the table. */
  about: LocalizedText;
}

export const ROLES: Record<WerewolfRole, RoleInfo> = {
  werewolf: {
    name: text('狼人', 'Werewolf'),
    image: '/images/roles/werewolf.webp',
    about: text(
      '每晚和同伴一起选一个人出局。白天装成好人，别被投出去。',
      'Each night the pack picks one player to take out. By day, pass as innocent and avoid the vote.',
    ),
  },
  seer: {
    name: text('预言家', 'Seer'),
    image: '/images/roles/seer.webp',
    about: text(
      '每晚查一个人，马上知道他是不是狼人。',
      'Each night, check one player and learn at once whether they are a werewolf.',
    ),
  },
  witch: {
    name: text('女巫', 'Witch'),
    image: '/images/roles/witch.webp',
    about: text(
      '解药和毒药各一瓶，一晚最多用一瓶。解药能救当晚被袭击的人，也能救自己。',
      'One antidote and one poison, at most one per night. The antidote saves whoever was attacked, even you.',
    ),
  },
  hunter: {
    name: text('猎人', 'Hunter'),
    image: '/images/roles/hunter.webp',
    about: text(
      '被狼人袭击或被投票放逐时，可以开枪带走一个人。被毒死不能开枪。',
      'When wolves or the vote take you out, you may shoot one player. Not if you were poisoned.',
    ),
  },
  guard: {
    name: text('守卫', 'Guard'),
    image: '/images/roles/guard.webp',
    about: text(
      '每晚保护一个人不被狼人袭击，也可以保护自己。不能连着两晚保护同一个人。',
      'Each night, protect one player from the wolves, yourself included. Never the same one twice in a row.',
    ),
  },
  villager: {
    name: text('平民', 'Villager'),
    image: '/images/roles/villager.webp',
    about: text(
      '夜里没有技能。听发言、看投票，把狼人找出来。',
      'No power at night. Listen, watch the votes and find the wolves.',
    ),
  },
};

export const ROLE_ORDER: WerewolfRole[] = ['werewolf', 'seer', 'witch', 'hunter', 'guard', 'villager'];

export const WITCH_WITHOUT_ANTIDOTE = text(
  '5 人局里你只有一瓶毒药，没有解药。',
  'At a table of five you only have poison, no antidote.',
);

export const CAUSE: Record<WerewolfDeathCause, LocalizedText> = {
  night: text('夜里出局', 'At night'),
  poison: text('被毒', 'Poisoned'),
  exile: text('被放逐', 'Voted out'),
  shot: text('被枪击', 'Shot'),
};

export const SPEECH_TOPIC: Record<WerewolfSpeechTopic, LocalizedText> = {
  last_words: text('遗言', 'Last words'),
  campaign: text('竞选警长', 'Running for sheriff'),
  discussion: text('发言', 'Discussion'),
  tie: text('平票发言', 'Tied: make your case'),
};

type Names = (ids: string[]) => string;

function voteOutcome(record: WerewolfVoteRecord, names: Names): LocalizedText {
  if (record.outcome === 'tie') {
    const tied = names(record.tiedIds);
    return record.revote
      ? text(`又是平票：${tied}。${record.topic === 'exile' ? '没有人被放逐' : '本局没有警长'}`,
             `Tied again: ${tied}. ${record.topic === 'exile' ? 'Nobody is out' : 'No sheriff this time'}`)
      : text(`平票：${tied}。再投一次`, `A tie: ${tied}. One more vote`);
  }
  if (!record.chosenId) {
    return record.topic === 'exile'
      ? text('没有人被放逐', 'Nobody is voted out')
      : text('没有人投票，本局没有警长', 'No votes, so no sheriff');
  }
  const chosen = names([record.chosenId]);
  return record.topic === 'exile'
    ? text(`${chosen} 被放逐`, `${chosen} is voted out`)
    : text(`${chosen} 当选警长`, `${chosen} is the sheriff`);
}

/** The one sentence that says what is going on, for the TV and for tables without one. */
export function headlineOf(pub: WerewolfPublicState, names: Names, revealed: boolean): LocalizedText {
  const last = pub.log.at(-1);
  switch (pub.phase) {
    case 'role_peek':
      return text('看看自己的身份', 'Check your role');
    case 'night_act':
      return text('夜幕降临，请拿起手机', 'Night falls. Everyone, pick up your phone');
    case 'night_witch':
      return text('女巫正在调配魔药…', 'The witch reaches for her potions…');
    case 'dawn': {
      if (!revealed || last?.kind !== 'night') return text('天亮了…', 'Morning comes…');
      return last.deaths.length === 0
        ? text('平安夜，古堡里无人倒下', 'A peaceful night: nobody fell')
        : text(`${names(last.deaths)} 昨晚倒在了月影之下`, `${names(last.deaths)} did not survive the night`);
    }
    case 'hunter':
      return text(`${names([pub.hunterId ?? ''])} 是猎人，可以开一枪`, `${names([pub.hunterId ?? ''])} is the hunter and may shoot`);
    case 'shot_result':
      if (last?.kind !== 'shot') return text('', '');
      return last.targetId
        ? text(`${names([last.hunterId])} 带走了 ${names([last.targetId])}`, `${names([last.hunterId])} shot ${names([last.targetId])}`)
        : last.timedOut
          ? text(`${names([last.hunterId])} 没来得及开枪`, `${names([last.hunterId])} ran out of time and did not shoot`)
          : text(`${names([last.hunterId])} 没有开枪`, `${names([last.hunterId])} did not shoot`);
    case 'badge':
      return text(`${names([pub.badgeFromId ?? ''])} 要交出警徽`, `${names([pub.badgeFromId ?? ''])} hands over the badge`);
    case 'badge_result':
      if (last?.kind === 'sheriff') {
        return last.playerId
          ? text(`只有 ${names([last.playerId])} 竞选，直接当警长`, `${names([last.playerId])} ran alone and is the sheriff`)
          : text('没有人竞选，本局没有警长', 'Nobody ran, so there is no sheriff');
      }
      if (last?.kind !== 'badge') return text('', '');
      return last.toId
        ? text(`${names([last.toId])} 接过警徽`, `${names([last.toId])} takes the badge`)
        : last.timedOut
          ? text('时间到了，警徽没有交出去', 'Time is up. Nobody gets the badge')
          : text('警徽没有交给任何人', 'Nobody gets the badge');
    case 'sheriff_signup':
      return text('谁想当警长？', 'Who wants to be sheriff?');
    case 'speech':
      return text(`请 ${names([pub.speech?.speakerId ?? ''])} 发言`, `${names([pub.speech?.speakerId ?? ''])} has the floor`);
    case 'vote':
      if (pub.vote?.topic === 'sheriff') return text('投票选警长', 'Vote for the sheriff');
      return pub.vote?.revote
        ? text(`再投一次：${names(pub.vote.candidateIds)}`, `Vote again: ${names(pub.vote.candidateIds)}`)
        : text('投票：谁是狼人？', 'Vote: who is a werewolf?');
    case 'vote_result':
      if (!revealed || last?.kind !== 'vote') return text('投票结果', 'The votes are in');
      return voteOutcome(last.record, names);
    case 'game_over':
      return pub.winner === 'werewolves'
        ? text('血月当空，狼人阵营获胜！', 'Under the blood moon, the werewolves win!')
        : text('狼影散尽，好人阵营获胜！', 'The pack is gone. The village wins!');
  }
}

/** Whether tonight is the first night at a table where nobody can die on it. */
export const isCalmNight = (pub: WerewolfPublicState) => pub.dayNumber === 1 && pub.calmFirstNight;

export function bestGuesser(
  { playerId, hits, guesses }: NonNullable<WerewolfPublicState['sharpestEye']>,
  names: Names,
): LocalizedText {
  return text(
    `猜得最准：${names([playerId])}，夜里 ${guesses} 次猜中 ${hits} 次`,
    `Best guesser: ${names([playerId])}, ${hits} of ${guesses} right`,
  );
}

export const WIN_REASON = {
  werewolves: text('狼人已经和好人一样多。', 'There are as many wolves as innocents.'),
  villagers: text('狼人全部出局。', 'Every werewolf is out.'),
};

export function speechOrder(order: { firstId: string; reverse: boolean }, names: Names): LocalizedText {
  const first = names([order.firstId]);
  return order.reverse
    ? text(`从 ${first} 开始，座位号从大到小`, `Starting with ${first}, down the seat numbers`)
    : text(`从 ${first} 开始，座位号从小到大`, `Starting with ${first}, up the seat numbers`);
}
