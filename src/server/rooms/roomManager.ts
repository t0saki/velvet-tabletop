import crypto from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { AVATARS, BOT_NAMES } from '../../shared/catalog.js';
import { GAME_OPTIONS, applyOptionPatch } from '../../shared/options/index.js';
import type {
  AckFn,
  ClientEvent,
  ClientToServerEvents,
  ErrorCode,
  EvictionReason,
  Failure,
  JoinResult,
  Reply,
  RoomPeek,
  RoomSync,
  ServerToClientEvents,
  Viewer,
} from '../../shared/protocol.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { BOT_PACE_MS, type GameStep } from '../games/engine.js';
import { randomInt } from '../lib/random.js';
import { PARSERS, RateLimiter, isRecord } from './payload.js';
import type { RoomSnapshotStore } from './persistence.js';
import {
  MAX_SEATS,
  anyoneConnected,
  applyEffects,
  commitRoster,
  connectedHost,
  endMatch,
  ensureHost,
  everyoneAway,
  gameOf,
  handOverToGuests,
  matchCapacity,
  migrateHostIfGone,
  phaseOf,
  planRoster,
  reindex,
  restoreDisplacedHost,
  setHost,
  shiftClock,
  thaw,
  toPublicSeat,
  toPublicState,
  uniqueName,
  type Room,
  type Seat,
} from './room.js';

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TICK_MS = 250;
/** A gap this long between two ticks means the computer was asleep. */
const SLEPT_MS = 5_000;
const RESTART_GUARD_MS = 1_500;
const SAVE_EVERY_MS = 5_000;
const EMPTY_ROOM_TTL_MS = 6 * 3600_000;
const HOST_GRACE_MS = 45_000;
/** With a TV still on, phones that all sleep for a moment do not stop the match. */
const AWAY_GRACE_MS = 20_000;
/** About five seconds of a broken engine before the room is rescued back to the lobby. */
const MAX_FAULTS = 20;

interface Membership {
  roomCode: string;
  isTv: boolean;
  /** Seat or waiting-list id; null for TVs. */
  playerId: string | null;
}

interface Context {
  room: Room;
  member: Membership;
  seat: Seat | null;
}

type PayloadOf<E extends ClientEvent> = NonNullable<Parameters<ClientToServerEvents[E]>[0]>;

