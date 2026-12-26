import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_CATALOG } from '../src/shared/catalog.js';
import { GAME_OPTIONS } from '../src/shared/options/index.js';
import type { AvalonPrivateState } from '../src/shared/gameTypes.js';
import { GAME_REGISTRY } from '../src/server/games/registry.js';
import { Party } from './helpers/room.js';

let party: Party;
beforeEach(async () => {
  party = await Party.open();
});
afterEach(() => party.close());

/** A host and two guests, filled up with AI to `size` seats. */
async function table(size = 6) {
  const host = await party.create('host-token');
  const bob = await party.join(host.code, 'bob-token');
  const cat = await party.join(host.code, 'cat-token');
  for (let i = 3; i < size; i++) await host.device.send('room:addBot');
  await host.device.until((s) => s.room.seats.length === size);
  return { code: host.code, host, bob, cat };
}

describe('joining', () => {
  it('seats a TV and players, and makes the first player the host', async () => {
    const tv = await party.create('tv-token', 'tv');
    expect(tv.id).toBeNull();
    const first = await party.join(tv.code, 'first-token');
    const sync = await first.device.until((s) => s.room.seats.length === 1);
    expect(sync.room.hasTvConnected).toBe(true);
    expect(sync.you).toEqual({ role: 'player', playerId: first.id, canControl: true });
    expect((await tv.device.until((s) => s.room.seats.length === 1)).you.canControl).toBe(false);
  });

  it('keeps names apart', async () => {
    const { device, code } = await party.create('same');
    for (const t of ['g1-token', 'g2-token']) {
      const d = await party.device(t);
      await d.send('room:join', { roomCode: code, playerToken: t, role: 'player', name: 'same' });
    }
    const sync = await device.until((s) => s.room.seats.length === 3);
    expect(sync.room.seats.map((s) => s.name)).toEqual(['same', 'same 2', 'same 3']);
  });

  it('gives a full table’s AI seat to a person', async () => {
    const { host, code } = await table(10);
    const late = await party.join(code, 'late-token');
    expect(late.res.ok).toBe(true);
    const sync = await host.device.until((s) => s.room.seats.some((p) => p.id === late.id));
    expect(sync.room.seats).toHaveLength(10);
  });

  it('peeks at a room without joining it', async () => {
    const { code } = await party.create('host-token');
    const guest = await party.device('guest-token');
    const peek = await guest.send('room:peek', { roomCode: code, playerToken: 'guest-token' });
    expect(peek).toMatchObject({ ok: true, seatCount: 1, hostName: 'host-token', hasSeat: false });
    const own = await guest.send('room:peek', { roomCode: code, playerToken: 'host-token' });
    expect(own).toMatchObject({ hasSeat: true });
    expect(await guest.send('room:peek', { roomCode: 'ZZZZ', playerToken: 'guest-token' })).toEqual(
      expect.objectContaining({ ok: false, code: 'ROOM_NOT_FOUND' }),
    );
  });
});

