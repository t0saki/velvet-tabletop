import type {
  ActiveVoiceClip,
  GameId,
  HostMode,
  Language,
  PlayerSeat,
  RoomPublicState,
  RoomStatus,
  WaitingGuest,
} from '../../shared/types.js';
import type { GameDefinition, StepEffects } from '../games/engine.js';
import { shiftGameDeadlines } from '../games/engine.js';
import { getGameDefinition } from '../games/registry.js';

export const MAX_SEATS = 10;

export interface Seat extends PlayerSeat {
  playerToken: string;
  socketId: string | null;
  /** Walked out mid-match: the AI finishes their game, then the seat is freed. */
  left?: boolean;
}

export interface Room {
  roomCode: string;
  hostMode: HostMode;
  selectedGameId: GameId;
  gameOptions: Record<string, unknown>;
  status: RoomStatus;
  matchId: number;
  matchStartedAt?: number;
  language: Language;
  seats: Seat[];
  waiting: Seat[];
  tvSocketIds: Set<string>;
  gameState: unknown;
  voiceSeq: number;
  sfxSeq: number;
  activeVoiceClip?: ActiveVoiceClip;
  lastSfx?: { name: string; seq: number };
  pausedAt?: number;
  /** Set while no player is connected: the match waits instead of timing everyone out. */
  frozenAt?: number;
  /** Since when every player has been gone, whether or not a TV is still on. */
  awaySince?: number;
  hostOfflineSince?: number;
  /** The host who lost the crown by dropping off; gets it back on return. */
  displacedHostId?: string;
  botReadyAt: Record<string, number>;
  /** Matches started this evening, per game. */
  played: Partial<Record<GameId, number>>;
  /** Words and cards already played this evening, per game. */
  usedContent: Partial<Record<GameId, string[]>>;
  /** Consecutive engine exceptions in the tick loop. */
  faults: number;
  lastActivityAt: number;
}

export function gameOf(room: Room): GameDefinition<any, any, any, any, any> {
  return getGameDefinition(room.selectedGameId);
}

export function toPublicSeat(seat: Seat): PlayerSeat {
  return {
    id: seat.id,
    seatIndex: seat.seatIndex,
    name: seat.name,
    avatarId: seat.avatarId,
    connected: seat.connected,
    isHost: seat.isHost,
    isBot: seat.isBot,
    botTakeover: seat.botTakeover,
    ready: seat.ready,
    score: seat.score,
  };
}

function toWaitingGuest(seat: Seat): WaitingGuest {
  return { id: seat.id, name: seat.name, avatarId: seat.avatarId, connected: seat.connected };
}

export function toPublicState(room: Room, now: number): RoomPublicState {
  return {
    roomCode: room.roomCode,
    hostMode: room.hostMode,
    selectedGameId: room.selectedGameId,
    gameOptions: room.gameOptions,
    status: room.status,
    matchId: room.matchId,
    language: room.language,
    played: room.played,
    seats: room.seats.map(toPublicSeat),
    waiting: room.waiting.map(toWaitingGuest),
    hasTvConnected: room.tvSocketIds.size > 0,
    gamePublic: room.gameState == null ? null : gameOf(room).projectPublic(room.gameState),
    activeVoiceClip: room.activeVoiceClip,
    lastSfx: room.lastSfx,
    pausedAt: room.pausedAt ?? room.frozenAt,
    waitingForPlayers: room.frozenAt !== undefined,
    serverTime: now,
  };
}

export function anyoneConnected(room: Room): boolean {
  return (
    room.tvSocketIds.size > 0 ||
    room.seats.some((s) => s.connected) ||
    room.waiting.some((s) => s.connected)
  );
}

/** There are people in this room, but none of their phones is connected. */
export function everyoneAway(room: Room): boolean {
  const people = [...room.seats.filter((s) => !s.isBot && !s.left), ...room.waiting];
  return people.length > 0 && !people.some((s) => s.connected);
}

// ---------------------------------------------------------------- hosting

const canHost = (s: Seat) => !s.isBot && !s.left;

export function connectedHost(room: Room): Seat | undefined {
  return room.seats.find((s) => s.isHost && s.connected && canHost(s));
}

export function setHost(room: Room, hostId: string | null): void {
  for (const s of room.seats) s.isHost = s.id === hostId;
  room.hostOfflineSince = undefined;
}

/** Make sure a room with people in it has a host, preferring someone who is online. */
export function ensureHost(room: Room): void {
  if (room.seats.some((s) => s.isHost && canHost(s))) return;
  const next = room.seats.find((s) => canHost(s) && s.connected) ?? room.seats.find(canHost);
  setHost(room, next?.id ?? null);
}

/**
 * Hand the room to someone who is online once the host has been gone for `graceMs`.
 * Returns the new host when a change happened.
 */