const OK = { ok: true } as const;
const fail = (code: ErrorCode, message?: LocalizedText): Failure => ({ ok: false, code, message });

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly members = new Map<string, Membership>();
  private readonly dirty = new Set<Room>();
  private flushScheduled = false;
  private unsaved = false;
  private lastBeatAt: number | null = null;
  private tickTimer: NodeJS.Timeout | null = null;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly io: GameServer,
    private readonly store: RoomSnapshotStore | null = null,
  ) {}

  start(): void {
    if (this.tickTimer) return;
    for (const room of this.store?.load(Date.now(), EMPTY_ROOM_TTL_MS) ?? []) {
      this.rooms.set(room.roomCode, room);
    }
    this.tickTimer = setInterval(() => this.beat(Date.now()), TICK_MS);
    if (this.store) this.saveTimer = setInterval(() => void this.save(), SAVE_EVERY_MS);
  }

  async stop(): Promise<void> {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.saveTimer) clearInterval(this.saveTimer);
    this.tickTimer = null;
    this.saveTimer = null;
    this.unsaved = true;
    await this.save();
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  private async save(): Promise<void> {
    if (!this.store || !this.unsaved) return;
    this.unsaved = false;
    await this.store.save(this.rooms.values(), Date.now());
  }

  // -------------------------------------------------------------- outgoing

  /** Several changes in one turn of the event loop reach phones as a single snapshot. */
  private touch(room: Room): void {
    room.lastActivityAt = Date.now();
    this.unsaved = true;
    this.dirty.add(room);
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    setImmediate(() => {
      this.flushScheduled = false;
      const rooms = [...this.dirty];
      this.dirty.clear();
      for (const r of rooms) if (this.rooms.has(r.roomCode)) this.sync(r);
    });
  }

  private sync(room: Room): void {
    let snapshot: RoomSync['room'];
    try {
      snapshot = toPublicState(room, Date.now());
    } catch (err) {
      console.error(`[room ${room.roomCode}] projectPublic failed:`, err);
      // Nobody can see this match any more, and trying again gives the same result.
      if (room.gameState != null) this.rescue(room);
      return;
    }
    const send = (socketId: string, you: Viewer, priv: unknown) =>
      this.io.to(socketId).emit('room:sync', { room: snapshot, priv, you });

    const tvControls = !connectedHost(room);
    for (const id of room.tvSocketIds) {
      send(id, { role: 'tv', playerId: null, canControl: tvControls }, null);
    }
    for (const seat of room.seats) {
      if (!seat.socketId) continue;
      send(
        seat.socketId,
        { role: 'player', playerId: seat.id, canControl: seat.isHost },
        this.privateStateOf(room, seat),
      );
    }
    if (room.waiting.length === 0) return;
    const next = planRoster(room, matchCapacity(room));
    for (const guest of room.waiting) {
      if (!guest.socketId) continue;
      const noSeatNext = next.waiting.includes(guest);
      send(guest.socketId, { role: 'spectator', playerId: guest.id, canControl: false, noSeatNext }, null);
    }
  }

  private privateStateOf(room: Room, seat: Seat): unknown {
    if (room.gameState == null) return null;
    try {
      return gameOf(room).projectPrivate(room.gameState, seat.id) ?? null;
    } catch (err) {
      console.error(`[room ${room.roomCode}] projectPrivate failed:`, err);
      return null;
    }
  }

  private evict(socketId: string | null, room: Room, reason: EvictionReason): void {
    if (!socketId) return;
    this.members.delete(socketId);
    this.io.to(socketId).emit('room:evicted', { reason });
    this.io.sockets.sockets.get(socketId)?.leave(room.roomCode);
  }

  // -------------------------------------------------------------- membership

  private contextOf(socketId: string): Context | null {
    const member = this.members.get(socketId);
    const room = member && this.rooms.get(member.roomCode);
    if (!member || !room) return null;
    return { room, member, seat: room.seats.find((s) => s.id === member.playerId) ?? null };
  }

  private controls({ room, member, seat }: Context): boolean {
    return member.isTv ? !connectedHost(room) : Boolean(seat?.isHost);
  }

  private newRoomCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < 4; i++) code += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  private newSeat(
    room: Room,
    p: { playerToken: string; name?: string; avatarId?: string },
    socketId: string,
  ): Seat {
    const everyone = [...room.seats, ...room.waiting];
    const n = everyone.length + 1;
    const used = new Set(everyone.map((s) => s.avatarId));
    const free = AVATARS.find((a) => !used.has(a.id))?.id ?? AVATARS[n % AVATARS.length].id;
    return {
      id: `p_${crypto.randomBytes(6).toString('hex')}`,
      playerToken: p.playerToken,
      socketId,
      seatIndex: room.seats.length,
      name: uniqueName(room, p.name ?? (room.language === 'en' ? `Player ${n}` : `玩家 ${n}`)),
      // Two people with the same face confuse the whole table.
      avatarId: p.avatarId && !used.has(p.avatarId) ? p.avatarId : free,
      connected: true,
      isHost: false,
      isBot: false,
      ready: true,
      score: 0,
    };
  }

  private attach(socket: GameSocket, room: Room, playerId: string | null): void {
    this.members.set(socket.id, { roomCode: room.roomCode, isTv: playerId === null, playerId });
    if (playerId !== null) thaw(room, Date.now());
    void socket.join(room.roomCode);
  }

  /** The connection is gone (or moved to another room), but the person may come back. */
  private detach(socket: GameSocket): void {
    const ctx = this.contextOf(socket.id);
    this.members.delete(socket.id);
    if (!ctx) return;
    const { room, member } = ctx;
    void socket.leave(room.roomCode);
    if (member.isTv) room.tvSocketIds.delete(socket.id);
    for (const s of [...room.seats, ...room.waiting]) {
      if (s.socketId !== socket.id) continue;
      s.socketId = null;
      s.connected = false;
    }
    this.touch(room);
  }

  /** The person chose to leave. */
  private leave(socket: GameSocket): Reply {
    const ctx = this.contextOf(socket.id);
    this.detach(socket);
    if (!ctx) return OK;
    const { room, member, seat } = ctx;
    room.waiting = room.waiting.filter((s) => s.id !== member.playerId);
    if (seat) {
      if (room.displacedHostId === seat.id) room.displacedHostId = undefined;
      if (room.status === 'lobby') {
        this.freeSeat(room, seat);
      } else {
        seat.left = true;
        seat.botTakeover = true;
      }
      const wasHost = seat.isHost;
      seat.isHost = false;
      if (wasHost) ensureHost(room);
    }
    const abandoned =
      room.tvSocketIds.size === 0 &&
      room.waiting.length === 0 &&
      !room.seats.some((s) => !s.isBot && !s.left);
    if (abandoned) {
      this.rooms.delete(room.roomCode);
      this.unsaved = true;
    }
    return OK;
  }

  /** In the lobby. Guests who were waiting move up before anyone new can take the seat. */
  private freeSeat(room: Room, seat: Seat): void {
    room.seats = room.seats.filter((s) => s !== seat);
    commitRoster(room, planRoster(room));
  }

  // -------------------------------------------------------------- game steps

  private applyStep(room: Room, step: GameStep<unknown>, now = Date.now()): void {
    const newPhase = phaseOf(step.state) !== phaseOf(room.gameState);
    room.gameState = step.state;
    applyEffects(room, step, now);
    if (!newPhase) return;
    // Every seat thinks from the start of a phase, or it would be over before anyone saw it.
    for (const seat of room.seats) room.botReadyAt[seat.id] = now + this.botThinkMs(room);
  }

  private botThinkMs(room: Room): number {
    const [min, max] = gameOf(room).botPaceMs?.(room.gameState) ?? BOT_PACE_MS;
    return min + randomInt(max - min + 1);
  }

  private startMatch(room: Room): Reply {
    // A double tap on "Start" or "Play again" must not throw the new match away.
    const now = Date.now();
    if (room.status === 'playing' && now - (room.matchStartedAt ?? 0) < RESTART_GUARD_MS) return OK;
    const def = gameOf(room);
    const roster = planRoster(room, matchCapacity(room));
    const count = roster.seats.length;
    if (count < def.minPlayers) return fail('TOO_FEW_PLAYERS');
    if (count > def.maxPlayers) return fail('TOO_MANY_PLAYERS');
    reindex(roster.seats);
    const init = def.createInitialState(roster.seats.map(toPublicSeat), room.gameOptions, {
      language: room.language,
      usedContent: room.usedContent[room.selectedGameId] ?? [],
    });
    commitRoster(room, roster);
    for (const s of room.seats) s.botTakeover = false;
    room.status = 'playing';
    room.matchId += 1;
    room.matchStartedAt = now;
    room.played = { ...room.played, [room.selectedGameId]: (room.played[room.selectedGameId] ?? 0) + 1 };
    room.pausedAt = undefined;
    room.frozenAt = undefined;
    room.botReadyAt = {};
    room.faults = 0;
    this.applyStep(room, {
      ...init,
      voiceClip: init.voiceClip ?? 'game_starting',
      sfx: init.sfx ?? 'cardSlide',
    });
    return OK;
  }

  /**
   * One beat of the timer. After the computer slept, the wall clock has jumped while everybody
   * still counts as connected: move the deadlines along instead of timing everyone out.
   * Public so tests can drive the clock.
   */
  beat(now: number): void {
    const gap = now - (this.lastBeatAt ?? now);
    this.lastBeatAt = now;
    if (gap > SLEPT_MS) {
      for (const room of this.rooms.values()) {
        if (room.status !== 'playing' || room.frozenAt !== undefined) continue;
        this.guarded(room, () => shiftClock(room, gap));
        this.touch(room);
      }
    }
    this.tick(now);
  }

  /** Advance every room. Public so tests can drive the clock. */
  tick(now: number): void {
    for (const room of this.rooms.values()) {
      const online = anyoneConnected(room);
      if (!online && now - room.lastActivityAt > EMPTY_ROOM_TTL_MS) {
        this.rooms.delete(room.roomCode);
        this.unsaved = true;
        continue;
      }
      if (online) {
        const newHost = migrateHostIfGone(room, now, HOST_GRACE_MS);
        if (handOverToGuests(room, now, HOST_GRACE_MS) || newHost) this.touch(room);
      }
      if (room.status !== 'playing' || room.gameState == null) continue;

      room.awaySince = everyoneAway(room) ? (room.awaySince ?? now) : undefined;
      if (!online || now - (room.awaySince ?? now) >= AWAY_GRACE_MS) {
        if (room.frozenAt === undefined) {
          room.frozenAt = now;
          this.touch(room);
        }
        continue;
      }
      this.guarded(room, () => {
        if (room.frozenAt !== undefined) {
          thaw(room, now);
          this.touch(room);
        }
        if (this.stepClock(room, now) || this.stepBots(room, now)) this.touch(room);
        room.faults = 0;
      });
    }
  }

  /** A broken engine must not take the other rooms down, nor hold its own room for ever. */
  private guarded(room: Room, run: () => void): void {
    try {
      run();
    } catch (err) {
      room.faults += 1;
      console.error(`[room ${room.roomCode}] ${room.selectedGameId} failed:`, err);
      if (room.faults >= MAX_FAULTS) this.rescue(room);
    }
  }

  private rescue(room: Room): void {
    endMatch(room);
    this.io.to(room.roomCode).emit('room:notice', {
      message: {
        zh: '本局遇到内部错误，已返回大厅，积分保留。',
        en: 'This match hit an internal error. Back to the lobby; scores are kept.',
      },
    });
    this.touch(room);
  }

  private stepClock(room: Room, now: number): boolean {
    const step = gameOf(room).onTick?.(room.gameState, now, room.seats.map(toPublicSeat));
    if (step) this.applyStep(room, step, now);
    return Boolean(step);
  }

  /** At most one AI acts per tick, so their moves can be followed on screen. */
  private stepBots(room: Room, now: number): boolean {
    const def = gameOf(room);
    const seats = room.seats.map(toPublicSeat);
    for (const seat of room.seats) {
      if (!seat.isBot && !seat.botTakeover) continue;
      if (now < (room.botReadyAt[seat.id] ?? 0)) continue;
      const action = def.computeBotAction(room.gameState, seat.id, seats);
      if (!action) continue;
      const step = def.applyAction(room.gameState, seat.id, action, seats);
      room.botReadyAt[seat.id] = now + this.botThinkMs(room);
      if (step.error) continue;
      this.applyStep(room, step, now);
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------- incoming

  registerSocketHandlers(socket: GameSocket): void {
    const limiter = new RateLimiter(40, 15);
    const reactions = new RateLimiter(6, 2);

    /** Every event goes through here: rate limit, parse, run, answer. Nothing may throw out. */
    const on = <E extends ClientEvent>(
      event: E,
      handler: (payload: PayloadOf<E>) => Reply<object>,
    ) => {
      const listener = (...args: unknown[]) => {
        const last = args.at(-1);
        const ack: AckFn = typeof last === 'function' ? (last as AckFn) : () => {};
        if (!limiter.take()) return ack(fail('RATE_LIMITED'));
        const raw = isRecord(args[0]) ? args[0] : {};
        try {
          const payload = PARSERS[event](raw);
          ack(payload ? handler(payload as PayloadOf<E>) : fail('BAD_REQUEST'));
        } catch (err) {
          console.error(`[socket] ${event} failed:`, err);
          ack(fail('SERVER_ERROR'));
        }
      };
      (socket as unknown as { on(event: string, fn: typeof listener): void }).on(event, listener);
    };

    const inRoom = <E extends ClientEvent>(
      event: E,
      handler: (ctx: Context, payload: PayloadOf<E>) => Reply<object>,
    ) =>
      on(event, (payload) => {
        const ctx = this.contextOf(socket.id);
        if (!ctx) return fail('NOT_IN_ROOM');
        const reply = handler(ctx, payload);
        if (reply.ok) this.touch(ctx.room);
        return reply;
      });

    const asHost = <E extends ClientEvent>(
      event: E,
      handler: (room: Room, payload: PayloadOf<E>) => Reply<object>,
    ) =>
      inRoom(event, (ctx, payload) =>
        this.controls(ctx) ? handler(ctx.room, payload) : fail('NOT_ALLOWED'),
      );

    const inLobby = <E extends ClientEvent>(
      event: E,
      handler: (room: Room, payload: PayloadOf<E>) => Reply<object>,
    ) =>
      asHost(event, (room, payload) =>
        room.status === 'lobby' ? handler(room, payload) : fail('WRONG_STATUS'),
      );

    // ---- joining and leaving

    on('room:create', (p): Reply<JoinResult> => {
      this.leave(socket);
      const isTv = p.role === 'tv';
      const room: Room = {
        roomCode: this.newRoomCode(),
        hostMode: isTv ? 'tv_only' : 'play',
        selectedGameId: 'avalon',
        gameOptions: {},
        status: 'lobby',
        matchId: 0,
        language: p.language ?? 'zh',
        seats: [],
        waiting: [],
        tvSocketIds: new Set(),
        gameState: null,
        voiceSeq: 0,
        sfxSeq: 0,
        botReadyAt: {},
        played: {},
        usedContent: {},
        faults: 0,
        lastActivityAt: Date.now(),
      };
      room.gameOptions = { ...gameOf(room).defaultOptions };
      let playerId: string | null = null;
      if (isTv) {
        room.tvSocketIds.add(socket.id);
        applyEffects(room, { voiceClip: 'welcome_stage' }, Date.now());
      } else {
        const seat = this.newSeat(room, p, socket.id);
        seat.isHost = true;
        room.seats.push(seat);
        playerId = seat.id;
      }
      this.rooms.set(room.roomCode, room);
      this.attach(socket, room, playerId);
      this.touch(room);
      return { ok: true, roomCode: room.roomCode, playerId, role: isTv ? 'tv' : 'player' };
    });

    on('room:peek', (p): Reply<RoomPeek> => {
      const room = this.rooms.get(p.roomCode);
      if (!room) return fail('ROOM_NOT_FOUND');
      return {
        ok: true,
        roomCode: room.roomCode,
        gameId: room.selectedGameId,
        status: room.status,
        seatCount: room.seats.length,
        hostName: room.seats.find((s) => s.isHost)?.name ?? null,
        language: room.language,
        hasSeat: [...room.seats, ...room.waiting].some(
          (s) => s.playerToken === p.playerToken && !s.left,
        ),
      };
    });

    on('room:join', (p): Reply<JoinResult> => {
      const room = this.rooms.get(p.roomCode);
      if (!room) return fail('ROOM_NOT_FOUND');
      const { roomCode } = room;

      if (p.role === 'tv') {
        this.detach(socket);
        room.tvSocketIds.add(socket.id);
        this.attach(socket, room, null);
        this.touch(room);
        return { ok: true, roomCode, playerId: null, role: 'tv' };
      }

      const mine = [...room.seats, ...room.waiting].find((s) => s.playerToken === p.playerToken);
      if (mine) {
        if (mine.socketId !== socket.id) {
          this.detach(socket);
          this.evict(mine.socketId, room, 'replaced');
        }
        // A reconnecting phone also sends its saved name. Only someone who had left picks anew.
        if (mine.left && p.name) mine.name = uniqueName(room, p.name, mine.id);
        if (mine.left && p.avatarId) mine.avatarId = p.avatarId;
        mine.socketId = socket.id;
        mine.connected = true;
        mine.left = false;
        // Back from a locked phone to find the match over: sit down like everyone else.
        if (room.status === 'lobby') commitRoster(room, planRoster(room));
        mine.botTakeover = false;
        this.attach(socket, room, mine.id);
        restoreDisplacedHost(room, mine);
        ensureHost(room);
        this.touch(room);
        const role = room.seats.includes(mine) ? 'player' : 'spectator';
        return { ok: true, roomCode, playerId: mine.id, role };
      }

      const lobby = room.status === 'lobby';
      const replaceable = room.seats.findLastIndex((s) => s.isBot);
      if (lobby && room.seats.length >= MAX_SEATS && replaceable < 0) return fail('ROOM_FULL');
      if (!lobby && room.waiting.length >= MAX_SEATS) {
        // Somebody who is here comes before somebody whose phone has been gone.
        const gone = room.waiting.findIndex((s) => !s.connected);
        if (gone < 0) return fail('ROOM_FULL');
        room.waiting.splice(gone, 1);
      }

      this.detach(socket);
      const seat = this.newSeat(room, p, socket.id);
      if (!lobby) room.waiting.push(seat);
      else if (room.seats.length < MAX_SEATS) room.seats.push(seat);
      else room.seats[replaceable] = seat;
      reindex(room.seats);
      ensureHost(room);
      this.attach(socket, room, seat.id);
      this.touch(room);
      return { ok: true, roomCode, playerId: seat.id, role: lobby ? 'player' : 'spectator' };
    });

    on('room:leave', () => this.leave(socket));
    inRoom('room:resync', () => OK);
    socket.on('disconnect', () => this.detach(socket));

    // ---- everyone

    inRoom('room:updateProfile', ({ room, member }, p) => {
      const me = [...room.seats, ...room.waiting].find((s) => s.id === member.playerId);
      if (!me) return fail('NOT_ALLOWED');
      if (p.name) me.name = uniqueName(room, p.name, me.id);
      if (p.avatarId) me.avatarId = p.avatarId;
      return OK;
    });

    on('room:reaction', ({ emoji }) => {
      const ctx = this.contextOf(socket.id);
      if (!ctx) return fail('NOT_IN_ROOM');
      if (!reactions.take()) return fail('RATE_LIMITED');
      const { room, member, seat } = ctx;
      const guest = seat ?? room.waiting.find((s) => s.id === member.playerId);
      this.io.to(room.roomCode).emit('room:reaction', {
        id: crypto.randomBytes(4).toString('hex'),
        seatIndex: seat?.seatIndex ?? -1,
        playerName: guest?.name ?? 'TV',
        emoji,
        ts: Date.now(),
      });
      return OK;
    });

    inRoom('game:action', ({ room, seat }, action) => {
      if (!seat) return fail('NOT_ALLOWED');
      if (room.status !== 'playing' || room.gameState == null) return fail('WRONG_STATUS');
      const step = gameOf(room).applyAction(
        room.gameState,
        seat.id,
        action,
        room.seats.map(toPublicSeat),
      );
      if (step.error) return fail('ACTION_REJECTED', step.error);
      // Touching the game yourself takes it back from the AI.
      seat.botTakeover = false;
      this.applyStep(room, step);
      return OK;
    });

    inRoom('room:toggleBotTakeover', (ctx, { playerId }) => {
      const target = ctx.room.seats.find((s) => s.id === playerId && !s.isBot && !s.left);
      if (!target) return fail('BAD_REQUEST');
      const takingBackOwnSeat = target === ctx.seat;
      if (!takingBackOwnSeat && !this.controls(ctx)) return fail('NOT_ALLOWED');
      target.botTakeover = !target.botTakeover;
      return OK;
    });

    // ---- lobby

    asHost('room:setLanguage', (room, { language }) => {
      room.language = language;
      return OK;
    });

    inLobby('room:selectGame', (room, { gameId }) => {
      if (room.selectedGameId === gameId) return OK;
      room.selectedGameId = gameId;
      room.gameOptions = { ...gameOf(room).defaultOptions };
      return OK;
    });

    inLobby('room:updateOptions', (room, patch) => {
      room.gameOptions = applyOptionPatch(
        GAME_OPTIONS[room.selectedGameId],
        room.gameOptions,
        patch,
      );
      return OK;
    });

    inLobby('room:addBot', (room) => {
      if (room.seats.length >= MAX_SEATS) return fail('ROOM_FULL');
      const names = new Set(room.seats.map((s) => s.name));
      const pick = (b: LocalizedText) => (room.language === 'en' ? b.en : b.zh);
      const name = BOT_NAMES.map(pick).find((n) => !names.has(n)) ?? pick(BOT_NAMES[0]);
      room.seats.push({
        ...this.newSeat(room, { playerToken: `bot_${crypto.randomUUID()}`, name }, ''),
        id: `bot_${crypto.randomBytes(6).toString('hex')}`,
        socketId: null,
        connected: false,
        isBot: true,
      });
      return OK;
    });

    inLobby('room:removeBot', (room, { playerId }) => {
      const bot = room.seats.findLast((s) => s.isBot && (!playerId || s.id === playerId));
      if (bot) this.freeSeat(room, bot);
      return OK;
    });

    inLobby('room:moveSeat', (room, { playerId, direction }) => {
      const from = room.seats.findIndex((s) => s.id === playerId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= room.seats.length) return fail('BAD_REQUEST');
      [room.seats[from], room.seats[to]] = [room.seats[to], room.seats[from]];
      reindex(room.seats);
      return OK;
    });

    // ---- host controls

    asHost('room:kickPlayer', (room, { playerId }) => {
      const guest = room.waiting.find((s) => s.id === playerId);
      const target = guest ?? room.seats.find((s) => s.id === playerId);
      if (!target || target.isHost) return fail('BAD_REQUEST');
      this.evict(target.socketId, room, 'kicked');
      if (room.displacedHostId === playerId) room.displacedHostId = undefined;
      if (guest) {
        room.waiting = room.waiting.filter((s) => s !== guest);
      } else if (room.status === 'lobby') {
        this.freeSeat(room, target);
      } else {
        // The match needs the seat: an AI keeps it until the end. A fresh token means the
        // kicked phone no longer owns it.
        target.playerToken = `kicked_${crypto.randomUUID()}`;
        target.socketId = null;
        target.connected = false;
        target.left = true;
        target.botTakeover = true;
      }
      return OK;
    });

    asHost('room:transferHost', (room, { playerId }) => {
      const target = room.seats.find((s) => s.id === playerId && !s.isBot && !s.left);
      if (!target) return fail('BAD_REQUEST');
      room.displacedHostId = undefined;
      setHost(room, target.id);
      return OK;
    });

    asHost('room:startGame', (room) => this.startMatch(room));

    asHost('room:pause', (room) => {
      if (room.status !== 'playing') return fail('WRONG_STATUS');
      thaw(room, Date.now());
      room.status = 'paused';
      room.pausedAt = Date.now();
      return OK;
    });

    asHost('room:resume', (room) => {
      if (room.status !== 'paused') return fail('WRONG_STATUS');
      shiftClock(room, Date.now() - (room.pausedAt ?? Date.now()));
      room.status = 'playing';
      room.pausedAt = undefined;
      return OK;
    });

    asHost('room:forceSkip', (room) => {
      if (room.gameState == null || phaseOf(room.gameState) === 'game_over') {
        return fail('WRONG_STATUS');
      }
      this.applyStep(
        room,
        gameOf(room).forceSkipCurrent(room.gameState, room.seats.map(toPublicSeat)),
      );
      // Deadlines were just set from the real clock, so the pause starts over from here.
      if (room.status === 'paused') room.pausedAt = Date.now();
      if (room.frozenAt !== undefined) room.frozenAt = Date.now();
      return OK;
    });

    asHost('room:returnToLobby', (room) => {
      endMatch(room);
      return OK;
    });

    asHost('room:resetScores', (room) => {
      for (const s of room.seats) s.score = 0;
      room.played = {};
      return OK;
    });
  }
}
