import type { GameId } from '../../shared/types.js';
import type { GameDefinition } from './engine.js';
import { avalonGame } from './avalon.js';
import { werewolfGame } from './werewolf.js';
import { texasGame } from './texas.js';
import { monopolyGame } from './monopoly.js';
import { sketchGame } from './sketch.js';
import { undercoverGame } from './undercover.js';
import { guandanGame } from './guandan.js';
import { onewordGame } from './oneword.js';
import { codewordsGame } from './codewords.js';
import { liarsdiceGame } from './liarsdice.js';
import { intrigueGame } from './intrigue.js';
import { onenightGame } from './onenight.js';
import { dreamsGame } from './dreams.js';
import { dialGame } from './dial.js';
import { liftsGame } from './lifts.js';
import { vaultGame } from './vault.js';
import { derbyGame } from './derby.js';
import { kaijuGame } from './kaiju.js';
import { islesGame } from './isles.js';
import { jewelsGame } from './jewels.js';
import { lastcardGame } from './lastcard.js';
import { silenceGame } from './silence.js';

export const GAME_REGISTRY: Record<GameId, GameDefinition<any, any, any, any, any>> = {
  avalon: avalonGame,
  werewolf: werewolfGame,
  texas: texasGame,
  monopoly: monopolyGame,
  sketch: sketchGame,
  undercover: undercoverGame,
  guandan: guandanGame,
  oneword: onewordGame,
  codewords: codewordsGame,
  liarsdice: liarsdiceGame,
  intrigue: intrigueGame,
  onenight: onenightGame,
  dreams: dreamsGame,
  dial: dialGame,
  lifts: liftsGame,
  vault: vaultGame,
  derby: derbyGame,
  kaiju: kaijuGame,
  isles: islesGame,
  jewels: jewelsGame,
  lastcard: lastcardGame,
  silence: silenceGame,
};

export function getGameDefinition(gameId: GameId) {
  return GAME_REGISTRY[gameId];
}
