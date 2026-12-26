import type { VoiceClipDefinition } from './clip.js';

export const WEREWOLF_VOICE: VoiceClipDefinition[] = [
  {
    key: 'wolf_night',
    zhText: '夜幕降临古堡。请各位拿起手机，每个人都要悄悄选定一个人。',
    enText: 'Night falls over the manor. Everyone, pick up your phone and quietly choose one player.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'wolf_night_witch',
    zhText: '女巫，请决定要不要用药。其他人，请再选一次怀疑的人。',
    enText: 'Witch, decide whether to use a potion. Everyone else, name a suspect once more.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'dawn_peace',
    zhText: '天亮了。昨晚是个平安夜，古堡里无人倒下。',
    enText: 'Dawn breaks. Last night was peaceful—no one perished in the manor.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'dawn_death',
    zhText: '天亮了，钟声敲响。昨晚有人倒在了月影之下。',
    enText: 'Dawn breaks as the bell tolls. Tragedy struck in the night.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'hunter_shot',
    zhText: '猎人倒下前举起了银弹猎枪！请选择是否带走场上的一名玩家。',
    enText: 'The fallen Hunter raises a silver rifle! Choose a final target to take down with you.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'day_speech',
    zhText: '现在进入白天轮流发言阶段，请按顺序陈述你的线索与怀疑。',
    enText: 'Daytime discussion begins. Share your clues and suspicions in seat order.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'vote_exile',
    zhText: '发言结束！请全员同时投票，选出你认为最可疑的放逐目标。',
    enText: 'Discussion is over! Cast your votes simultaneously to exile the prime suspect.',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'villagers_win',
    zhText: '狼影散尽，古堡重获光明！好人阵营赢得本局胜利！',
    enText: 'The coven is vanquished and light returns to the manor. Villagers win!',
    zhRole: 'zh_judge_solemn',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'wolves_win',
    zhText: '血月当空，暗夜狼群彻底掌控了古堡！狼人阵营获胜！',
    enText: 'Under the blood moon, the pack claims the manor. Werewolves win!',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
];
