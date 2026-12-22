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
};

export function getGameDefinition(gameId: GameId) {
  return GAME_REGISTRY[gameId];
}
