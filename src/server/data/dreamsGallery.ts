import fs from 'node:fs';
import path from 'node:path';
import { DREAMS_CARDS } from './dreamsCards.js';

/** With fewer pictures than this a full table would have nothing to choose from. */
const ENOUGH = 40;

/** The build is what the phones get in production; while developing it is the public folder. */
const servedFolder = () =>
  path.resolve(process.env.NODE_ENV === 'production' ? 'dist/client' : 'public', 'images/dreams');

/**
 * The pictures that can be dealt. One without a file would be an empty frame, and nobody can find
 * a clue for that, so it stays out until the file is there.
 */
export function dreamsPicturesOnFile(folder = servedFolder()): string[] {
  const all = DREAMS_CARDS.map((card) => card.id);
  if (!fs.existsSync(folder)) return all;
  const files = new Set(fs.readdirSync(folder));
  const onFile = all.filter((id) => files.has(`${id}.webp`));
  return onFile.length >= ENOUGH ? onFile : all;
}
