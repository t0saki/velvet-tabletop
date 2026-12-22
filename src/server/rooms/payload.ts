import { AVATARS, REACTION_EMOJIS } from '../../shared/catalog.js';
import type {
  ClientEvent,
  ClientToServerEvents,
  CreateRoomPayload,
  JoinRoomPayload,
} from '../../shared/protocol.js';
import type { GameId, Language } from '../../shared/types.js';
import { GAME_REGISTRY } from '../games/registry.js';

/** Parsers for everything a phone can send. They return null when the payload is unusable. */

type Raw = Record<string, unknown>;

export function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const str = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.length <= max ? v : undefined;

/** Trim, drop control and bidi-override characters, and cut to 16 visible characters. */
export function cleanName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value
    .slice(0, 200)
    .replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...text].slice(0, 16).join('').trim() || undefined;
}

const avatar = (v: unknown) => AVATARS.find((a) => a.id === v)?.id;
const language = (v: unknown): Language | undefined => (v === 'zh' || v === 'en' ? v : undefined);
const token = (v: unknown) => {
  const t = str(v, 128);
  return t && t.length >= 4 ? t : undefined;
};
const roomCode = (v: unknown) => str(v, 16)?.trim().toUpperCase() || undefined;
const role = (v: unknown): 'player' | 'tv' => (v === 'tv' ? 'tv' : 'player');

const nothing = () => ({});
const target = (raw: Raw) => {
  const playerId = str(raw.playerId, 64);
  return playerId ? { playerId } : null;
};

type PayloadOf<E extends ClientEvent> = NonNullable<Parameters<ClientToServerEvents[E]>[0]>;

export const PARSERS: { [E in ClientEvent]: (raw: Raw) => PayloadOf<E> | null } = {
  'room:create': (raw): CreateRoomPayload | null => {
    const playerToken = token(raw.playerToken);
    if (!playerToken) return null;
    return {
      playerToken,
      role: raw.hostMode === 'tv_only' ? 'tv' : role(raw.role),
      name: cleanName(raw.name),
      avatarId: avatar(raw.avatarId),
      language: language(raw.language),
    };
  },
  'room:join': (raw): JoinRoomPayload | null => {
    const playerToken = token(raw.playerToken);
    const code = roomCode(raw.roomCode);
    if (!playerToken || !code) return null;
    return {
      roomCode: code,
      playerToken,
      role: role(raw.role),
      name: cleanName(raw.name),
      avatarId: avatar(raw.avatarId),
    };
  },
  'room:peek': (raw) => {
    const playerToken = token(raw.playerToken);
    const code = roomCode(raw.roomCode);
    return playerToken && code ? { playerToken, roomCode: code } : null;
  },
  'room:leave': nothing,
  'room:resync': nothing,
  'room:updateProfile': (raw) => ({ name: cleanName(raw.name), avatarId: avatar(raw.avatarId) }),
  'room:setLanguage': (raw) => {
    const lang = language(raw.language);
    return lang ? { language: lang } : null;
  },
  'room:selectGame': (raw) =>
    typeof raw.gameId === 'string' && Object.hasOwn(GAME_REGISTRY, raw.gameId)
      ? { gameId: raw.gameId as GameId }
      : null,
  'room:updateOptions': (raw) => raw,
  'room:addBot': nothing,
  'room:removeBot': (raw) => ({ playerId: str(raw.playerId, 64) }),
  'room:kickPlayer': target,
  'room:transferHost': target,
  'room:toggleBotTakeover': target,
  'room:moveSeat': (raw) => {
    const t = target(raw);
    return t && (raw.direction === 1 || raw.direction === -1)
      ? { ...t, direction: raw.direction }
      : null;
  },
  'room:startGame': nothing,
  'room:pause': nothing,
  'room:resume': nothing,
  'room:forceSkip': nothing,
  'room:returnToLobby': nothing,
  'room:resetScores': nothing,
  'room:reaction': (raw) =>
    typeof raw.emoji === 'string' && REACTION_EMOJIS.includes(raw.emoji)
      ? { emoji: raw.emoji }
      : null,
  'game:action': (raw) => (typeof raw.type === 'string' ? raw : null),
};

/** Token bucket: generous for real play, a wall for a stuck button or a script. */
export class RateLimiter {
  private tokens: number;
  private last = Date.now();
  constructor(
    private readonly burst: number,
    private readonly perSecond: number,
  ) {
    this.tokens = burst;
  }

  take(now = Date.now()): boolean {
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.last) / 1000) * this.perSecond);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}