describe('hostile or broken clients', () => {
  it('answers garbage with an error and keeps running', async () => {
    const { host, bob } = await table();
    const garbage = [undefined, null, 0, 'x', [], { playerId: {} }, { __proto__: null }, { gameId: '__proto__' }];
    const events = [
      'room:create', 'room:join', 'room:peek', 'room:selectGame', 'room:kickPlayer',
      'room:transferHost', 'room:moveSeat', 'room:setLanguage', 'room:reaction', 'game:action',
    ];
    const attacker = await party.device('attacker');
    for (const event of events) {
      for (const junk of garbage) attacker.socket.emit(event, junk);
      attacker.socket.emit(event);
    }
    // No ack function, extra arguments
    bob.device.socket.emit('room:startGame', () => {}, 1, 2);
    expect((await host.device.send('room:resync')).ok).toBe(true);
  });

  it('survives hostile game actions in every game', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const game of GAME_CATALOG) {
      const size = Math.min(game.maxPlayers, Math.max(game.minPlayers, 6));
      const { host, code } = await table(size);
      await host.device.send('room:selectGame', { gameId: game.id });
      expect(await host.device.send('room:startGame')).toEqual({ ok: true });
      for (const type of ['__proto__', 'constructor', 'peek_ready', 'cast_vote', 'raise', 'bid']) {
        for (const value of [null, NaN, -1, 1e99, {}, [], '__proto__']) {
          await host.device.send('room:resync');
          host.device.socket.emit('game:action', { type, targetId: value, amount: value, teamIds: value, text: value });
        }
      }
      await new Promise((r) => setTimeout(r, 20));
      expect(party.room(code).status).toBe('playing');
    }
    vi.restoreAllMocks();
  }, 20_000);

  it('limits how fast one device can send', async () => {
    const { host } = await table(3);
    const replies = await Promise.all(Array.from({ length: 80 }, () => host.device.send('room:resync')));
    expect(replies.some((r) => !r.ok && r.code === 'RATE_LIMITED')).toBe(true);
  });

  it('refuses host controls to guests', async () => {
    const { bob, host } = await table();
    for (const [event, payload] of [
      ['room:startGame', {}],
      ['room:selectGame', { gameId: 'texas' }],
      ['room:kickPlayer', { playerId: host.id }],
      ['room:addBot', {}],
      ['room:returnToLobby', {}],
    ] as const) {
      expect(await bob.device.send(event, payload)).toMatchObject({ ok: false, code: 'NOT_ALLOWED' });
    }
  });

  it('ignores options that do not exist or have impossible values', async () => {
    const { host, code } = await table();
    await host.device.send('room:selectGame', { gameId: 'texas' });
    await host.device.send('room:updateOptions', { startingChips: -5, bigBlind: 0, hack: 1, allowRebuy: false });
    expect(party.room(code).gameOptions).toEqual({
      ...GAME_REGISTRY.texas.defaultOptions,
      allowRebuy: false,
    });
  });

  it('takes any number of choices where an option allows several, but never none', async () => {
    const { host, code } = await table();
    const categories = () => party.room(code).gameOptions.categories;
    await host.device.send('room:selectGame', { gameId: 'oneword' });
    expect(categories()).toEqual(['classic']);
    await host.device.send('room:updateOptions', { categories: ['cs', 'acg', 'cs'] });
    expect(categories()).toEqual(['acg', 'cs']);
    for (const junk of [[], ['acg', 'nope'], 'acg', null, [['acg']], { 0: 'acg', length: 1 }]) {
      await host.device.send('room:updateOptions', { categories: junk });
      expect(categories()).toEqual(['acg', 'cs']);
    }
  });
});

describe('leaving and coming back', () => {
  it('frees the seat when someone leaves the lobby, and stops sending them the room', async () => {
    const { host, bob } = await table(3);
    await bob.device.send('room:leave');
    await host.device.until((s) => s.room.seats.length === 2);
    const before = bob.device.syncs.length;
    await host.device.send('room:addBot');
    await host.device.until((s) => s.room.seats.length === 3);
    expect(bob.device.syncs.length).toBe(before);
  });

  it('lets an AI finish for someone who leaves mid-match, and frees the seat afterwards', async () => {
    const { host, bob } = await table();
    await host.device.send('room:startGame');
    await bob.device.send('room:leave');
    const sync = await host.device.until((s) => s.room.seats[1].botTakeover === true);
    expect(sync.room.seats).toHaveLength(6);
    await host.device.send('room:returnToLobby');
    await host.device.until((s) => s.room.status === 'lobby' && s.room.seats.length === 5);
  });

  it('returns a dropped player to the same seat and secrets', async () => {
    const { host, bob, code } = await table();
    await host.device.send('room:startGame');
    const role = ((await bob.device.until((s) => s.priv !== null)).priv as AvalonPrivateState).role;
    bob.device.socket.disconnect();
    await host.device.until((s) => !s.room.seats[1].connected);
    const again = await party.join(code, 'bob-token');
    expect(again.id).toBe(bob.id);
    expect(((await again.device.until((s) => s.priv !== null)).priv as AvalonPrivateState).role).toBe(role);
  });

  it('moves the seat to the newest window and tells the old one', async () => {
    const { bob, code } = await table();
    const second = await party.join(code, 'bob-token');
    expect(second.id).toBe(bob.id);
    await vi.waitFor(() => expect(bob.device.evicted).toBe('replaced'));
    expect(await bob.device.send('room:resync')).toMatchObject({ ok: false, code: 'NOT_IN_ROOM' });
  });

  it('does not let a kicked player back into the running match', async () => {
    const { host, bob, code } = await table();
    await host.device.send('room:startGame');
    await host.device.send('room:kickPlayer', { playerId: bob.id });
    await vi.waitFor(() => expect(bob.device.evicted).toBe('kicked'));
    const again = await party.join(code, 'bob-token');
    expect(again.res).toMatchObject({ ok: true, role: 'spectator' });
    expect(again.id).not.toBe(bob.id);
  });

  it('lets latecomers watch without secrets and seats them for the next match', async () => {
    const { host, code } = await table();
    await host.device.send('room:startGame');
    const late = await party.join(code, 'late-token');
    const watching = await late.device.until((s) => s.room.status === 'playing');
    expect(watching.you.role).toBe('spectator');
    expect(watching.priv).toBeNull();
    expect(await late.device.send('game:action', { type: 'peek_ready' })).toMatchObject({ ok: false });
    await host.device.send('room:returnToLobby');
    const seated = await late.device.until((s) => s.you.role === 'player');
    expect(seated.room.seats.some((s) => s.id === late.id)).toBe(true);
  });
});

