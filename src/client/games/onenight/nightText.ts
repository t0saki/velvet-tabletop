import type { LocalizedText } from '../../../shared/types/common.js';
import {
  onenightIsMiddle,
  type OnenightPlace,
  type OnenightPrivateState,
} from '../../../shared/types/onenight.js';
import type { NameOf } from './roles.js';
import { middleNumber, placeName } from './storyText.js';

/** What a player is asked at night. */
interface NightTaskText {
  question: LocalizedText;
  hint: LocalizedText;
  confirm: (places: OnenightPlace[]) => LocalizedText;
  /** For picking nothing. */
  skip: LocalizedText;
}

const text = (zh: string, en: string): LocalizedText => ({ zh, en });
const LOOK_BUSY = text('你不用做什么。随便点一个人，和大家一样忙', 'Nothing to do. Pick anyone, so that you look as busy as the others');
const ANY = { confirm: () => text('确定', 'Confirm'), skip: text('不选', 'Nobody') };

export function nightTaskText({ role, wolfIds = [] }: OnenightPrivateState, nameOf: NameOf): NightTaskText {
  const [first, second] = wolfIds.map(nameOf);
  switch (role) {
    case 'werewolf':
      if (first) {
        return { question: text(`另一个狼人是 ${first}`, `The other werewolf is ${first}`), hint: LOOK_BUSY, ...ANY };
      }
      return {
        question: text('只有你一个狼人。看中间一张牌？', 'You are the only wolf. Look at a middle card?'),
        hint: text('中间的牌没人拿着，正好拿来冒充。天亮告诉你', 'Nobody holds it, so you can claim to. You learn it at dawn'),
        confirm: ([place]) => text(`看${placeName(place, nameOf).zh}`, `Look at ${placeName(place, nameOf).en}`),
        skip: text('不看', 'Look at nothing'),
      };
    case 'minion':
      return {
        question: !first
          ? text('狼人都在中间', 'No werewolf at the table')
          : text(`狼人是 ${second ? `${first}、${second}` : first}`, second ? `Werewolves: ${first} and ${second}` : `The werewolf is ${first}`),
        hint: LOOK_BUSY,
        ...ANY,
      };
    case 'seer':
      return {
        question: text('看谁的牌？', 'Whose card do you look at?'),
        hint: text('一个人的，或者中间两张。天亮告诉你', 'One player’s, or two in the middle. You learn it at dawn'),
        confirm: (places) => {
          const [a, b] = [...places].sort();
          return onenightIsMiddle(a)
            ? text(`看中间第 ${middleNumber(a)} 和 ${middleNumber(b)} 张`, `Look at middle cards ${middleNumber(a)} and ${middleNumber(b)}`)
            : text(`看 ${nameOf(a)} 的牌`, `Look at ${nameOf(a)}’s card`);
        },
        skip: text('不看', 'Look at nothing'),
      };
    case 'robber':
      return {
        question: text('和谁换牌？', 'Whose card do you take?'),
        hint: text('换来的牌就是你的新身份。天亮告诉你', 'The card you take is what you are from then on. You learn it at dawn'),
        confirm: ([id]) => text(`和 ${nameOf(id)} 换牌`, `Swap with ${nameOf(id)}`),
        skip: text('不换', 'Do not swap'),
      };
    case 'troublemaker':
      return {
        question: text('把哪两个人的牌对换？', 'Which two players’ cards do you swap?'),
        hint: text('你看不到他们的牌，他们也不知道', 'You do not see the cards, and they do not know'),
        confirm: ([a, b]) => text(`换 ${nameOf(a)} 和 ${nameOf(b)}`, `Swap ${nameOf(a)} and ${nameOf(b)}`),
        skip: text('不换', 'Do not swap'),
      };
    case 'drunk':
      return {
        question: text('拿中间哪一张？', 'Which middle card do you take?'),
        hint: text('你喝多了，一定得换，而且看不到换来了什么', 'You are drunk: you have to swap, and you do not see what you get'),
        confirm: ([place]) => text(`拿${placeName(place, nameOf).zh}`, `Take ${placeName(place, nameOf).en}`),
        skip: text('不换', 'Do not swap'),
      };
    default:
      return {
        question: text('凭直觉，谁像狼人？', 'On a hunch, who looks like a werewolf?'),
        hint: text('你今晚没事做。猜中的人，最后会公布', 'Nothing to do tonight. Whoever guesses right is named at the end'),
        confirm: ([id]) => text(`猜 ${nameOf(id)}`, `Guess ${nameOf(id)}`),
        skip: text('不猜', 'No guess'),
      };
  }
}
