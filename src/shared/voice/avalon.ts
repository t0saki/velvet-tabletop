import type { VoiceClipDefinition } from './clip.js';

export const AVALON_VOICE: VoiceClipDefinition[] = [
  {
    key: 'night_vision',
    zhText: '圆桌暗影已降临，请各位骑士按住查看自己的秘密身份与阵营视野。',
    enText: 'Shadows fall across the Round Table. Hold to peek at your secret role and night vision.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'team_vote',
    zhText: '队长已钦点出征名单，全体骑士请公开表决：赞成还是反对？',
    enText: 'The leader has nominated the expedition. All knights, cast your public vote now!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'quest_start',
    zhText: '队伍获准出征！请出征成员暗中抉择：守护圣杯，还是暗中破坏？',
    enText: 'The expedition departs! Chosen members, secretly choose success or sabotage.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'quest_success',
    zhText: '圣杯闪耀光芒，本轮任务顺利达成！',
    enText: 'The Chalice shines bright. This quest has succeeded!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'quest_fail',
    zhText: '阴影笼罩了任务，队伍中混入了背叛者，任务宣告失败！',
    enText: 'Betrayal strikes in the dark. This quest has failed!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'assassin_phase',
    zhText: '正义阵营已达成三次胜利！但刺客仍在暗处窥伺，请刺客指认先知梅林！',
    enText: 'Three quests succeeded, yet the Assassin lurks in the shadows. Name Merlin to steal victory!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'lady_phase',
    zhText: '湖中仙女现身。请持有她的人选一位玩家，看看他是好人还是坏人。',
    enText: 'The Lady of the Lake appears. Whoever holds her, choose one player and learn which side they serve.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'good_wins',
    zhText: '圆桌黎明降临，圣杯重归荣耀，正义阵营获得最终胜利！',
    enText: 'Dawn breaks over Camelot. The Chalice is safe, and the Loyalists claim victory!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_avalon',
  },
  {
    key: 'evil_wins',
    zhText: '暗影吞噬了王座，潜伏的邪恶势力赢得了这场博弈！',
    enText: 'Shadows claim the throne. The forces of Evil seize ultimate victory!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_avalon',
  },
];
