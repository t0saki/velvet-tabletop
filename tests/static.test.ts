import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerStaticClient } from '../src/server/routes.js';

describe('static files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'velvet-static-'));
  const app = express();
  const server = app.listen(0, '127.0.0.1');
  const get = (url: string) => fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${url}`);

  beforeAll(() => {
    fs.mkdirSync(path.join(dir, 'images'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<title>table</title>');
    fs.writeFileSync(path.join(dir, 'images/fox.webp'), 'fox');
    registerStaticClient(app, dir);
  });
  afterAll(() => {
    server.close();
    fs.rmSync(dir, { recursive: true });
  });

  it('serves pictures under their versioned address and lets browsers keep them', async () => {
    const res = await get('/v/abc123/images/fox.webp');
    expect(await res.text()).toBe('fox');
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect((await get('/images/fox.webp')).headers.get('cache-control')).not.toContain('immutable');
  });

  it('never caches the page, and fails for a missing picture', async () => {
    expect((await get('/?room=ABCD')).headers.get('cache-control')).toBe('no-cache');
    expect((await get('/v/abc123/images/none.webp')).status).toBe(404);
  });
});
