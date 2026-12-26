import type { LocalizedText } from '../../../shared/types/common.js';
import {
  ONENIGHT_MIDDLE,
  onenightIsMiddle,
  type OnenightNightStep,
  type OnenightPlace,
  type OnenightStory,
} from '../../../shared/types/onenight.js';
import { oneOf, roleName, type NameOf } from './roles.js';

const text = (zh: string, en: string): LocalizedText => ({ zh, en });

export const both = (parts: LocalizedText[], zh: string, en: string): LocalizedText => ({
  zh: parts.map((p) => p.zh).join(zh),
  en: parts.map((p) => p.en).join(en),
});

/** The number on the back of a card in the middle. */
export const middleNumber = (place: OnenightPlace) => ONENIGHT_MIDDLE.indexOf(place) + 1;

export const placeName = (place: OnenightPlace, nameOf: NameOf): LocalizedText => {
  if (!onenightIsMiddle(place)) return text(nameOf(place), nameOf(place));
  const n = middleNumber(place);
  return text(`中间第 ${n} 张`, `middle card ${n}`);
};

const listOf = (places: OnenightPlace[], nameOf: NameOf) =>
  both(places.map((p) => placeName(p, nameOf)), '、', ' and ');

const sightsOf = ({ seen }: OnenightStory, nameOf: NameOf) =>
  both(
    seen.map(({ place, role }) => {
      const where = placeName(place, nameOf);
      const zh = onenightIsMiddle(place) ? where.zh : ` ${where.zh} `;
      return text(`${zh}是${roleName(role).zh}`, `${where.en}: ${roleName(role).en}`);
    }),
    '，',
    ', ',
  );

/** What somebody says about the night, without the role. Null when they only named the role. */
export function claimDetail({ role, seen, swapped }: OnenightStory, nameOf: NameOf): LocalizedText | null {
  const [own] = seen;
  if (role === 'robber' && swapped && own) {
    const victim = nameOf(swapped[1]);
    return text(`和 ${victim} 换了牌，换到${roleName(own.role).zh}`, `Swapped with ${victim} and got ${oneOf(own.role)}`);
  }
  if (role === 'troublemaker' && swapped) {
    return text(`把 ${nameOf(swapped[0])} 和 ${nameOf(swapped[1])} 的牌换了`, `Swapped ${nameOf(swapped[0])} and ${nameOf(swapped[1])}`);
  }
  if (role === 'drunk' && swapped) {
    const taken = placeName(swapped[1], nameOf);
    return text(`拿了${taken.zh}`, `Took ${taken.en}`);
  }
  if (!own) return null;
  if (role === 'insomniac') {
    return own.role === role
      ? text('天亮时牌没有变', 'The card was still the same at dawn')
      : text(`天亮时变成了${roleName(own.role).zh}`, `Had become ${oneOf(own.role)} at dawn`);
  }
  const sights = sightsOf({ role, seen }, nameOf);
  return text(`看到${sights.zh}`, `Saw ${sights.en}`);
}

