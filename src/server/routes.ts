import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import { getLanNetworkInfo, generateQrDataUrl } from './network.js';
import { imageStore } from './services/imageStore.js';
import { DOUBAO_VOICE_PRESETS, synthesizeDoubaoSpeech } from './services/doubaoTts.js';
import type { VoiceRolePreset } from '../shared/voiceClips.js';

export function registerApiRoutes(
  app: Express,
  opts: { port: () => number; cacheDir: string; roomCount: () => number },
): void {
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: opts.roomCount(), uptime: Math.round(process.uptime()) });
  });

  app.get('/api/network', (_req, res) => {
    res.json(getLanNetworkInfo(opts.port()));
  });

  app.get('/api/qr', async (req, res) => {
    const url = typeof req.query.url === 'string' ? req.query.url : '';
    if (!/^https?:\/\//.test(url) || url.length > 300) {
      res.status(400).json({ error: 'url must be an http(s) address' });
      return;
    }
    res.json({ url, dataUrl: await generateQrDataUrl(url) });
  });

  app.get('/api/images/:name', (req, res) => {
    const image = imageStore.get(req.params.name);
    if (!image) {
      res.status(404).end();
      return;
    }
    res.set({
      'Content-Type': image.mime,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    });
    res.send(image.body);
  });

  registerTts(app, path.join(opts.cacheDir, 'tts'));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
}

function registerTts(app: Express, cacheDir: string): void {
  const inFlight = new Map<string, Promise<Buffer>>();

  app.post('/api/tts', express.json({ limit: '8kb' }), async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 90) {
      res.status(400).json({ error: 'text must be 1..90 characters' });
      return;
    }
    const wanted = req.body.role;
    const role: VoiceRolePreset =
      typeof wanted === 'string' && Object.hasOwn(DOUBAO_VOICE_PRESETS, wanted)
        ? (wanted as VoiceRolePreset)
        : req.body.lang === 'en'
          ? 'en_host_female'
          : 'zh_host_female';

    const key = crypto.createHash('sha256').update(`${role}:${text}`).digest('hex').slice(0, 24);
    const file = path.join(cacheDir, `${key}.mp3`);
    try {
      let audio: Buffer | null = await fs.promises.readFile(file).catch(() => null);
      if (!audio) {
        if (!process.env.DOUBAO_API_KEY) {
          res.status(503).json({ error: 'TTS is not configured' });
          return;
        }
        // Several phones asking for the same line share one paid request.
        let job = inFlight.get(key);
        if (!job) {
          job = synthesizeDoubaoSpeech({ text, role }).then(async (out) => {
            await fs.promises.mkdir(cacheDir, { recursive: true });
            await fs.promises.writeFile(file, out.audio);
            return out.audio;
          });
          inFlight.set(key, job);
          void job.catch(() => {}).finally(() => inFlight.delete(key));
        }
        audio = await job;
      }
      res.type('audio/mpeg').send(audio);
    } catch (err) {
      console.warn('[tts] failed:', err);
      res.status(503).json({ error: 'TTS failed' });
    }
  });
}

export function registerStaticClient(app: Express, distDir: string): boolean {
  const indexHtml = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtml)) return false;
  // Vite puts a content hash in every file name under /assets.
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y', index: false }),
  );
  app.use('/assets', (_req, res) => {
    res.status(404).end();
  });
  // The build puts a content hash in front of pictures and sounds: /v/<hash>/images/fox.webp.
  app.use('/v/:hash', express.static(distDir, { immutable: true, maxAge: '1y', index: false }));
  app.use(express.static(distDir, { maxAge: '1d', index: false }));
  app.get('*', (req, res) => {
    // A missing picture or sound must fail, not come back as the HTML page.
    if (path.extname(req.path)) {
      res.status(404).end();
      return;
    }
    res.set('Cache-Control', 'no-cache').sendFile(indexHtml);
  });
  return true;
}