describe('guests who wait', () => {
  /** Host and three AI in Guandan, which takes exactly four. */
  async function fullGuandan() {
    const host = await party.create('host-token');
    for (let i = 0; i < 3; i++) await host.device.send('room:addBot');
    await host.device.send('room:selectGame', { gameId: 'guandan' });
    expect((await host.device.send('room:startGame')).ok).toBe(true);
    party.room(host.code).matchStartedAt = 0;
    return host;
  }

  it('take over AI seats when the game has no more room, and only then keep waiting', async () => {
    const host = await fullGuandan();
    for (const name of ['a', 'b', 'c', 'd']) await party.join(host.code, `${name}-late-token`);
    expect((await host.device.send('room:startGame')).ok).toBe(true);
    const { seats, waiting } = party.room(host.code);
    expect(seats.map((s) => s.isBot)).toEqual([false, false, false, false]);
    expect(waiting.map((s) => s.name)).toEqual(['d-late-token']);
  });

  it('are told when the next match has no seat for them', async () => {
    const host = await fullGuandan();
    const guests = [];
    for (const name of ['a', 'b', 'c', 'd']) guests.push(await party.join(host.code, `${name}-late-token`));
    await guests[2].device.until((s) => s.you.role === 'spectator' && s.you.noSeatNext === false);
    await guests[3].device.until((s) => s.you.noSeatNext === true);
    // Somebody makes room.
    guests[0].device.socket.disconnect();
    await guests[3].device.until((s) => s.you.noSeatNext === false);
  });

  it('keep their name and get a seat when their phone was locked between matches', async () => {
    const { host, code } = await table();
    await host.device.send('room:startGame');
    const late = await party.join(code, 'late-token');
    late.device.socket.disconnect();
    await vi.waitFor(() => expect(party.room(code).waiting[0].connected).toBe(false));
    await host.device.send('room:returnToLobby');
    const again = await party.device('late-token');
    const res = await again.send<{ role: string }>('room:join', {
      roomCode: code, playerToken: 'late-token', role: 'player',
    });
    expect(res).toMatchObject({ ok: true, role: 'player' });
    expect(party.room(code).seats.at(-1)?.name).toBe('late-token');
    expect(party.room(code).waiting).toEqual([]);
  });

  it('get the table when everyone who plays has left', async () => {
    const host = await fullGuandan();
    const late = await party.join(host.code, 'late-token');
    await host.device.send('room:leave');
    const sync = await late.device.until((s) => s.you.canControl, 'the guest to become host');
    expect(sync.room.status).toBe('lobby');
  });

  it('get the table once the only player has been offline for a while', async () => {
    const host = await fullGuandan();
    const late = await party.join(host.code, 'late-token');
    host.device.socket.disconnect();
    await late.device.until((s) => !s.room.seats[0].connected);
    const now = Date.now();
    party.server.roomManager.tick(now);
    expect(party.room(host.code).status).toBe('playing');
    party.server.roomManager.tick(now + 60_000);
    await late.device.until((s) => s.you.canControl && s.room.status === 'lobby');
  });

  it('move up before newcomers when a seat becomes free', async () => {
    const host = await party.create('host-token');
    for (let i = 0; i < 9; i++) await party.join(host.code, `guest-${i}-token`);
    await host.device.send('room:startGame');
    const eleventh = await party.join(host.code, 'late-token');
    await host.device.send('room:returnToLobby');
    expect(party.room(host.code).waiting).toHaveLength(1);
    await host.device.send('room:kickPlayer', { playerId: party.room(host.code).seats[3].id });
    await eleventh.device.until((s) => s.you.role === 'player');
  });
});

