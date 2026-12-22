import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import compression from 'compression';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { getLanNetworkInfo } from './network.js';
import { RoomSnapshotStore } from './rooms/persistence.js';
import { RoomManager, type GameServer } from './rooms/roomManager.js';
import { registerApiRoutes, registerStaticClient } from './routes.js';
import { loadLocalEnv } from './services/envLoader.js';
import { imageStore } from './services/imageStore.js';

const DEFAULT_PORT = 3210;
const IMAGE_MAX_AGE_MS = 12 * 3600_000;

export interface CreatedServer {
  httpServer: http.Server;
  io: GameServer;
  roomManager: RoomManager;
  port: number;
  close: () => Promise<void>;
}

export interface ServerOptions {
  /** 0 picks a free port. When omitted, PORT or 3210 is used, moving up if it is taken. */
  port?: number;
  disableVite?: boolean;
  /** Built client to serve. Default: dist/client. */
  clientDir?: string;
  /** Where running matches are saved. Leave out to keep everything in memory. */
  persistDir?: string;
}

async function listen(server: http.Server, port: number, tryNext: boolean): Promise<number> {
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '0.0.0.0', () => {
        server.off('error', reject);
        resolve();
      });
    });
  } catch (err) {
    if (tryNext && (err as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      return listen(server, port + 1, true);
    }
    throw err;
  }
  const addr = server.address();
  return typeof addr === 'object' && addr ? addr.port : port;
}

export async function createAppServer(options: ServerOptions = {}): Promise<CreatedServer> {
  const root = process.cwd();
  const app = express();
  app.disable('x-powered-by');
  app.use(compression());

  const httpServer = http.createServer(app);
  const io: GameServer = new SocketIOServer(httpServer, {
    maxHttpBufferSize: 1_000_000,
    // Notice a locked or vanished phone within about 15 s instead of 45 s.
    pingInterval: 8_000,
    pingTimeout: 7_000,
  });

  let store: RoomSnapshotStore | null = null;
  if (options.persistDir) {
    store = new RoomSnapshotStore(options.persistDir);
    imageStore.persistTo(path.join(options.persistDir, 'drawings'), IMAGE_MAX_AGE_MS);
  }
  const roomManager = new RoomManager(io, store);
  io.on('connection', (socket) => roomManager.registerSocketHandlers(socket));

  let boundPort = options.port ?? Number(process.env.PORT || DEFAULT_PORT);
  registerApiRoutes(app, {
    port: () => boundPort,
    cacheDir: path.join(root, '.cache'),
    roomCount: () => roomManager.roomCount,
  });

  let closeVite = async () => {};
  if (process.env.NODE_ENV !== 'production' && !options.disableVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    closeVite = () => vite.close();
  } else {
    const clientDir = options.clientDir ?? path.join(root, 'dist/client');
    if (!registerStaticClient(app, clientDir) && !options.disableVite) {
      console.warn(`${clientDir} is missing: run \`pnpm build\` first.`);
    }
  }

  boundPort = await listen(httpServer, boundPort, options.port === undefined);
  roomManager.start();

  return {
    httpServer,
    io,
    roomManager,
    port: boundPort,
    close: async () => {
      await roomManager.stop();
      await closeVite();
      // Also closes the HTTP server.
      await io.close();
    },
  };
}

async function main(): Promise<void> {
  loadLocalEnv(process.cwd());
  const server = await createAppServer({ persistDir: path.resolve('.cache/rooms') });
  const { addresses } = getLanNetworkInfo(server.port);
  const lines = [
    '天鹅绒桌游盒 · VELVET TABLETOP',
    '',
    `本机 Local    http://localhost:${server.port}`,
    `大屏 TV       http://localhost:${server.port}/?mode=tv`,
    ...addresses.map((a) => `手机 Phones   ${a.url}   (${a.name})`),
  ];
  console.log(`\n${lines.map((l) => `  ${l}`).join('\n')}\n`);

  let closing = false;
  const shutdown = () => {
    if (closing) process.exit(1);
    closing = true;
    void server.close().then(
      () => process.exit(0),
      () => process.exit(1),
    );
    setTimeout(() => process.exit(1), 5_000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('Failed to start Velvet Tabletop:', err);
    process.exit(1);
  });
}
