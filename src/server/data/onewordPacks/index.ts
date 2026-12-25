import acg from './acg.js';
import games from './games.js';
import film from './film.js';
import music from './music.js';
import internet from './internet.js';
import campus from './campus.js';
import cs from './cs.js';
import math from './math.js';
import physics from './physics.js';
import chem from './chem.js';
import bio from './bio.js';
import astro from './astro.js';
import engineering from './engineering.js';
import humanities from './humanities.js';

/** The themed word lists by category; the everyday one is in ../oneword.ts. */
export const ONEWORD_PACKS: Record<string, string> = {
  acg,
  games,
  film,
  music,
  internet,
  campus,
  cs,
  math,
  physics,
  chem,
  bio,
  astro,
  engineering,
  humanities,
};
