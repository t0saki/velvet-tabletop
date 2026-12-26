import type { VoiceClipDefinition } from './clip.js';

export const TEXAS_VOICE: VoiceClipDefinition[] = [
  {
    key: 'new_hand',
    zhText: '新一手牌开始，盲注已下，各位请看底牌。',
    enText: 'New hand dealt. Blinds are posted—check your hole cards.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'flop',
    zhText: '翻牌圈，三张公共牌已发出，请行动。',
    enText: 'Here comes the flop. Three community cards are on the felt.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'turn',
    zhText: '转牌发出，局势逐渐明朗。',
    enText: 'Fourth street—here is the turn card.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'river',
    zhText: '河牌揭晓，最后的决胜时刻到了。',
    enText: 'Final card on the river. Make your decisive move.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'all_in',
    zhText: '全下！桌上的筹码已经推入底池中心！',
    enText: 'All in! The chips are pushed into the center pot!',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'showdown',
    zhText: '亮牌比大小！让我们揭晓谁才是本手牌的真正赢家。',
    enText: 'Showdown! Reveal your hands to claim the pot.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_runout',
    zhText: '全下对决！底牌都翻开，看公共牌怎么说。',
    enText: 'All-in and called. The cards are up; the board decides.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_blinds_up',
    zhText: '盲注上涨，新一手牌开始。',
    enText: 'Blinds go up. New hand.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_last_hand',
    zhText: '最后一手牌，祝各位好运。',
    enText: 'This is the last hand. Good luck, everyone.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
  {
    key: 'texas_end',
    zhText: '牌局落幕，来看看谁是今天的赢家。',
    enText: 'The session is over. Let’s see who came out on top.',
    zhRole: 'zh_dealer_female',
    enRole: 'en_dealer_male',
  },
];
