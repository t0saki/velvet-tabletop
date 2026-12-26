import type { GameCatalogEntry } from './entry.js';

export const AVALON_CATALOG: GameCatalogEntry = {
  id: 'avalon',
  kind: 'hidden',
  title: { zh: '圆桌暗影：圣杯骑士', en: 'Crown & Chalice' },
  subtitle: {
    zh: '阵营推理，全程无人出局，梅林与刺客的终极博弈',
    en: 'Hidden loyalties, no elimination, and a last duel between Merlin and the Assassin',
  },
  classicTag: { zh: '阿瓦隆', en: 'Avalon' },
  minPlayers: 5,
  maxPlayers: 10,
  bestPlayers: [7, 10],
  durationMins: [20, 35],
  coverImage: '/images/cover-avalon.webp',
  stageImage: '/images/stage-avalon.webp',
  backdropVideo: '/videos/stage-avalon.mp4',
  bgmTrack: '/audio/bgm/suspense.mp3',
  accentColor: '#D4AF37',
  quickRules: {
    zh: [
      '按住手机看身份。梅林知道谁是坏人，坏人互相认识；派西维尔看到两个人，其中一个是梅林。',
      '每次任务由队长挑人，大家讨论后一起投票。赞成要超过全桌一半才出发，没投票不算赞成。',
      '队员每人暗中出一张牌，好人只能出成功，坏人可以出失败。出现一张失败，任务就失败；7 人起，第 4 次任务要两张。',
      '好人要完成三次任务。三次任务失败，或者连续五支队伍没通过，坏人赢。',
      '好人完成三次任务后，刺客还有一次机会：指出梅林，坏人就翻盘。',
      '可选角色：梅林看不见莫德雷德；奥伯伦和同伴互不认识；湖中仙女可以查一个人是好是坏（7 人起）。',
    ],
    en: [
      'Hold your phone to see your role. Merlin knows who is evil, and evil players know each other. Percival sees two players; one is Merlin.',
      'For each quest a leader picks a team, everyone talks, then all vote. It goes ahead only if more than half the table approves; no vote is not an approval.',
      'Each team member secretly plays a card. Good must play Success, evil may play Fail. One Fail sinks the quest; with 7 or more players, quest 4 needs two.',
      'Good needs three successful quests. Evil wins with three failed quests, or if five teams in a row are voted down.',
      'After three successes the Assassin gets one chance: name Merlin, and evil wins after all.',
      'Optional roles: Merlin cannot see Mordred; Oberon and his allies do not know each other; the Lady of the Lake checks one player’s side (7+ players).',
    ],
  },
};
