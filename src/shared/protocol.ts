import type { LocalizedText } from './types/common.js';
import type {
  EmojiReaction,
  GameId,
  HostMode,
  Language,
  RoomPublicState,
  RoomStatus,
} from './types.js';

/**
 * The Socket.IO contract shared by server and client.
 *
 * Every client event is `(payload, ack?)`. Every ack is a `Reply`, so callers can always
 * tell success from failure, and failures carry a code the client translates.
 */

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'RATE_LIMITED'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'NOT_IN_ROOM'
  | 'NOT_ALLOWED'
  | 'WRONG_STATUS'
  | 'TOO_FEW_PLAYERS'
  | 'TOO_MANY_PLAYERS'
  | 'ACTION_REJECTED'
  | 'SERVER_ERROR'
  | 'TIMEOUT';

export interface Failure {
  ok: false;
  code: ErrorCode;
  /** Set when the game itself explains the refusal. */
  message?: LocalizedText;
}

export type Reply<T extends object = object> = ({ ok: true } & T) | Failure;
export type AckFn<T extends object = object> = (res: Reply<T>) => void;

export type ConnectionRole = 'player' | 'tv' | 'spectator';

/** Who the receiving device is, as decided by the server. */
export interface Viewer {
  role: ConnectionRole;
  playerId: string | null;
  /** May use the host controls: the host, or a TV while no human host is online. */
  canControl: boolean;
  /** Set for a guest who waits although the next match of this game has no seat left for them. */
  noSeatNext?: boolean;
}

/** One atomic snapshot: public and private state always belong to the same moment. */
export interface RoomSync {
  room: RoomPublicState;
  priv: unknown;
  you: Viewer;
}

export interface JoinResult {
  roomCode: string;
  playerId: string | null;
  role: ConnectionRole;
}

export interface CreateRoomPayload {
  playerToken: string;
  role: 'player' | 'tv';
  hostMode?: HostMode;
  name?: string;
  avatarId?: string;
  language?: Language;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerToken: string;
  role: 'player' | 'tv';
  name?: string;
  avatarId?: string;
}

/** What a guest sees about a room before sitting down. */
export interface RoomPeek {
  roomCode: string;
  gameId: GameId;
  status: RoomStatus;
  seatCount: number;
  hostName: string | null;
  language: Language;
  /** The caller's token already owns a seat here: rejoin without asking anything. */
  hasSeat: boolean;
}

export interface ClientToServerEvents {
  'room:create': (p: CreateRoomPayload, ack?: AckFn<JoinResult>) => void;
  'room:join': (p: JoinRoomPayload, ack?: AckFn<JoinResult>) => void;
  'room:peek': (p: { roomCode: string; playerToken: string }, ack?: AckFn<RoomPeek>) => void;
  'room:leave': (p?: object, ack?: AckFn) => void;
  'room:resync': (p?: object, ack?: AckFn) => void;
  'room:updateProfile': (p: { name?: string; avatarId?: string }, ack?: AckFn) => void;
  'room:setLanguage': (p: { language: Language }, ack?: AckFn) => void;
  'room:selectGame': (p: { gameId: GameId }, ack?: AckFn) => void;
  'room:updateOptions': (p: Record<string, unknown>, ack?: AckFn) => void;
  'room:addBot': (p?: object, ack?: AckFn) => void;
  'room:removeBot': (p?: { playerId?: string }, ack?: AckFn) => void;
  'room:kickPlayer': (p: { playerId: string }, ack?: AckFn) => void;
  'room:transferHost': (p: { playerId: string }, ack?: AckFn) => void;
  'room:toggleBotTakeover': (p: { playerId: string }, ack?: AckFn) => void;
  'room:moveSeat': (p: { playerId: string; direction: -1 | 1 }, ack?: AckFn) => void;
  'room:startGame': (p?: object, ack?: AckFn) => void;
  'room:pause': (p?: object, ack?: AckFn) => void;
  'room:resume': (p?: object, ack?: AckFn) => void;
  'room:forceSkip': (p?: object, ack?: AckFn) => void;
  'room:returnToLobby': (p?: object, ack?: AckFn) => void;
  'room:resetScores': (p?: object, ack?: AckFn) => void;
  'room:reaction': (p: { emoji: string }, ack?: AckFn) => void;
  'game:action': (p: Record<string, unknown>, ack?: AckFn) => void;
}

export type ClientEvent = keyof ClientToServerEvents;

export type EvictionReason = 'kicked' | 'replaced' | 'closed';

export interface ServerToClientEvents {
  'room:sync': (sync: RoomSync) => void;
  'room:reaction': (reaction: EmojiReaction) => void;
  'room:evicted': (p: { reason: EvictionReason }) => void;
  'room:notice': (p: { message: LocalizedText }) => void;
}
