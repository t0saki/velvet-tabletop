import type { GameId } from '../types.js';
import { AVALON_OPTIONS } from './avalon.js';
import { LIARSDICE_OPTIONS } from './liarsdice.js';
import { CODEWORDS_OPTIONS } from './codewords.js';
import { ONEWORD_OPTIONS } from './oneword.js';
import { GUANDAN_OPTIONS } from './guandan.js';
import { MONOPOLY_OPTIONS } from './monopoly.js';
import { SKETCH_OPTIONS } from './sketch.js';
import type { OptionSpec } from './spec.js';
import { TEXAS_OPTIONS } from './texas.js';
import { UNDERCOVER_OPTIONS } from './undercover.js';
import { WEREWOLF_OPTIONS } from './werewolf.js';

export { applyOptionPatch, type OptionSpec } from './spec.js';

/** Drives both the lobby form and server-side validation. */
export const GAME_OPTIONS: Record<GameId, readonly OptionSpec[]> = {
  avalon: AVALON_OPTIONS,
  werewolf: WEREWOLF_OPTIONS,
  texas: TEXAS_OPTIONS,
  monopoly: MONOPOLY_OPTIONS,
  sketch: SKETCH_OPTIONS,
  undercover: UNDERCOVER_OPTIONS,
  guandan: GUANDAN_OPTIONS,
  oneword: ONEWORD_OPTIONS,
  codewords: CODEWORDS_OPTIONS,
  liarsdice: LIARSDICE_OPTIONS,
};
