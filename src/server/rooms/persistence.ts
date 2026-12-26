import fs from 'node:fs';
import path from 'node:path';
import { GAME_OPTIONS, applyOptionPatch } from '../../shared/options/index.js';
import { shiftGameDeadlines } from '../games/engine.js';
import { GAME_REGISTRY } from '../games/registry.js';
import { endMatch, gameOf, type Room } from './room.js';

const SNAPSHOT_VERSION = 1;

type SavedRoom = Omit<Room, 'tvSocketIds'>;

/**
 * Keeps running rooms on disk so that restarting the server (or a crash, or a laptop that
 * went to sleep) does not end the evening. Phones reconnect on their own afterwards.
 *
 * The file holds every secret of the running matches; it is readable by the owner only.
 */
export class RoomSnapshotStore {
  private readonly file: string;
  private writing: Promise<void> = Promise.resolve();

  constructor(dir: string) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'rooms.json');
  }

  load(now: number, maxAgeMs: number): Room[] {
    let raw: string;
    try {
      raw = fs.readFileSync(this.file, 'utf8');
    } catch {
      return [];
    }
    try {
      const data = JSON.parse(raw) as { version: number; savedAt: number; rooms: SavedRoom[] };
      if (data.version !== SNAPSHOT_VERSION) return [];
      return data.rooms
        .filter((r) => now - r.lastActivityAt < maxAgeMs)
        .map((r) => fitToThisVersion({
          ...r,
          tvSocketIds: new Set<string>(),
          seats: r.seats.map(offline),
          waiting: r.waiting.map(offline),
          // The match stands still until somebody is back.
          frozenAt: r.status === 'playing' ? (r.frozenAt ?? data.savedAt) : undefined,
          hostOfflineSince: undefined,
          played: r.played ?? {},
          faults: 0,
        }));
    } catch (err) {
      console.warn('[rooms] ignoring unreadable snapshot:', err);
      return [];
    }
  }

  save(rooms: Iterable<Room>, now: number): Promise<void> {
    const body = serialize(rooms, now);
    this.writing = this.writing.then(async () => {
      const tmp = `${this.file}.tmp`;
      try {
        await fs.promises.writeFile(tmp, body, { mode: 0o600 });
        await fs.promises.rename(tmp, this.file);
      } catch (err) {
        console.warn('[rooms] could not save snapshot:', err);
      }
    });
    return this.writing;
  }
}

/**
 * The server may have been updated in between. A match the running code cannot continue ends
 * here, with everyone in the lobby and their scores kept.
 */
function fitToThisVersion(room: Room): Room {
  if (!Object.hasOwn(GAME_REGISTRY, room.selectedGameId)) {
    room.selectedGameId = 'avalon';
    endMatch(room);
  }
  const def = gameOf(room);
  room.gameOptions = applyOptionPatch(
    GAME_OPTIONS[room.selectedGameId],
    { ...def.defaultOptions },
    room.gameOptions,
  );
  if (room.gameState == null) return room;
  try {
    def.projectPublic(room.gameState);
    for (const seat of room.seats) def.projectPrivate(room.gameState, seat.id);
    shiftGameDeadlines(def, room.gameState, 0);
  } catch (err) {
    console.warn(`[rooms] ${room.roomCode}: cannot continue the saved match:`, err);
    endMatch(room);
  }
  return room;
}

function offline<T extends Room['seats'][number]>(seat: T): T {
  return { ...seat, socketId: null, connected: false };
}

function serialize(rooms: Iterable<Room>, now: number): string {
  const saved: SavedRoom[] = [...rooms].map(({ tvSocketIds: _tv, ...rest }) => rest);
  return JSON.stringify({ version: SNAPSHOT_VERSION, savedAt: now, rooms: saved });
}
