import {
  Banana,
  BatteryCharging,
  Beef,
  Camera,
  Clapperboard,
  CloudLightning,
  Egg,
  Flame,
  Footprints,
  HandCoins,
  Hospital,
  KeyRound,
  Landmark,
  LightbulbOff,
  Megaphone,
  Moon,
  Mountain,
  Newspaper,
  Orbit,
  PlaneLanding,
  Plug,
  Repeat,
  Sandwich,
  Shield,
  Soup,
  Swords,
  Tag,
  Triangle,
  UsersRound,
  VenetianMask,
  Waves,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { LocalizedText } from '../../../shared/types/common.js';
import { KAIJU_CARDS, type KaijuCardId } from '../../../shared/types/kaiju.js';

interface CardFace {
  icon: LucideIcon;
  name: LocalizedText;
  /** One sentence, built around the card's number. */
  effect: (n: number) => LocalizedText;
}

const FACES: Record<KaijuCardId, CardFace> = {
  front_page: {
    icon: Newspaper,
    name: { zh: '上头条', en: 'Front Page' },
    effect: (n) => ({ zh: `得 ${n} 名声`, en: `Gain ${n} fame` }),
  },
  movie: {
    icon: Clapperboard,
    name: { zh: '拍成电影', en: 'The Movie' },
    effect: (n) => ({ zh: `得 ${n} 名声`, en: `Gain ${n} fame` }),
  },
  statue: {
    icon: Landmark,
    name: { zh: '广场立像', en: 'Statue in the Square' },
    effect: (n) => ({ zh: `得 ${n} 名声`, en: `Gain ${n} fame` }),
  },
  rampage: {
    icon: Flame,
    name: { zh: '大闹一场', en: 'Rampage' },
    effect: (n) => ({ zh: `得 ${n} 名声，自己掉 ${n} 命`, en: `Gain ${n} fame, lose ${n} life` }),
  },
  night_market: {
    icon: Soup,
    name: { zh: '夜市扫街', en: 'Night Market' },
    effect: (n) => ({ zh: `回 ${n} 命，在城里也行`, en: `Heal ${n}, even in the city` }),
  },
  hot_spring: {
    icon: Waves,
    name: { zh: '泡温泉', en: 'Hot Spring' },
    effect: (n) => ({ zh: `回 ${n} 命，在城里也行`, en: `Heal ${n}, even in the city` }),
  },
  thunderstorm: {
    icon: CloudLightning,
    name: { zh: '雷阵雨', en: 'Thunderstorm' },
    effect: (n) => ({ zh: `每个对手掉 ${n} 命`, en: `Every rival loses ${n} life` }),
  },
  meteor: {
    icon: Orbit,
    name: { zh: '流星雨', en: 'Meteor Shower' },
    effect: (n) => ({ zh: `每个对手掉 ${n} 命`, en: `Every rival loses ${n} life` }),
  },
  tail_whip: {
    icon: Wind,
    name: { zh: '甩尾巴', en: 'Tail Whip' },
    effect: (n) => ({ zh: `名声最高的对手掉 ${n} 命`, en: `Rivals with the most fame lose ${n} life` }),
  },
  earthquake: {
    icon: Mountain,
    name: { zh: '地震', en: 'Earthquake' },
    effect: (n) => ({ zh: `城里的对手掉 ${n} 命`, en: `Rivals in the city lose ${n} life` }),
  },
  power_line: {
    icon: Plug,
    name: { zh: '偷接电线', en: 'Power Line' },
    effect: (n) => ({ zh: `从每个对手那里拿 ${n} 电`, en: `Take ${n} energy from every rival` }),
  },
  blackout: {
    icon: LightbulbOff,
    name: { zh: '全城停电', en: 'Blackout' },
    effect: (n) => ({ zh: `每个对手丢 ${n} 电`, en: `Every rival loses ${n} energy` }),
  },
  scandal: {
    icon: VenetianMask,
    name: { zh: '黑历史', en: 'Old Scandal' },
    effect: (n) => ({ zh: `名声最高的对手丢 ${n} 名声`, en: `Rivals with the most fame lose ${n} fame` }),
  },
  stolen_lunch: {
    icon: Sandwich,
    name: { zh: '抢便当', en: 'Stolen Lunch' },
    effect: (n) => ({ zh: `命最多的对手掉 ${n} 命，你回 ${n} 命`, en: `Rivals with the most life lose ${n}, you heal ${n}` }),
  },
  airdrop: {
    icon: PlaneLanding,
    name: { zh: '空降进城', en: 'Airdrop' },
    effect: () => ({ zh: '直接进城，把里面那只赶出去', en: 'Land in the city and push out who is there' }),
  },
  encore: {
    icon: Repeat,
    name: { zh: '再来一轮', en: 'Encore' },
    effect: () => ({ zh: '马上再来一回合，不算守城', en: 'Take another turn at once, without fame for holding' }),
  },
  second_head: {
    icon: UsersRound,
    name: { zh: '第二个脑袋', en: 'Second Head' },
    effect: (n) => ({ zh: `多掷 ${n} 颗骰子`, en: `Roll ${n} more die` }),
  },
  spring_legs: {
    icon: Footprints,
    name: { zh: '弹簧腿', en: 'Spring Legs' },
    effect: (n) => ({ zh: `每回合多掷 ${n} 次`, en: `${n} more roll every turn` }),
  },
  iron_scales: {
    icon: Shield,
    name: { zh: '铁鳞片', en: 'Iron Scales' },
    effect: (n) => ({ zh: `只有 ${n} 点的伤害打不疼你`, en: `Hits of just ${n} do not hurt you` }),
  },
  back_spikes: {
    icon: Triangle,
    name: { zh: '满背尖刺', en: 'Back Spikes' },
    effect: (n) => ({ zh: `谁用爪打你，谁掉 ${n} 命`, en: `Whoever claws you loses ${n} life` }),
  },
  selfie_stick: {
    icon: Camera,
    name: { zh: '自拍杆', en: 'Selfie Stick' },
    effect: (n) => ({ zh: `掷出三个 1，多得 ${n} 名声`, en: `Three 1s give ${n} more fame` }),
  },
  fan_club: {
    icon: Megaphone,
    name: { zh: '粉丝团', en: 'Fan Club' },
    effect: (n) => ({ zh: `每次用爪打疼别人，得 ${n} 名声`, en: `Gain ${n} fame when your claws hurt someone` }),
  },
  landlord: {
    icon: KeyRound,
    name: { zh: '包租公', en: 'Landlord' },
    effect: (n) => ({ zh: `在城里开始回合，多得 ${n} 名声`, en: `Start a turn in the city: ${n} more fame` }),
  },
  city_clinic: {
    icon: Hospital,
    name: { zh: '城中诊所', en: 'City Clinic' },
    effect: () => ({ zh: '在城里也能用心回命', en: 'Hearts heal you in the city too' }),
  },
  eel_tail: {
    icon: BatteryCharging,
    name: { zh: '电鳗尾巴', en: 'Eel Tail' },
    effect: (n) => ({ zh: `每回合开始得 ${n} 电`, en: `Start every turn with ${n} energy` }),
  },
  whetstone: {
    icon: Swords,
    name: { zh: '磨爪石', en: 'Whetstone' },
    effect: (n) => ({ zh: `掷出爪时，多打 ${n} 点`, en: `Your claws hit for ${n} more` }),
  },
  big_belly: {
    icon: Beef,
    name: { zh: '大肚腩', en: 'Big Belly' },
    effect: (n) => ({ zh: `命的上限加 ${n}，马上回 ${n} 命`, en: `${n} more life, now and as your maximum` }),
  },
  sticky_paws: {
    icon: HandCoins,
    name: { zh: '顺手牵电', en: 'Sticky Paws' },
    effect: (n) => ({ zh: `用爪打疼谁，就拿谁 ${n} 电`, en: `Take ${n} energy from everyone your claws hurt` }),
  },
  night_nurse: {
    icon: Moon,
    name: { zh: '夜班护士', en: 'Night Nurse' },
    effect: (n) => ({ zh: `每回合开始回 ${n} 命`, en: `Heal ${n} at the start of every turn` }),
  },
  regular: {
    icon: Tag,
    name: { zh: '老主顾', en: 'Regular Customer' },
    effect: (n) => ({ zh: `买牌便宜 ${n} 电`, en: `Cards cost you ${n} less` }),
  },
  spare_egg: {
    icon: Egg,
    name: { zh: '备用蛋', en: 'Spare Egg' },
    effect: (n) => ({ zh: `被打倒时剩 ${n} 命不倒，只管一次`, en: `Once: survive a knockout with ${n} life` }),
  },
  banana_peel: {
    icon: Banana,
    name: { zh: '香蕉皮', en: 'Banana Peel' },
    effect: (n) => ({ zh: `你逃走时，打你的那只掉 ${n} 命`, en: `When you flee, your attacker loses ${n} life` }),
  },
};

export const cardIcon = (card: KaijuCardId): LucideIcon => FACES[card].icon;
export const cardName = (card: KaijuCardId): LocalizedText => FACES[card].name;
export const cardEffect = (card: KaijuCardId): LocalizedText => FACES[card].effect(KAIJU_CARDS[card].n);
