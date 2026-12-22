import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface StoredImage {
  mime: string;
  body: Buffer;
}

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

const CLEAN_EVERY_MS = 3600_000;

function sniff(body: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (body.length < 12) return null;
  if (body.readUInt32BE(0) === 0x89504e47) return 'png';
  if (body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff) return 'jpg';
  if (body.toString('latin1', 0, 4) === 'RIFF' && body.toString('latin1', 8, 12) === 'WEBP') {
    return 'webp';
  }
  return null;
}

/**
 * Holds player drawings so that game state carries a short URL instead of the picture.
 * Ids are 128-bit random: a drawing can only be opened by someone who was sent its URL.
 */
class ImageStore {
  private items = new Map<string, StoredImage>();
  private bytes = 0;
  private dir: string | null = null;

  constructor(private readonly maxBytes: number) {}

  /** Also keep images on disk, so a restored match still has its drawings. */
  persistTo(dir: string, maxAgeMs: number): void {
    fs.mkdirSync(dir, { recursive: true });
    this.dir = dir;
    this.removeOld(dir, maxAgeMs);
    setInterval(() => this.removeOld(dir, maxAgeMs), CLEAN_EVERY_MS).unref();
  }

  private removeOld(dir: string, maxAgeMs: number): void {
    const oldest = Date.now() - maxAgeMs;
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name);
      try {
        if (fs.statSync(file).mtimeMs < oldest) fs.unlinkSync(file);
      } catch {
        // Already gone
      }
    }
  }

  /** Accepts a base64 PNG, JPEG or WebP data URL from a phone. Returns null if it is not one. */
  putDataUrl(dataUrl: unknown, maxBytes: number): string | null {
    if (typeof dataUrl !== 'string' || dataUrl.length > maxBytes * 1.4) return null;
    const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl);
    if (!match) return null;
    const body = Buffer.from(match[1], 'base64');
    const ext = sniff(body);
    return ext && body.length <= maxBytes ? this.put(ext, body) : null;
  }

  /** For drawings the server makes itself. Never pass player input that is not escaped. */
  putSvg(markup: string): string {
    return this.put('svg', Buffer.from(markup));
  }

  get(name: string): StoredImage | null {
    if (!/^[0-9a-f]{32}\.(png|jpg|webp|svg)$/.test(name)) return null;
    const hit = this.items.get(name);
    if (hit) return hit;
    if (!this.dir) return null;
    try {
      const body = fs.readFileSync(path.join(this.dir, name));
      return this.remember(name, body);
    } catch {
      return null;
    }
  }

  private put(ext: string, body: Buffer): string {
    const name = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
    this.remember(name, body);
    if (this.dir) {
      fs.promises.writeFile(path.join(this.dir, name), body, { mode: 0o600 }).catch((err) => {
        console.warn('[images] could not write drawing:', err);
      });
    }
    return `/api/images/${name}`;
  }

  private remember(name: string, body: Buffer): StoredImage {
    const item = { mime: MIME_BY_EXT[name.split('.')[1]], body };
    this.items.set(name, item);
    this.bytes += body.length;
    for (const [key, old] of this.items) {
      if (this.bytes <= this.maxBytes || key === name) break;
      this.items.delete(key);
      this.bytes -= old.body.length;
    }
    return item;
  }
}

/** About a thousand drawings: far more than one evening. */
export const imageStore = new ImageStore(128 * 1024 * 1024);
