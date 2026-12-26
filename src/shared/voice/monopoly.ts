import type { VoiceClipDefinition } from './clip.js';

export const MONOPOLY_VOICE: VoiceClipDefinition[] = [
  {
    key: 'tycoon_open',
    zhText: '大都市今日开盘！掷骰、买地、盖楼，看谁能登上首富宝座！',
    enText: 'The metropolis is open for business! Roll, buy, build, and claim the tycoon’s throne!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'auction_open',
    zhText: '全场拍卖开始！看中这块地的，拿起手机出价！',
    enText: 'The auction is open! If you want this property, bid on your phone!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'bankrupt',
    zhText: '资金链断裂，一位财阀黯然破产退场！',
    enText: 'Financial collapse! A tycoon has declared bankruptcy!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
  {
    key: 'tycoon_winner',
    zhText: '钟声敲响，帝国资产结算完成！恭喜新任大都市首富诞生！',
    enText: 'Final bell! Net worth tallied—hail the new Metropolis Tycoon!',
    zhRole: 'zh_host_female',
    enRole: 'en_host_female',
  },
];