export function migrateHostIfGone(room: Room, now: number, graceMs: number): Seat | null {
  const host = room.seats.find((s) => s.isHost);
  if (!host || host.connected) {
    room.hostOfflineSince = undefined;
    return null;
  }
  room.hostOfflineSince ??= now;
  if (now - room.hostOfflineSince < graceMs) return null;
  const next = room.seats.find((s) => canHost(s) && s.connected);
  if (!next) return null;
  room.displacedHostId ??= host.id;
  setHost(room, next.id);
  return next;
}

/**
 * Guests are watching a match that nobody at the table is left to run: end it and seat them.
 * Someone who only dropped off gets `graceMs` to return, as in migrateHostIfGone.
 */
export function handOverToGuests(room: Room, now: number, graceMs: number): boolean {
  if (room.status === 'lobby' || !room.waiting.some((s) => s.connected)) return false;
  if (room.seats.some((s) => canHost(s) && s.connected)) return false;
  const host = room.seats.find((s) => s.isHost && canHost(s));
  if (host && now - (room.hostOfflineSince ?? now) < graceMs) return false;
  endMatch(room);
  migrateHostIfGone(room, now, 0);
  return true;
}

export function restoreDisplacedHost(room: Room, seat: Seat): void {
  if (room.displacedHostId !== seat.id) return;
  room.displacedHostId = undefined;
  setHost(room, seat.id);
}

// ---------------------------------------------------------------- roster

export function reindex(seats: Seat[]): void {
  seats.forEach((s, i) => {
    s.seatIndex = i;
  });
}

/** How many can play the selected game at this table. */
export const matchCapacity = (room: Room): number => Math.min(MAX_SEATS, gameOf(room).maxPlayers);

/**
 * Who sits down next: people who left are gone, and guests who arrived mid-match take a free
 * seat or replace an AI. A guest whose phone is locked right now keeps waiting.
 */
export function planRoster(room: Room, capacity = MAX_SEATS): { seats: Seat[]; waiting: Seat[] } {
  const seats = room.seats.filter((s) => !s.left);
  const waiting: Seat[] = [];
  for (const guest of room.waiting) {
    const botIdx = seats.findLastIndex((s) => s.isBot);
    if (!guest.connected) waiting.push(guest);
    else if (seats.length < capacity) seats.push(guest);
    else if (botIdx >= 0) seats[botIdx] = guest;
    else waiting.push(guest);
  }
  return { seats, waiting };
}

export function commitRoster(room: Room, roster: { seats: Seat[]; waiting: Seat[] }): void {
  room.seats = roster.seats;
  room.waiting = roster.waiting;
  reindex(room.seats);
  ensureHost(room);
}

export function uniqueName(room: Room, wanted: string, ownId?: string): string {
  const taken = new Set(
    [...room.seats, ...room.waiting].filter((s) => s.id !== ownId).map((s) => s.name),
  );
  if (!taken.has(wanted)) return wanted;
  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const candidate = [...wanted].slice(0, 16 - suffix.length).join('') + suffix;
    if (!taken.has(candidate)) return candidate;
  }
}

// ---------------------------------------------------------------- match

/** More than any word list holds, so nothing repeats before the list runs out. */
const MAX_USED_CONTENT = 1_000;

export function applyEffects(room: Room, step: StepEffects, now: number): void {
  for (const [playerId, delta] of Object.entries(step.scoreDeltas ?? {})) {
    const seat = room.seats.find((s) => s.id === playerId);
    if (seat && Number.isFinite(delta)) seat.score = Math.max(0, seat.score + Math.round(delta));
  }
  if (step.voiceClip) {
    room.voiceSeq += 1;
    room.activeVoiceClip = { clipKey: step.voiceClip, seq: room.voiceSeq, ts: now };
  }
  if (step.sfx) {
    room.sfxSeq += 1;
    room.lastSfx = { name: step.sfx, seq: room.sfxSeq };
  }
  if (step.usedContent?.length) {
    const seen = room.usedContent[room.selectedGameId] ?? [];
    room.usedContent[room.selectedGameId] = [...seen, ...step.usedContent].slice(-MAX_USED_CONTENT);
  }
}

export function shiftClock(room: Room, deltaMs: number): void {
  if (deltaMs <= 0) return;
  if (room.gameState != null) {
    room.gameState = shiftGameDeadlines(gameOf(room), room.gameState, deltaMs);
  }
  for (const id of Object.keys(room.botReadyAt)) room.botReadyAt[id] += deltaMs;
}

/** The match stood still while nobody was connected; give the time back. */
export function thaw(room: Room, now: number): void {
  if (room.frozenAt === undefined) return;
  const since = room.frozenAt;
  room.frozenAt = undefined;
  shiftClock(room, now - since);
}

export const phaseOf = (state: unknown) => (state as { phase?: unknown } | null)?.phase;

export function endMatch(room: Room): void {
  room.status = 'lobby';
  room.gameState = null;
  room.pausedAt = undefined;
  room.frozenAt = undefined;
  room.botReadyAt = {};
  room.faults = 0;
  for (const s of room.seats) s.botTakeover = false;
  commitRoster(room, planRoster(room));
}
