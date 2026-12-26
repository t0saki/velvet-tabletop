import type { GameId } from './types.js';
import type { LocalizedText } from './types/common.js';
import type { GameCatalogEntry, GameKind } from './catalog/entry.js';
import { AVALON_CATALOG } from './catalog/avalon.js';
import { WEREWOLF_CATALOG } from './catalog/werewolf.js';
import { TEXAS_CATALOG } from './catalog/texas.js';
import { MONOPOLY_CATALOG } from './catalog/monopoly.js';
import { SKETCH_CATALOG } from './catalog/sketch.js';
import { UNDERCOVER_CATALOG } from './catalog/undercover.js';
import { LIARSDICE_CATALOG } from './catalog/liarsdice.js';
import { CODEWORDS_CATALOG } from './catalog/codewords.js';
import { ONEWORD_CATALOG } from './catalog/oneword.js';
import { GUANDAN_CATALOG } from './catalog/guandan.js';
import { INTRIGUE_CATALOG } from './catalog/intrigue.js';
import { ONENIGHT_CATALOG } from './catalog/onenight.js';
import { DREAMS_CATALOG } from './catalog/dreams.js';
import { DIAL_CATALOG } from './catalog/dial.js';
import { LIFTS_CATALOG } from './catalog/lifts.js';
import { VAULT_CATALOG } from './catalog/vault.js';
import { DERBY_CATALOG } from './catalog/derby.js';
import { KAIJU_CATALOG } from './catalog/kaiju.js';
import { ISLES_CATALOG } from './catalog/isles.js';
import { JEWELS_CATALOG } from './catalog/jewels.js';
import { LASTCARD_CATALOG } from './catalog/lastcard.js';
import { SILENCE_CATALOG } from './catalog/silence.js';

export type { GameCatalogEntry, GameKind } from './catalog/entry.js';

export const GAME_CATALOG: GameCatalogEntry[] = [
  AVALON_CATALOG,
  WEREWOLF_CATALOG,
  TEXAS_CATALOG,
  MONOPOLY_CATALOG,
  SKETCH_CATALOG,
  UNDERCOVER_CATALOG,
  LIARSDICE_CATALOG,
  CODEWORDS_CATALOG,
  ONEWORD_CATALOG,
  GUANDAN_CATALOG,
  INTRIGUE_CATALOG,
  ONENIGHT_CATALOG,
  DREAMS_CATALOG,
  DIAL_CATALOG,
  LIFTS_CATALOG,
  VAULT_CATALOG,
  DERBY_CATALOG,
  KAIJU_CATALOG,
  ISLES_CATALOG,
  JEWELS_CATALOG,
  LASTCARD_CATALOG,
  SILENCE_CATALOG,
];

/** The shelves in the lobby, in the order they are shown. */
export const GAME_KINDS: ReadonlyArray<{ id: GameKind; label: LocalizedText }> = [
  { id: 'hidden', label: { zh: '身份与吹牛', en: 'Secrets & bluffing' } },
  { id: 'words', label: { zh: '猜词与创意', en: 'Words & pictures' } },
  { id: 'cards', label: { zh: '牌类', en: 'Cards' } },
  { id: 'dice', label: { zh: '骰子与冒险', en: 'Dice & daring' } },
  { id: 'strategy', label: { zh: '策略经营', en: 'Strategy' } },
];

export interface AvatarMeta {
  id: string;
  image: string;
  label: LocalizedText;
}

const avatar = (id: string, zh: string, en: string): AvatarMeta => ({
  id,
  image: `/images/avatars/${id}.webp`,
  label: { zh, en },
});

/** More than twice as many as there are seats. Each has its own background colour. */
export const AVATARS: AvatarMeta[] = [
  avatar('fox', '狐狸', 'Fox'),
  avatar('cat', '黑猫', 'Black cat'),
  avatar('owl', '猫头鹰', 'Owl'),
  avatar('panda', '熊猫', 'Panda'),
  avatar('rabbit', '兔子', 'Rabbit'),
  avatar('tiger', '老虎', 'Tiger'),
  avatar('frog', '青蛙', 'Frog'),
  avatar('penguin', '企鹅', 'Penguin'),
  avatar('bear', '熊', 'Bear'),
  avatar('pig', '小猪', 'Pig'),
  avatar('octopus', '章鱼', 'Octopus'),
  avatar('wolf', '狼', 'Wolf'),
  avatar('crocodile', '鳄鱼', 'Crocodile'),
  avatar('hedgehog', '刺猬', 'Hedgehog'),
  avatar('whale', '鲸鱼', 'Whale'),
  avatar('dog', '柴犬', 'Shiba'),
  avatar('lion', '狮子', 'Lion'),
  avatar('goose', '大鹅', 'Goose'),
  avatar('shark', '鲨鱼', 'Shark'),
  avatar('bee', '蜜蜂', 'Bee'),
  avatar('dragon', '龙', 'Dragon'),
  avatar('ghost', '幽灵', 'Ghost'),
  avatar('alien', '外星人', 'Alien'),
  avatar('cactus', '仙人掌', 'Cactus'),
];

export const REACTION_EMOJIS = ['😂', '🔥', '😱', '🤔', '👏', '💀', '🎭', '💰'];

export const BOT_NAMES: LocalizedText[] = [
  { zh: '伯爵 AI', en: 'Earl Bot' },
  { zh: '公爵夫人 AI', en: 'Duchess Bot' },
  { zh: '黑桃K AI', en: 'King Spades' },
  { zh: '月光女巫 AI', en: 'Luna Bot' },
  { zh: '大亨先生 AI', en: 'Baron Bot' },
  { zh: '达芬奇 AI', en: 'Vinci Bot' },
  { zh: '夜莺 AI', en: 'Vesper Bot' },
  { zh: '金库管家 AI', en: 'Sterling Bot' },
  { zh: '怪盗 AI', en: 'Lupin Bot' },
];

export function getGameCatalogEntry(id: GameId): GameCatalogEntry {
  return GAME_CATALOG.find((g) => g.id === id) ?? GAME_CATALOG[0];
}

export function playerRange({ minPlayers, maxPlayers }: GameCatalogEntry): string {
  return minPlayers === maxPlayers ? String(minPlayers) : `${minPlayers}–${maxPlayers}`;
}

/** Whether a game can be played with `count` people, and whether it is at its best then. */
export function fitFor(game: GameCatalogEntry, count: number): 'best' | 'ok' | 'no' {
  if (count < game.minPlayers || count > game.maxPlayers) return 'no';
  return count >= game.bestPlayers[0] && count <= game.bestPlayers[1] ? 'best' : 'ok';
}
