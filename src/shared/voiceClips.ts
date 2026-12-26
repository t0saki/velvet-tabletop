import type { VoiceClipDefinition } from './voice/clip.js';
import { LOBBY_VOICE } from './voice/lobby.js';
import { AVALON_VOICE } from './voice/avalon.js';
import { WEREWOLF_VOICE } from './voice/werewolf.js';
import { TEXAS_VOICE } from './voice/texas.js';
import { MONOPOLY_VOICE } from './voice/monopoly.js';
import { SKETCH_VOICE } from './voice/sketch.js';
import { UNDERCOVER_VOICE } from './voice/undercover.js';
import { LIARSDICE_VOICE } from './voice/liarsdice.js';
import { CODEWORDS_VOICE } from './voice/codewords.js';
import { ONEWORD_VOICE } from './voice/oneword.js';
import { GUANDAN_VOICE } from './voice/guandan.js';
import { INTRIGUE_VOICE } from './voice/intrigue.js';
import { ONENIGHT_VOICE } from './voice/onenight.js';
import { DREAMS_VOICE } from './voice/dreams.js';
import { DIAL_VOICE } from './voice/dial.js';
import { LIFTS_VOICE } from './voice/lifts.js';
import { VAULT_VOICE } from './voice/vault.js';
import { DERBY_VOICE } from './voice/derby.js';
import { KAIJU_VOICE } from './voice/kaiju.js';
import { ISLES_VOICE } from './voice/isles.js';
import { JEWELS_VOICE } from './voice/jewels.js';
import { LASTCARD_VOICE } from './voice/lastcard.js';
import { SILENCE_VOICE } from './voice/silence.js';

export type { VoiceClipDefinition, VoiceRolePreset } from './voice/clip.js';

export const VOICE_CLIP_CATALOG: VoiceClipDefinition[] = [
  ...LOBBY_VOICE,
  ...AVALON_VOICE,
  ...WEREWOLF_VOICE,
  ...TEXAS_VOICE,
  ...MONOPOLY_VOICE,
  ...SKETCH_VOICE,
  ...UNDERCOVER_VOICE,
  ...LIARSDICE_VOICE,
  ...CODEWORDS_VOICE,
  ...ONEWORD_VOICE,
  ...GUANDAN_VOICE,
  ...INTRIGUE_VOICE,
  ...ONENIGHT_VOICE,
  ...DREAMS_VOICE,
  ...DIAL_VOICE,
  ...LIFTS_VOICE,
  ...VAULT_VOICE,
  ...DERBY_VOICE,
  ...KAIJU_VOICE,
  ...ISLES_VOICE,
  ...JEWELS_VOICE,
  ...LASTCARD_VOICE,
  ...SILENCE_VOICE,
];

export type VoiceClipKey = (typeof VOICE_CLIP_CATALOG)[number]['key'];
