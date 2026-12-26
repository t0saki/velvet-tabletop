import type { GameId } from '../types.js';
import type { LocalizedText } from '../types/common.js';

export type GameKind = 'hidden' | 'words' | 'cards' | 'dice' | 'strategy';

export interface GameCatalogEntry {
  id: GameId;
  /** The shelf it stands on in the lobby. */
  kind: GameKind;
  title: LocalizedText;
  subtitle: LocalizedText;
  classicTag: LocalizedText;
  minPlayers: number;
  maxPlayers: number;
  /** Player counts where the game is at its best; drives the lobby's suggestions. */
  bestPlayers: [min: number, max: number];
  durationMins: [min: number, max: number];
  coverImage: string;
  /** Still backdrop, shown on phones and while the video loads. */
  stageImage: string;
  /** Looping backdrop for the TV. */
  backdropVideo?: string;
  bgmTrack: string;
  accentColor: string;
  quickRules: {
    zh: string[];
    en: string[];
  };
}
