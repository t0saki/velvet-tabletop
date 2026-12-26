import type { LocalizedText } from '../../../shared/types/common.js';
import {
  onenightKnownRole,
  onenightTeamOf,
  type OnenightPrivateState,
  type OnenightRole,
  type OnenightTeam,
} from '../../../shared/types/onenight.js';

export type NameOf = (id: string | null | undefined) => string;

const text = (zh: string, en: string): LocalizedText => ({ zh, en });

export const ROLES: Record<OnenightRole, { name: LocalizedText; power: LocalizedText }> = {
  werewolf: {
    name: text('狼人', 'Werewolf'),
    power: text('夜里和同伴互认。只有一个时，可以看中间一张牌', 'Sees the other werewolf. If alone, may look at one card in the middle'),
  },
  minion: {
    name: text('爪牙', 'Minion'),
    power: text('知道谁是狼人，和狼人一起赢', 'Knows the werewolves and wins with them'),
  },
  seer: {
    name: text('预言家', 'Seer'),
    power: text('看一个人的牌，或者中间两张', 'Looks at one player’s card, or at two in the middle'),
  },
  robber: {
    name: text('强盗', 'Robber'),
    power: text('和一个人换牌，再看换来的牌', 'Swaps cards with a player and looks at the new one'),
  },
  troublemaker: {
    name: text('捣蛋鬼', 'Troublemaker'),
    power: text('把另外两个人的牌对换，不看牌', 'Swaps two other players’ cards without looking'),
  },
  drunk: {
    name: text('酒鬼', 'Drunk'),
    power: text('和中间一张牌对换，不看牌', 'Swaps with a card in the middle without looking'),
  },
  insomniac: {
    name: text('失眠者', 'Insomniac'),
    power: text('天亮时再看一次自己的牌', 'Looks at her own card again at dawn'),
  },
  tanner: {
    name: text('皮匠', 'Tanner'),
    power: text('自己出局才算赢', 'Wins only by going out'),
  },
  hunter: {
    name: text('猎人', 'Hunter'),
    power: text('他出局时，他投的人也出局', 'If he goes out, so does the player he voted for'),
  },
  villager: {
    name: text('村民', 'Villager'),
    power: text('没有特别的本事', 'Has no special power'),
  },
};

export const TEAMS: Record<OnenightTeam, LocalizedText> = {
  village: text('村民一边', 'Village'),
  wolves: text('狼人一边', 'Werewolves'),
  tanner: text('自己一边', 'On his own'),
};

/** What this player should be after, as far as they know their own card. */
export function goalOf(priv: OnenightPrivateState): LocalizedText {
  const role = onenightKnownRole(priv);
  if (role === 'minion' && priv.wolfIds?.length) {
    return text('目标：别让狼人出局。你自己出局没关系', 'Goal: keep the werewolves in. You may go out yourself');
  }
  if (role === 'minion') return text('目标：让别人出局，你自己不能出局', 'Goal: somebody else goes out, not you');
  if (role === 'drunk' && priv.story?.swapped) {
    return text('目标：你多半还是村民一边，把狼人投出去', 'Goal: most likely you are still with the village. Vote out a werewolf');
  }
  return {
    village: text('目标：把狼人投出去', 'Goal: vote out a werewolf'),
    wolves: text('目标：别让狼人出局', 'Goal: no werewolf goes out'),
    tanner: text('目标：让大家把你投出去', 'Goal: get yourself voted out'),
  }[onenightTeamOf(role)];
}

export const roleName = (role: OnenightRole) => ROLES[role].name;

/** Some roles come more than once. */
export const oneOf = (role: OnenightRole): string =>
  `${role === 'werewolf' || role === 'villager' ? 'a' : 'the'} ${ROLES[role].name.en}`;
