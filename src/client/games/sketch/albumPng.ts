import type { SketchBook } from '../../../shared/types/sketch.js';
import type { LocalizedText } from '../../../shared/types/common.js';
import { T } from './text.js';

const WIDTH = 900;
const EDGE = 48;
const INNER = WIDTH - EDGE * 2;
const PICTURE_HEIGHT = (INNER * 3) / 4;
const LINE = 52;
const GAP = 40;
const SERIF = "700 38px 'Velvet Display', 'Songti SC', 'Noto Serif CJK SC', Georgia, serif";
const SANS = "600 24px -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

function wrap(ctx: CanvasRenderingContext2D, text: string): string[] {
  const lines = [''];
  // Break between words in English and between any two characters in Chinese.
  for (const part of text.match(/[\p{Script=Han}\p{P}]|[^\p{Script=Han}\p{P}\s]+|\s/gu) ?? []) {
    const line = lines[lines.length - 1];
    if (line && ctx.measureText(line + part).width > INNER) lines.push(part.trimStart());
    else lines[lines.length - 1] = line + part;
  }
  return lines;
}

const loadPicture = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** One tall picture with the whole album, to keep and to send around. */
export async function albumPng(
  book: SketchBook,
  nameOf: (id: string) => string,
  pick: (text: LocalizedText) => string,
): Promise<string> {
  await document.fonts?.load(SERIF).catch(() => {});
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = SERIF;
  const title = wrap(ctx, pick(T.album(nameOf(book.ownerId))));
  const parts = await Promise.all(
    book.entries.map(async (entry) => ({
      caption: pick(T.standIn(entry, nameOf(entry.authorId)) ?? T.by(entry.kind, nameOf(entry.authorId))),
      picture: entry.image ? await loadPicture(entry.image) : null,
      isPicture: Boolean(entry.image),
      lines: entry.image ? [] : wrap(ctx, entry.text ?? pick(T.noGuess)),
    })),
  );

  const top = EDGE + 60 + title.length * LINE + GAP;
  const heights = parts.map((p) => 44 + (p.isPicture ? PICTURE_HEIGHT : p.lines.length * LINE));
  canvas.width = WIDTH;
  canvas.height = top + heights.reduce((sum, h) => sum + h + GAP, 0) + EDGE;

  ctx.fillStyle = token('ink');
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = token('gold');
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  ctx.textAlign = 'center';
  ctx.fillStyle = token('gold');
  ctx.font = SERIF;
  title.forEach((line, i) => ctx.fillText(line, WIDTH / 2, EDGE + 70 + i * LINE));

  let y = top;
  parts.forEach((part, i) => {
    ctx.font = SANS;
    ctx.fillStyle = token('gold-soft');
    ctx.fillText(part.caption, WIDTH / 2, y + 22, INNER);
    if (part.isPicture) {
      ctx.fillStyle = 'white';
      ctx.fillRect(EDGE, y + 44, INNER, PICTURE_HEIGHT);
      if (part.picture) ctx.drawImage(part.picture, EDGE, y + 44, INNER, PICTURE_HEIGHT);
    } else {
      ctx.font = SERIF;
      ctx.fillStyle = token('ivory');
      part.lines.forEach((line, n) => ctx.fillText(line, WIDTH / 2, y + 44 + 38 + n * LINE));
    }
    y += heights[i] + GAP;
  });
  return canvas.toDataURL('image/png');
}