it('does not treat someone who left as still seated', async () => {
  const { host, bob, code } = await table();
  await host.device.send('room:startGame');
  await bob.device.send('room:leave');
  const peek = await bob.device.send('room:peek', { roomCode: code, playerToken: 'bob-token' });
  expect(peek).toMatchObject({ ok: true, hasSeat: false });
});

it('refuses to skip ahead once a match is over', async () => {
  const { host, code } = await table();
  await host.device.send('room:startGame');
  party.room(code).gameState = { ...(party.room(code).gameState as object), phase: 'game_over' };
  expect(await host.device.send('room:forceSkip')).toMatchObject({ code: 'WRONG_STATUS' });
});

describe('hosting', () => {
  it('passes the host role on when the host leaves', async () => {
    const { host, bob } = await table();
    await host.device.send('room:leave');
    await bob.device.until((s) => s.you.canControl);
  });

  it('lends the host role while the host is offline and gives it back', async () => {
    const { host, bob, code } = await table();
    host.device.socket.disconnect();
    await bob.device.until((s) => !s.room.seats[0].connected);
    const now = Date.now();
    party.server.roomManager.tick(now);
    expect(bob.device.latest?.you.canControl).toBe(false);
    party.server.roomManager.tick(now + 60_000);
    await bob.device.until((s) => s.you.canControl, 'bob to become host');
    const back = await party.join(code, 'host-token');
    await back.device.until((s) => s.you.canControl);
    await bob.device.until((s) => !s.you.canControl);
  });

  it('lets a TV run the room only while no host is online', async () => {
    const { host, code } = await table();
    const tv = await party.join(code, 'tv-token', 'tv');
    expect(await tv.device.send('room:addBot')).toMatchObject({ code: 'NOT_ALLOWED' });
    host.device.socket.disconnect();
    await tv.device.until((s) => s.you.canControl);
    expect((await tv.device.send('room:addBot')).ok).toBe(true);
  });
});