/** One step of the night, told to the whole table afterwards. */
export function stepText(step: OnenightNightStep, nameOf: NameOf): LocalizedText {
  const { role, actorIds, seen, swapped } = step;
  const who = nameOf(actorIds[0]);
  const name = roleName(role);
  if (step.timedOut) return text(`${name.zh} ${who} 没有在时间内选`, `${who}, the ${name.en}, ran out of time`);
  if (role === 'werewolf') {
    if (actorIds.length > 1) {
      return text(`狼人 ${nameOf(actorIds[0])} 和 ${nameOf(actorIds[1])} 互相认出`, `The werewolves ${nameOf(actorIds[0])} and ${nameOf(actorIds[1])} saw each other`);
    }
    if (seen.length === 0) return text(`只有 ${who} 一个狼人，没有看牌`, `${who} was the only werewolf and looked at nothing`);
  }
  if (role === 'minion') {
    if (seen.length === 0) return text(`爪牙 ${who} 发现狼人都在中间`, `${who}, the Minion, found no werewolf at the table`);
    const wolves = listOf(seen.map((s) => s.place), nameOf);
    return text(`爪牙 ${who} 知道了狼人是 ${wolves.zh}`, `${who}, the Minion, learned that ${wolves.en} ${seen.length > 1 ? 'are werewolves' : 'is a werewolf'}`);
  }
  if (role === 'insomniac') {
    const now = roleName(seen[0].role);
    return seen[0].role === role
      ? text(`失眠者 ${who} 看了自己的牌，没有变`, `${who}, the Insomniac, still had her own card`)
      : text(`失眠者 ${who} 发现自己变成了${now.zh}`, `${who}, the Insomniac, found ${oneOf(seen[0].role)} instead`);
  }
  if (role === 'robber' && swapped) {
    const got = roleName(seen[0].role);
    return text(`强盗 ${who} 和 ${nameOf(swapped[1])} 换牌，换到${got.zh}`, `${who}, the Robber, swapped with ${nameOf(swapped[1])} and got ${oneOf(seen[0].role)}`);
  }
  if (role === 'troublemaker' && swapped) {
    const [a, b] = swapped.map(nameOf);
    return text(`捣蛋鬼 ${who} 把 ${a} 和 ${b} 的牌换了`, `${who}, the Troublemaker, swapped ${a} and ${b}`);
  }
  if (role === 'drunk' && swapped) {
    const taken = placeName(swapped[1], nameOf);
    return text(`酒鬼 ${who} 换走了${taken.zh}`, `${who}, the Drunk, swapped with ${taken.en}`);
  }
  if (seen.length > 0) {
    const sights = sightsOf(step, nameOf);
    return text(`${name.zh} ${who} 看到${sights.zh}`, `${who}, the ${name.en}, saw ${sights.en}`);
  }
  return role === 'seer'
    ? text(`预言家 ${who} 没有看牌`, `${who}, the Seer, looked at nothing`)
    : text(`${name.zh} ${who} 没有换牌`, `${who}, the ${name.en}, swapped nothing`);
}

/** The same step, told to the player who did it. */
export function myNightText(step: OnenightNightStep | null, me: string, nameOf: NameOf): LocalizedText {
  if (!step) return text('你一觉睡到天亮。你的牌可能被人换过', 'You slept through the night. Somebody may have swapped your card');
  if (step.timedOut) return text('你没有在时间内选，昨晚什么也没发生', 'You ran out of time, so you did nothing last night');
  const { role, seen, swapped } = step;
  const now = seen[0] && roleName(seen[0].role);
  switch (role) {
    case 'werewolf': {
      const mate = step.actorIds.find((id) => id !== me);
      if (mate) return text(`另一个狼人是 ${nameOf(mate)}`, `The other werewolf is ${nameOf(mate)}`);
      const sight = sightsOf(step, nameOf);
      return seen.length > 0
        ? text(`只有你一个狼人。你看到${sight.zh}`, `You are the only werewolf. You saw ${sight.en}`)
        : text('只有你一个狼人', 'You are the only werewolf');
    }
    case 'minion': {
      const wolves = listOf(seen.map((s) => s.place), nameOf);
      return seen.length > 0
        ? text(`狼人是 ${wolves.zh}`, `Werewolves: ${wolves.en}`)
        : text('狼人都在中间，由你顶替：你不能出局，要让别人出局', 'No werewolf at the table, so you take their place: stay in and get somebody else out');
    }
    case 'seer': {
      const sight = sightsOf(step, nameOf);
      return seen.length > 0 ? text(`你看到${sight.zh}`, `You saw ${sight.en}`) : text('你没有看牌', 'You looked at nothing');
    }
    case 'robber':
      return swapped
        ? text(`你和 ${nameOf(swapped[1])} 换了牌，换到${now.zh}。之后可能又被人换走`, `You swapped with ${nameOf(swapped[1])} and got ${oneOf(seen[0].role)}. It may have been swapped again later`)
        : text('你没有换牌', 'You did not swap');
    case 'troublemaker':
      return swapped
        ? text(`你把 ${nameOf(swapped[0])} 和 ${nameOf(swapped[1])} 的牌换了`, `You swapped the cards of ${nameOf(swapped[0])} and ${nameOf(swapped[1])}`)
        : text('你没有换牌', 'You swapped nothing');
    case 'drunk': {
      const taken = placeName(swapped?.[1] ?? '', nameOf);
      return text(`你换走了${taken.zh}，不知道自己现在是什么`, `You swapped with ${taken.en} and do not know what you are now`);
    }
    default:
      return seen[0]?.role === role
        ? text('天亮时你的牌没有变', 'Your card was still the same at dawn')
        : text(`你的牌被换过，你现在是${now.zh}`, `Your card was swapped. You are now ${oneOf(seen[0].role)}`);
  }
}
