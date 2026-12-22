import { io as connect, type Socket } from 'socket.io-client';
import { createAppServer, type CreatedServer, type ServerOptions } from '../../src/server/index.js';
import type { JoinResult, Reply, RoomSync } from '../../src/shared/protocol.js';

/** A phone or TV talking to a real server over a real socket. */
export class Device {
  latest: RoomSync | null = null;
  evicted: string | null = null;
  readonly syncs: RoomSync[] = [];
  private waiters = new Set<() => void>();

  constructor(
    readonly socket: Socket,
    readonly token: string,
  ) {
    socket.on('room:sync', (s: RoomSync) => {
      this.latest = s;
      this.syncs.push(s);
      this.waiters.forEach((w) => w());
    });
    socket.on('room:evicted', (p: { reason: string }) => {
      this.evicted = p.reason;
    });
  }

  send<T extends object = object>(event: string, payload: unknown = {}): Promise<Reply<T>> {
    return this.socket.timeout(2_000).emitWithAck(event, payload);
  }

  async until(pred: (s: RoomSync) => boolean, what = 'condition'): Promise<RoomSync> {
    if (this.latest && pred(this.latest)) return this.latest;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(check);
        reject(new Error(`timed out waiting for ${what}`));
      }, 2_000);
      const check = () => {
        if (!this.latest || !pred(this.latest)) return;
        clearTimeout(timer);
        this.waiters.delete(check);
        resolve(this.latest);
      };
      this.waiters.add(check);
    });
  }
}

export class Party {
  readonly devices: Device[] = [];
  private constructor(readonly server: CreatedServer) {}

  static async open(options: Partial<ServerOptions> = {}): Promise<Party> {
    return new Party(await createAppServer({ port: 0, disableVite: true, ...options }));
  }

  async device(token: string): Promise<Device> {
    const socket = connect(`http://127.0.0.1:${this.server.port}`, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    const device = new Device(socket, token);
    this.devices.push(device);
    await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
    return device;
  }

  async create(token = 'host-token', role: 'player' | 'tv' = 'player') {
    const device = await this.device(token);
    const res = await device.send<JoinResult>('room:create', { playerToken: token, role, name: token });
    if (!res.ok) throw new Error(res.code);
    return { device, code: res.roomCode, id: res.playerId };
  }

  async join(code: string, token: string, role: 'player' | 'tv' = 'player') {
    const device = await this.device(token);
    const res = await device.send<JoinResult>('room:join', {
      roomCode: code,
      playerToken: token,
      role,
      name: token,
    });
    return { device, res, id: res.ok ? res.playerId : null };
  }

  room(code: string) {
    const room = this.server.roomManager.getRoom(code);
    if (!room) throw new Error(`no room ${code}`);
    return room;
  }

  async close(): Promise<void> {
    for (const d of this.devices) d.socket.disconnect();
    await this.server.close();
  }
}
