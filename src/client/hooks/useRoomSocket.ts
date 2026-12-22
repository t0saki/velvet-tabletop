import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientEvent,
  ClientToServerEvents,
  EvictionReason,
  Failure,
  JoinResult,
  Reply,
  RoomPeek,
  RoomSync,
  ServerToClientEvents,
} from '../../shared/protocol.js';
import type { LocalizedText } from '../../shared/types/common.js';
import type { EmojiReaction, Language } from '../../shared/types.js';
import { soundEngine } from '../audio/soundEngine.js';
import { syncClock } from '../lib/clock.js';
import {
  clearSession,
  invitedRoom,
  openedAsTv,
  loadProfile,
  loadSession,
  playerToken,
  saveSession,
  type Profile,
  type SavedSession,
} from '../lib/session.js';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export type Problem =
  | { kind: 'failure'; failure: Failure }
  | { kind: 'evicted'; reason: EvictionReason }
  | { kind: 'notice'; message: LocalizedText };

const REPLY_TIMEOUT_MS = 6_000;
const REACTION_LIFE_MS = 4_000;

export function useRoomSocket() {
  const socketRef = useRef<ClientSocket | null>(null);
  const sessionRef = useRef<SavedSession | null>(loadSession());
  /** The room in the link this page was opened with. Good for one entry, not for every reconnect. */
  const inviteRef = useRef(invitedRoom || null);

  const [connected, setConnected] = useState(false);
  /** True until we know whether this tab returns to a room or starts at the home screen. */
  const [restoring, setRestoring] = useState(Boolean(sessionRef.current || invitedRoom));
  const [sync, setSync] = useState<RoomSync | null>(null);
  const [invite, setInvite] = useState<RoomPeek | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [reactions, setReactions] = useState<EmojiReaction[]>([]);
  const [soundOverride, setSoundOverride] = useState<boolean | null>(null);

  const request = useCallback(
    <T extends object = object>(
      event: ClientEvent,
      payload: object = {},
      onReply?: (res: Reply<T>) => void,
    ): Promise<Reply<T>> =>
      new Promise((resolve) => {
        const socket = socketRef.current;
        // Never queue while offline: a vote sent a minute late is worse than one not sent.
        if (!socket?.connected) {
          resolve({ ok: false, code: 'TIMEOUT' });
          return;
        }
        (socket as Socket)
          .timeout(REPLY_TIMEOUT_MS)
          .emit(event, payload, (err: Error | null, res: Reply<T>) => {
            const reply: Reply<T> = err ? { ok: false, code: 'TIMEOUT' } : res;
            onReply?.(reply);
            resolve(reply);
          });
      }),
    [],
  );

  /** Runs before the promise settles: the first snapshot may arrive in the same packet. */
  const remember = useCallback((res: Reply<JoinResult>, role: SavedSession['role']) => {
    if (!res.ok) return;
    sessionRef.current = { roomCode: res.roomCode, role };
    inviteRef.current = null;
    saveSession(sessionRef.current);
    setInvite(null);
  }, []);

  const enter = useCallback(
    (session: SavedSession, profile?: Partial<Profile>): Promise<Reply<JoinResult>> =>
      request<JoinResult>(
        'room:join',
        {
          ...session,
          playerToken,
          name: profile?.name || undefined,
          avatarId: profile?.avatarId ?? undefined,
        },
        (res) => remember(res, session.role),
      ),
    [remember, request],
  );

  const forget = useCallback(() => {
    clearSession(sessionRef.current?.role);
    sessionRef.current = null;
    inviteRef.current = null;
    soundEngine.leaveRoom();
    setSync(null);
    setInvite(null);
    setReactions([]);
  }, []);

  useEffect(() => {
    const socket: ClientSocket = io({
      transports: ['websocket', 'polling'],
      reconnectionDelay: 400,
      reconnectionDelayMax: 2_500,
    });
    socketRef.current = socket;

    const resume = async () => {
      const session = sessionRef.current;
      const invitedTo = inviteRef.current;
      if (session) {
        // The name only matters if the seat is gone in the meantime and a new one is made.
        const res = await enter(session, loadProfile());
        if (!res.ok && res.code !== 'TIMEOUT') {
          forget();
          if (res.code !== 'ROOM_NOT_FOUND') setProblem({ kind: 'failure', failure: res });
        }
      } else if (invitedTo && openedAsTv) {
        const res = await enter({ roomCode: invitedTo, role: 'tv' });
        if (!res.ok && res.code !== 'TIMEOUT') {
          inviteRef.current = null;
          setProblem({ kind: 'failure', failure: res });
        }
      } else if (invitedTo) {
        const peek = await request<RoomPeek>('room:peek', { roomCode: invitedTo, playerToken });
        if (!peek.ok) {
          if (peek.code !== 'TIMEOUT') {
            inviteRef.current = null;
            setProblem({ kind: 'failure', failure: peek });
          }
        } else if (peek.hasSeat) {
          await enter({ roomCode: peek.roomCode, role: 'player' });
        } else {
          setInvite(peek);
        }
      }
      setRestoring(false);
    };

    socket.on('connect', () => {
      setConnected(true);
      void resume();
    });
    socket.on('disconnect', () => setConnected(false));

    socket.on('room:sync', (next) => {
      // A snapshot already in flight when we left must not pull us back in.
      if (sessionRef.current?.roomCode !== next.room.roomCode) return;
      syncClock(next.room.serverTime, next.room.pausedAt);
      soundEngine.enterRoom(next.room);
      setSync(next);
    });
    socket.on('room:reaction', (reaction) => {
      setReactions((list) => [...list.slice(-7), reaction]);
      setTimeout(
        () => setReactions((list) => list.filter((r) => r.id !== reaction.id)),
        REACTION_LIFE_MS,
      );
    });
    socket.on('room:notice', ({ message }) => setProblem({ kind: 'notice', message }));
    socket.on('room:evicted', ({ reason }) => {
      forget();
      setProblem({ kind: 'evicted', reason });
    });

    // A phone that slept often holds a dead socket for a while. Check as soon as it wakes.
    const onWake = async () => {
      if (document.visibilityState !== 'visible') return;
      if (!socket.connected) {
        socket.connect();
        return;
      }
      if (!sessionRef.current) return;
      const alive = await new Promise<boolean>((resolve) => {
        (socket as Socket)
          .timeout(2_000)
          .emit('room:resync', {}, (err: Error | null) => resolve(!err));
      });
      if (!alive) socket.disconnect().connect();
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('online', onWake);
    window.addEventListener('pageshow', onWake);

    return () => {
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('online', onWake);
      window.removeEventListener('pageshow', onWake);
      socket.disconnect();
    };
  }, [enter, forget, request]);

  /** Fire an event and surface a refusal to the user. */
  const send = useCallback(
    async (event: ClientEvent, payload?: object): Promise<Reply<object>> => {
      const res = await request(event, payload);
      if (!res.ok && event !== 'room:reaction') setProblem({ kind: 'failure', failure: res });
      return res;
    },
    [request],
  );

  const createRoom = useCallback(
    async (role: 'player' | 'tv', language: Language, profile?: Profile) => {
      const res = await request<JoinResult>(
        'room:create',
        {
          playerToken,
          role,
          language,
          name: profile?.name || undefined,
          avatarId: profile?.avatarId ?? undefined,
        },
        (reply) => remember(reply, role),
      );
      if (!res.ok) setProblem({ kind: 'failure', failure: res });
      return res;
    },
    [remember, request],
  );

  const joinRoom = useCallback(
    async (roomCode: string, role: 'player' | 'tv', profile?: Profile) => {
      const res = await enter({ roomCode: roomCode.trim().toUpperCase(), role }, profile);
      if (!res.ok) setProblem({ kind: 'failure', failure: res });
      return res;
    },
    [enter],
  );

  const leaveRoom = useCallback(() => {
    void request('room:leave');
    forget();
  }, [forget, request]);

  const room = sync?.room ?? null;
  const you = sync?.you ?? null;
  const mySeat = useMemo(
    () => room?.seats.find((s) => s.id === you?.playerId) ?? null,
    [room, you?.playerId],
  );
  const isTv = you?.role === 'tv';

  // One device speaks for the table: the TV, or the host's phone when there is none.
  const speaks = soundOverride ?? (isTv || (!room?.hasTvConnected && Boolean(mySeat?.isHost)));

  useEffect(() => {
    if (room) soundEngine.followRoom(room, speaks);
  }, [room, speaks]);

  return {
    connected,
    restoring,
    room,
    priv: sync?.priv ?? null,
    you,
    mySeat,
    isTv,
    invite,
    dismissInvite: () => {
      inviteRef.current = null;
      clearSession();
      setInvite(null);
    },
    problem,
    clearProblem: () => setProblem(null),
    reactions,
    speaks,
    setSpeaks: setSoundOverride,
    createRoom,
    joinRoom,
    leaveRoom,
    send,
  };
}

export type RoomConnection = ReturnType<typeof useRoomSocket>;
