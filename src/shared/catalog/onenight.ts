import type { GameCatalogEntry } from './entry.js';

export const ONENIGHT_CATALOG: GameCatalogEntry = {
  id: 'onenight',
  kind: 'hidden',
  title: { zh: '一夜之间', en: 'Just One Night' },
  subtitle: {
    zh: '只有一个晚上，醒来你可能已经不是你',
    en: 'One night, one vote, and your card may not be yours any more',
  },
  classicTag: { zh: '一夜狼人', en: 'One-night werewolf' },
  minPlayers: 3,
  maxPlayers: 10,
  bestPlayers: [4, 7],
  durationMins: [5, 10],
  coverImage: '/images/cover-onenight.webp',
  stageImage: '/images/stage-onenight.webp',
  bgmTrack: '/audio/bgm/suspense.mp3',
  accentColor: '#6D8BE8',
  quickRules: {
    zh: [
      '每人拿一张身份牌，另外 3 张盖在中间。按住手机看自己的牌，这一局用哪些牌大家都看得到。',
      '只有一个晚上，所有人同时在手机上选。之后按顺序生效：狼人、爪牙、预言家、强盗、捣蛋鬼、酒鬼、失眠者。牌可能被换走，天亮后按住手机，看你昨晚知道了什么。',
      '接着讨论。可以在手机上报身份，真假由你，随时能改口。时间到、房主开始，或者过半的人想投，就进入投票。',
      '全场同时投一次，可以投一个人，也可以投“没有狼人”。票最多的人出局，平票都出局。没人拿到 2 票，或者“没有狼人”比谁的票都多，就没人出局。猎人出局时，他投的人也出局。',
      '输赢只看最后面前那张牌。有狼人出局，村民赢；狼人都没出局，狼人和爪牙赢。皮匠要自己出局才赢，这时狼人就不能赢。',
      '狼人可能都在中间。那么没人出局，或者爪牙出局，村民赢；错怪别人，爪牙赢；爪牙也不在场，就谁都没赢。赢了每人 2 分，皮匠 3 分。',
    ],
    en: [
      'Everyone gets one role card, and 3 more lie face down in the middle. Hold your phone to see yours. Which cards are in the match is open to all.',
      'There is one night, and everyone picks on the phone at once. Then it takes effect in order: Werewolves, Minion, Seer, Robber, Troublemaker, Drunk, Insomniac. Your card may be swapped. In the morning, hold your phone to see what you learned.',
      'Then talk. On your phone you can say who you are, true or not, and change your story at any time. The vote starts when time is up, when the host starts it, or when more than half want to.',
      'Everyone votes once, at the same time: for a player, or for “No werewolf”. Most votes go out, all of them if level. Nobody goes out if no player has 2 votes, or if “No werewolf” has more than any player. If the Hunter goes out, so does the player he voted for.',
      'Only the card in front of you at the end counts. If a werewolf goes out, the village wins; if none does, the werewolves and the Minion win. The Tanner wins only by going out, and then the werewolves cannot win.',
      'Both werewolves may be in the middle. Then the village wins if nobody or the Minion goes out. Blame anyone else and the Minion wins, or nobody if no player is the Minion. Winners get 2 points each, the Tanner 3.',
    ],
  },
};
