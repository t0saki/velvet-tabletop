import type { GameCatalogEntry } from './entry.js';

export const WEREWOLF_CATALOG: GameCatalogEntry = {
  id: 'werewolf',
  kind: 'hidden',
  title: { zh: '月蚀古堡：暗夜审判', en: 'Moonlit Coven' },
  subtitle: {
    zh: '全自动语音法官，预女猎守标准局，彻底解放真人主持',
    en: 'An automatic voice judge runs the night: Seer, Witch, Hunter and Guard, no moderator needed',
  },
  classicTag: { zh: '经典狼人杀', en: 'Werewolf' },
  minPlayers: 4,
  maxPlayers: 10,
  bestPlayers: [7, 10],
  durationMins: [10, 40],
  coverImage: '/images/cover-werewolf.webp',
  stageImage: '/images/stage-werewolf.webp',
  backdropVideo: '/videos/stage-werewolf.mp4',
  bgmTrack: '/audio/bgm/suspense.mp3',
  accentColor: '#E11D48',
  quickRules: {
    zh: [
      '每人一个身份，只给自己看。狼人互相认识，好人不知道谁是狼人。狼人全部出局，好人赢；狼人和好人一样多，狼人赢。',
      '天黑后所有人同时在手机上选一个人，出局的人也要选。狼人选谁出局，预言家查一个人，守卫保护一个人，然后女巫决定用不用药，其他人选怀疑对象。',
      '白天轮流发言，再一起投票，票最多的人被放逐。平票的人各说几句再投一次，又平票就没有人被放逐。',
      '第一晚出局的人和被放逐的人有遗言。猎人出局时可以开枪带走一个人，被毒死的不行。',
      '4 人和 6 人局第一晚没有人出局。5 人局加女巫或守卫，女巫只有毒药；6 人起都有女巫，7 人起有猎人，10 人再加守卫。',
    ],
    en: [
      'Everyone gets a role only they may see. Wolves know each other; nobody else knows who they are. The village wins when every wolf is out, the wolves when they are as many as the others.',
      'At night everyone picks a player on their phone at the same time, even those who are out. Wolves attack, the seer checks, the guard protects; then the witch decides about her potions. Everyone else names a suspect.',
      'By day people speak in turn, then all vote at once. Most votes means out. Tied players speak again before one more vote; a second tie sends nobody out.',
      'Players lost on the first night or voted out get last words. The hunter may shoot someone when taken out, but not when poisoned.',
      'At 4 and 6 players nobody dies on the first night. At 5 there is a witch, with poison only, or a guard. From 6 there is always a witch, from 7 a hunter, at 10 also a guard.',
    ],
  },
};
