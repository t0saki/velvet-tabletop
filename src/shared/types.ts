import type { VoiceClipKey } from './voiceClips.js';

export type GameId =
  | 'avalon'
  | 'werewolf'
  | 'texas'
  | 'monopoly'
  | 'sketch'
  | 'undercover'
  | 'liarsdice'
  | 'codewords'
  | 'oneword'
  | 'guandan'
  | 'intrigue'
  | 'onenight'
  | 'dreams'
  | 'dial'
  | 'lifts'
  | 'vault'
  | 'derby'
  | 'kaiju'
  | 'isles'
  | 'jewels'
  | 'lastcard'
  | 'silence';

export type Language = 'zh' | 'en';

export type RoomStatus = 'lobby' | 'playing' | 'paused';

export type HostMode = 'play' | 'tv_only';

export interface PlayerSeat {
  id: string;
  seatIndex: number;
  name: string;
  avatarId: string;
  connected: boolean;
  isHost: boolean;
  isBot: boolean;
  botTakeover?: boolean;
  ready: boolean;
  score: number;
}

/** Arrived while a match was running; takes a seat as soon as the room is back in the lobby. */
export interface WaitingGuest {
  id: string;
  name: string;
  avatarId: string;
  connected: boolean;
}

export interface EmojiReaction {
  id: string;
  seatIndex: number;
  playerName: string;
  emoji: string;
  ts: number;
}

export interface LanNetworkInfo {
  port: number;
  addresses: Array<{
    name: string;
    ip: string;
    url: string;
  }>;
  primaryUrl: string;
}

export interface ActiveVoiceClip {
  clipKey: VoiceClipKey | string;
  seq: number;
  ts: number;
}

export interface RoomPublicState {
  roomCode: string;
  hostMode: HostMode;
  selectedGameId: GameId;
  gameOptions: Record<string, unknown>;
  status: RoomStatus;
  /** Increases with every match, so clients can reset per-match UI state. */
  matchId: number;
  language: Language;
  /** How many matches of each game this table has started tonight. */
  played: Partial<Record<GameId, number>>;
  seats: PlayerSeat[];
  waiting: WaitingGuest[];
  hasTvConnected: boolean;
  gamePublic: unknown;
  activeVoiceClip?: ActiveVoiceClip;
  lastSfx?: { name: string; seq: number };
  /** Server timestamp; while set, countdowns are frozen at this moment. */
  pausedAt?: number;
  /** Every phone is gone while a TV is still on: the match stands still until one is back. */
  waitingForPlayers: boolean;
  serverTime: number;
}
