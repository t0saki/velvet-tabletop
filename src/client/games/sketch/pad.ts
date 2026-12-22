export type Tool = 'pen' | 'eraser' | 'fill' | 'line' | 'rect' | 'oval';

export interface Brush {
  tool: Tool;
  colour: string;
  size: number;
}

interface Point {
  x: number;
  y: number;
}

export const PAD_WIDTH = 960;
export const PAD_HEIGHT = 720;
const PAPER = '#ffffff';
/** Each step back is a 2.7 MB snapshot, and phones have little memory to spare. */
const MAX_UNDO = 12;

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The drawing itself: strokes, filling, undo and export. Knows nothing about the page around it. */
export class SketchPad {
  private readonly ctx: CanvasRenderingContext2D;
  private undoStack: ImageData[] = [];
  private redoStack: ImageData[] = [];
  private stroke: { brush: Brush; start: Point; last: Point; lastMid: Point; before: ImageData } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.width = PAD_WIDTH;
    canvas.height = PAD_HEIGHT;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.wipe();
  }

  get canUndo() {
    return this.undoStack.length > 0;
  }
  get canRedo() {
    return this.redoStack.length > 0;
  }

  private wipe() {
    this.ctx.fillStyle = PAPER;
    this.ctx.fillRect(0, 0, PAD_WIDTH, PAD_HEIGHT);
  }

  private snapshot() {
    return this.ctx.getImageData(0, 0, PAD_WIDTH, PAD_HEIGHT);
  }

  private remember(before: ImageData) {
    this.undoStack = [...this.undoStack.slice(1 - MAX_UNDO), before];
    this.redoStack = [];
  }

  begin(point: Point, brush: Brush): void {
    const before = this.snapshot();
    this.remember(before);
    if (brush.tool === 'fill') {
      this.fill(before, point, brush.colour);
      return;
    }
    this.stroke = { brush, start: point, last: point, lastMid: point, before };
    if (brush.tool === 'pen' || brush.tool === 'eraser') {
      this.useBrush(brush);
      // A tap leaves a dot.
      this.line(point, { x: point.x + 0.01, y: point.y });
    }
  }

  move(point: Point): void {
    const s = this.stroke;
    if (!s) return;
    this.useBrush(s.brush);
    if (s.brush.tool === 'pen' || s.brush.tool === 'eraser') {
      if (Math.hypot(point.x - s.last.x, point.y - s.last.y) < 2) return;
      const mid = middle(s.last, point);
      this.ctx.beginPath();
      this.ctx.moveTo(s.lastMid.x, s.lastMid.y);
      this.ctx.quadraticCurveTo(s.last.x, s.last.y, mid.x, mid.y);
      this.ctx.stroke();
      s.last = point;
      s.lastMid = mid;
      return;
    }
    this.ctx.putImageData(s.before, 0, 0);
    this.shape(s.brush.tool, s.start, point);
    s.last = point;
  }

  end(): void {
    const s = this.stroke;
    this.stroke = null;
    if (!s) return;
    if (s.brush.tool === 'pen' || s.brush.tool === 'eraser') {
      this.useBrush(s.brush);
      this.line(s.lastMid, s.last);
    } else if (s.last === s.start) {
      // A tap with a shape tool drew nothing, so there is nothing to undo either.
      this.undoStack = this.undoStack.slice(0, -1);
    }
  }

  undo(): void {
    this.step(this.undoStack, this.redoStack);
  }

  redo(): void {
    this.step(this.redoStack, this.undoStack);
  }

  private step(from: ImageData[], to: ImageData[]) {
    this.end();
    const target = from.pop();
    if (!target) return;
    to.push(this.snapshot());
    this.ctx.putImageData(target, 0, 0);
  }

  clear(): void {
    this.end();
    if (this.isBlank()) return;
    this.remember(this.snapshot());
    this.wipe();
  }

  isBlank(): boolean {
    return new Uint32Array(this.snapshot().data.buffer).every((pixel) => pixel === 0xffffffff);
  }

  async load(url: string): Promise<void> {
    const image = new Image();
    image.src = url;
    await image.decode();
    this.ctx.drawImage(image, 0, 0, PAD_WIDTH, PAD_HEIGHT);
  }

  /** WebP where the browser can write it, JPEG elsewhere, squeezed until it fits. */
  toDataUrl(maxBytes: number): string {
    const fits = (url: string) => (url.length - url.indexOf(',')) * 0.75 <= maxBytes;
    let url = '';
    for (const quality of [0.8, 0.6, 0.4, 0.2]) {
      url = this.canvas.toDataURL('image/webp', quality);
      if (!url.startsWith('data:image/webp')) url = this.canvas.toDataURL('image/jpeg', quality);
      if (fits(url)) return url;
    }
    const small = document.createElement('canvas');
    small.width = PAD_WIDTH / 2;
    small.height = PAD_HEIGHT / 2;
    small.getContext('2d')!.drawImage(this.canvas, 0, 0, small.width, small.height);
    return small.toDataURL('image/jpeg', 0.5);
  }

  private useBrush({ tool, colour, size }: Brush) {
    this.ctx.strokeStyle = tool === 'eraser' ? PAPER : colour;
    this.ctx.lineWidth = tool === 'eraser' ? size * 1.8 : size;
  }

  private line(from: Point, to: Point) {
    this.ctx.beginPath();
    this.ctx.moveTo(from.x, from.y);
    this.ctx.lineTo(to.x, to.y);
    this.ctx.stroke();
  }

  private shape(tool: Tool, from: Point, to: Point) {
    if (tool === 'line') {
      this.line(from, to);
      return;
    }
    const w = Math.abs(to.x - from.x);
    const h = Math.abs(to.y - from.y);
    this.ctx.beginPath();
    if (tool === 'rect') this.ctx.rect(Math.min(from.x, to.x), Math.min(from.y, to.y), w, h);
    else this.ctx.ellipse((from.x + to.x) / 2, (from.y + to.y) / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  private fill(image: ImageData, point: Point, colour: string) {
    const { width: w, height: h } = image;
    const target = new ImageData(new Uint8ClampedArray(image.data), w, h);
    const { data } = image;
    const x0 = Math.min(w - 1, Math.max(0, Math.floor(point.x)));
    const y0 = Math.min(h - 1, Math.max(0, Math.floor(point.y)));
    const from = (y0 * w + x0) * 4;
    const [r, g, b] = [data[from], data[from + 1], data[from + 2]];
    const [fr, fg, fb] = rgb(colour);
    const same = (p: number) =>
      Math.abs(data[p] - r) + Math.abs(data[p + 1] - g) + Math.abs(data[p + 2] - b) < 130;
    const paint = (p: number) => {
      target.data[p] = fr;
      target.data[p + 1] = fg;
      target.data[p + 2] = fb;
    };
    const seen = new Uint8Array(w * h);
    const stack = [y0 * w + x0];
    seen[stack[0]] = 1;
    while (stack.length) {
      const pos = stack.pop()!;
      // The rim is painted too, or a pale halo stays along every line.
      paint(pos * 4);
      if (!same(pos * 4)) continue;
      const x = pos % w;
      const visit = (next: number) => {
        if (seen[next]) return;
        seen[next] = 1;
        stack.push(next);
      };
      if (x > 0) visit(pos - 1);
      if (x < w - 1) visit(pos + 1);
      if (pos >= w) visit(pos - w);
      if (pos < w * (h - 1)) visit(pos + w);
    }
    this.ctx.putImageData(target, 0, 0);
  }
}
