/** All lengths are in hundredths of the dial's radius; the hub is at 0, 0 and y points down. */
export const RIM = 100;
/** Between the hub and here is the window with the bands; outside it the ring with the ticks. */
export const WINDOW = 86;

const angleOf = (value: number) => Math.PI * (1 - value / 100);

export function pointAt(value: number, radius: number): { x: number; y: number } {
  const angle = angleOf(value);
  return { x: radius * Math.cos(angle), y: -radius * Math.sin(angle) };
}

/** Turns something drawn upright at 50 to its place. */
export const turnTo = (value: number) => (value - 50) * 1.8;

/** A piece of the ring from one value to a higher one. */
export function sectorPath(from: number, to: number, inner: number, outer: number): string {
  const [a, b, c, d] = [pointAt(from, outer), pointAt(to, outer), pointAt(to, inner), pointAt(from, inner)];
  return `M${a.x} ${a.y}A${outer} ${outer} 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A${inner} ${inner} 0 0 0 ${d.x} ${d.y}Z`;
}

/** The value a finger points at. Below the dial it runs along the base line, without a jump at the hub. */
export function valueAt(x: number, y: number, hub: number): number {
  const up = Math.max(-y, hub - Math.abs(x), 0);
  return Math.max(0, Math.min(100, Math.round(100 * (1 - Math.atan2(up, x) / Math.PI))));
}

/**
 * Places for faces on the rim: at least `gap` apart, in the same order, and as near to their
 * needles as that allows (neighbours that would overlap share their block's average place).
 */
export function spreadOut(values: number[], gap: number): number[] {
  const order = values.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  const blocks: Array<{ sum: number; size: number }> = [];
  order.forEach((at, i) => {
    let block = { sum: values[at] - i * gap, size: 1 };
    while (blocks.length > 0 && blocks.at(-1)!.sum / blocks.at(-1)!.size > block.sum / block.size) {
      const before = blocks.pop()!;
      block = { sum: before.sum + block.sum, size: before.size + block.size };
    }
    blocks.push(block);
  });
  const highest = 100 - (values.length - 1) * gap;
  const placed = blocks.flatMap(({ sum, size }) => Array<number>(size).fill(Math.max(0, Math.min(highest, sum / size))));
  const result = Array<number>(values.length);
  order.forEach((at, i) => {
    result[at] = placed[i] + i * gap;
  });
  return result;
}
