import type { VoiceClipDefinition } from './clip.js';

export const LOBBY_VOICE: VoiceClipDefinition[] = [
  {
    key: 'welcome_stage',
    zhText: '欢迎来到天鹅绒桌游盒，请各位玩家手机扫码入座，准备开启今晚的狂欢之夜。',
    enText: 'Welcome to Velvet Tabletop. Scan the QR code on your phone to take a seat and begin tonight’s party.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'game_starting',
    zhText: '全员就位，好戏正式开场！请按住卡片，看清自己的词。',
    enText: 'All seats are ready. Let the games begin! Hold your card to read your secret word.',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
