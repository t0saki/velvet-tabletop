import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const MEDIA_DIRS = ['images', 'audio', 'videos'];

function hashOfDir(dir: string): string {
  const hash = createHash('sha256');
  const names = fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).sort();
  for (const name of names) {
    const file = path.join(dir, name);
    if (fs.statSync(file).isFile()) hash.update(name).update(fs.readFileSync(file));
  }
  return hash.digest('hex').slice(0, 10);
}

/**
 * Pictures and sounds keep their file names when they are redrawn, so phones and proxies would go on
 * showing the old ones. In a build, `/images/…` becomes `/v/<hash of public/images>/images/…`.
 * The server maps that back to the file (see registerStaticClient).
 */
function versionedMedia(): Plugin {
  const versions = new Map<string, string>();
  const rewrite = (text: string) =>
    text.replace(
      new RegExp(`(["'\`(])/(${MEDIA_DIRS.join('|')})/`, 'g'),
      (_all, before: string, dir: string) => `${before}/v/${versions.get(dir)}/${dir}/`,
    );
  return {
    name: 'versioned-media',
    apply: 'build',
    enforce: 'post',
    buildStart() {
      for (const dir of MEDIA_DIRS) versions.set(dir, hashOfDir(path.resolve(import.meta.dirname, 'public', dir)));
    },
    renderChunk: (code) => ({ code: rewrite(code), map: null }),
    transformIndexHtml: rewrite,
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), versionedMedia()],
  resolve: {
    alias: {
      '@shared': path.resolve(import.meta.dirname, 'src/shared'),
      '@client': path.resolve(import.meta.dirname, 'src/client'),
    },
  },
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    sourcemap: false,
  },
});