describe('the clock', () => {
  const deadlineOf = (code: string) => (party.room(code).gameState as { phaseDeadline: number }).phaseDeadline;

  it('waits while nobody is connected', async () => {
    const { host, bob, cat, code } = await table();
    await host.device.send('room:selectGame', { gameId: 'sketch' });
    await host.device.send('room:startGame');
    const before = deadlineOf(code);
    for (const d of [host, bob, cat]) d.device.socket.disconnect();
    await vi.waitFor(() => expect(party.room(code).seats.some((s) => s.connected)).toBe(false));
    party.server.roomManager.tick(Date.now());
    expect(party.room(code).frozenAt).toBeDefined();
    expect(deadlineOf(code)).toBe(before);
    party.room(code).frozenAt! -= 600_000;
    await party.join(code, 'bob-token');
    // Right away, not on the next tick: whatever this person does first must find the clock running.
    expect(deadlineOf(code)).toBeGreaterThanOrEqual(before + 590_000);
  });

  it('waits for the players even when a TV stays on', async () => {
    const { host, bob, cat, code } = await table();
    const tv = await party.join(code, 'tv-token', 'tv');
    await host.device.send('room:selectGame', { gameId: 'sketch' });
    await host.device.send('room:startGame');
    const before = deadlineOf(code);
    for (const d of [host, bob, cat]) d.device.socket.disconnect();
    await tv.device.until((s) => !s.room.seats.some((x) => x.connected));
    const now = Date.now();
    party.server.roomManager.tick(now);
    expect(party.room(code).frozenAt).toBeUndefined();
    party.server.roomManager.tick(now + 30_000);
    await tv.device.until((s) => s.room.waitingForPlayers && s.room.pausedAt !== undefined);
    party.server.roomManager.tick(now + 600_000);
    expect(deadlineOf(code)).toBe(before);
    party.room(code).frozenAt = Date.now() - 600_000;
    await party.join(code, 'bob-token');
    expect(deadlineOf(code)).toBeGreaterThanOrEqual(before + 590_000);
    await tv.device.until((s) => !s.room.waitingForPlayers);
  });

  it('gives people their time back after the computer slept', async () => {
    const { host, code } = await table();
    await host.device.send('room:selectGame', { gameId: 'sketch' });
    await host.device.send('room:startGame');
    const before = deadlineOf(code);
    const now = Date.now();
    party.server.roomManager.beat(now);
    party.server.roomManager.beat(now + 600_000);
    expect(deadlineOf(code)).toBe(before + 600_000);
  });

  it('shifts deadlines by the length of a pause', async () => {
    const { host, code } = await table();
    await host.device.send('room:selectGame', { gameId: 'sketch' });
    await host.device.send('room:startGame');
    const before = deadlineOf(code);
    await host.device.send('room:pause');
    await new Promise((r) => setTimeout(r, 60));
    await host.device.send('room:resume');
    expect(deadlineOf(code) - before).toBeGreaterThanOrEqual(55);
  });

  it('plays for a connected player who asked for AI, until they act again', async () => {
    const { host, bob, code } = await table();
    await host.device.send('room:startGame');
    await host.device.send('room:toggleBotTakeover', { playerId: bob.id });
    expect((await bob.device.until((s) => s.room.seats[1].botTakeover === true)).you.role).toBe('player');
    await bob.device.send('room:toggleBotTakeover', { playerId: bob.id });
    expect(party.room(code).seats[1].botTakeover).toBe(false);
  });
});

it('rescues a room whose game engine keeps failing', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { host, code } = await table();
  await host.device.send('room:startGame');
  const notice = new Promise((r) => host.device.socket.once('room:notice', r));
  vi.spyOn(GAME_REGISTRY.avalon as Required<typeof GAME_REGISTRY.avalon>, 'onTick').mockImplementation(() => {
    throw new Error('broken engine');
  });
  const now = Date.now();
  for (let i = 0; i < 25; i++) party.server.roomManager.tick(now + i);
  await notice;
  expect(party.room(code).status).toBe('lobby');
  vi.restoreAllMocks();
});

it('continues the match after a server restart', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'velvet-'));
  const first = await Party.open({ persistDir: dir });
  const host = await first.create('host-token');
  for (let i = 0; i < 5; i++) await host.device.send('room:addBot');
  await host.device.send('room:startGame');
  const role = ((await host.device.until((s) => s.priv !== null)).priv as AvalonPrivateState).role;
  await first.close();

  const second = await Party.open({ persistDir: dir });
  const back = await second.join(host.code, 'host-token');
  const sync = await back.device.until((s) => s.priv !== null);
  expect(sync.room.status).toBe('playing');
  expect(back.id).toBe(host.id);
  expect((sync.priv as AvalonPrivateState).role).toBe(role);
  await second.close();
  fs.rmSync(dir, { recursive: true });
});

