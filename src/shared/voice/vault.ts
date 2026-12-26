import type { VoiceClipDefinition } from './clip.js';

export const VAULT_VOICE: VoiceClipDefinition[] = [
  {
    key: 'vault_start',
    zhText: '密室的门开了。宝石人人有份，危险也是。什么时候回头，你们自己定。',
    enText: 'The vault stands open. There are gems for everyone, and dangers too. When to turn back is up to you.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'vault_collapse',
    zhText: '又碰上了！还在里面的人，什么也没带出来。',
    enText: 'There it is again! Whoever is still inside comes out with nothing.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'vault_last',
    zhText: '最后一次探险。想翻盘的，就看这一趟了。',
    enText: 'The last expedition. If you want to turn this around, do it now.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
  {
    key: 'vault_winner',
    zhText: '密室关门。打开箱子数一数，看看谁带回来的最多。',
    enText: 'The vault is closed. Open the chests and see who brought home the most.',
    zhRole: 'zh_judge_suspense',
    enRole: 'en_judge_werewolf',
  },
];