describe('a snapshot from another version', () => {
  async function restoreWith(change: (room: Record<string, unknown>) => void) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'velvet-'));
    const first = await Party.open({ persistDir: dir });
    const host = await first.create('host-token');
    for (let i = 0; i < 5; i++) await host.device.send('room:addBot');
    await host.device.send('room:startGame');
    await first.close();
    const file = path.join(dir, 'rooms.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    change(data.rooms[0]);
    data.rooms[0].seats[0].score = 7;
    fs.writeFileSync(file, JSON.stringify(data));

    const second = await Party.open({ persistDir: dir });
    const back = await second.join(host.code, 'host-token');
    const sync = await back.device.until(() => true);
    await second.close();
    fs.rmSync(dir, { recursive: true });
    return sync.room;
  }

  it('brings people back to the lobby when the game no longer exists', async () => {
    const room = await restoreWith((r) => (r.selectedGameId = 'bridge'));
    expect(room).toMatchObject({ status: 'lobby', selectedGameId: 'avalon' });
    expect(room.seats[0].score).toBe(7);
  });

  it('brings people back to the lobby when the state no longer fits', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const room = await restoreWith((r) => (r.gameState = { phase: 'unknown' }));
    expect(room).toMatchObject({ status: 'lobby', gamePublic: null });
    expect(room.seats[0].score).toBe(7);
    vi.restoreAllMocks();
  });

  it('knows nothing about games played before it kept count', async () => {
    expect((await restoreWith((r) => delete r.played)).played).toEqual({});
  });

  it('fills in options that are new', async () => {
    const room = await restoreWith((r) => (r.gameOptions = { gone: 1 }));
    expect(room.gameOptions).toEqual(GAME_REGISTRY.avalon.defaultOptions);
  });
});

it('rescues a room whose state cannot be shown', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { host, code } = await table();
  await host.device.send('room:startGame');
  const notice = new Promise((r) => host.device.socket.once('room:notice', r));
  party.room(code).gameState = { phase: 'unknown' };
  await host.device.send('room:setLanguage', { language: 'en' });
  await notice;
  await host.device.until((s) => s.room.status === 'lobby');
  vi.restoreAllMocks();
});

describe('game definitions', () => {
  it.each(GAME_CATALOG.map((g) => [g.id, g] as const))('%s agrees with its catalog entry and options', (id, entry) => {
    const def = GAME_REGISTRY[id];
    expect([def.minPlayers, def.maxPlayers]).toEqual([entry.minPlayers, entry.maxPlayers]);
    for (const spec of GAME_OPTIONS[id]) {
      const value = def.defaultOptions[spec.key];
      const allowed = spec.kind === 'toggle' ? [true, false] : spec.choices.map((c) => c.value);
      const chosen = spec.kind === 'multi' ? (value as unknown[]) : [value];
      expect(chosen.length, spec.key).toBeGreaterThan(0);
      for (const one of chosen) expect(allowed, spec.key).toContain(one);
    }
  });
});

it('tells a new match what the room has already played, and in which language', async () => {
  const { host, code } = await table();
  const create = vi.spyOn(GAME_REGISTRY.avalon, 'createInitialState');
  await host.device.send('room:setLanguage', { language: 'en' });
  party.room(code).usedContent.avalon = ['word-1'];
  await host.device.send('room:startGame');
  expect(create.mock.lastCall?.[2]).toEqual({ language: 'en', usedContent: ['word-1'] });
  create.mockRestore();
});

it('remembers what the table has played tonight, until the scores are reset', async () => {
  const { host, code } = await table();
  await host.device.send('room:startGame');
  await host.device.send('room:returnToLobby');
  await host.device.send('room:selectGame', { gameId: 'texas' });
  for (let i = 0; i < 2; i++) {
    await host.device.send('room:startGame');
    await host.device.send('room:returnToLobby');
  }
  expect(party.room(code).played).toEqual({ avalon: 1, texas: 2 });
  await host.device.until((s) => s.room.status === 'lobby' && s.room.played.texas === 2);
  await host.device.send('room:resetScores');
  expect(party.room(code).played).toEqual({});
});

it('starts one match for a double tap, and a new one when the host restarts later', async () => {
  const { host, code } = await table();
  await Promise.all([host.device.send('room:startGame'), host.device.send('room:startGame')]);
  expect(party.room(code).matchId).toBe(1);
  party.room(code).matchStartedAt = Date.now() - 10_000;
  await host.device.send('room:startGame');
  expect(party.room(code).matchId).toBe(2);
});
