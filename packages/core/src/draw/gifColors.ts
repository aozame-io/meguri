/** The 255 colors that stand for all of a picture. A drawing seldom has more, apart from the edges of its letters. */

/** Five bits of each of red, green and blue. */
const KEYS = 1 << 15;
export const keyOf = (pixel: number): number =>
  ((pixel & 0xf8) << 7) | ((pixel >> 6) & 0x3_e0) | ((pixel >> 19) & 0x1f);
/** One is left for what does not change. */
export const SAME = 255;
type Colors = {
  /** Red, green and blue of each, 256 of them. */
  readonly table: Uint8Array<ArrayBuffer>;
  /** The number of the color for each key. */
  readonly numberOf: Uint8Array;
};
type Shade = { readonly key: number; readonly count: number; readonly rgb: readonly number[] };

const widest = (shades: readonly Shade[]): { channel: number; range: number } => {
  const ranges = [0, 1, 2].map((channel) => {
    const values = shades.map(({ rgb }) => rgb[channel] ?? 0);
    return (
      values.reduce((a, b) => Math.max(a, b), 0) - values.reduce((a, b) => Math.min(a, b), 255)
    );
  });
  const range = Math.max(...ranges);
  return { channel: ranges.indexOf(range), range };
};
const countOf = (shades: readonly Shade[]): number =>
  shades.reduce((sum, { count }) => sum + count, 0);

/** Two halves with about as many dots in each, along what they differ in the most. */
function halved(shades: readonly Shade[], channel: number): [Shade[], Shade[]] {
  const sorted = shades.toSorted((a, b) => (a.rgb[channel] ?? 0) - (b.rgb[channel] ?? 0));
  const half = countOf(sorted) / 2;
  let sum = 0;
  const at = sorted.findIndex(({ count }) => {
    sum += count;
    return sum >= half;
  });
  const cut = Math.min(sorted.length - 1, Math.max(1, at));
  return [sorted.slice(0, cut), sorted.slice(cut)];
}

const boxOf = (shades: Shade[]) => ({ shades, ...widest(shades) });
function boxesOf(all: Shade[]): Shade[][] {
  const boxes = [boxOf(all)];
  // oxlint-disable-next-line no-restricted-syntax -- halves the box that needs it most until there are enough
  while (boxes.length < SAME) {
    const next = boxes
      .map((box, i) => ({ i, need: box.range * Math.sqrt(countOf(box.shades)) }))
      .reduce((a, b) => (b.need > a.need ? b : a));
    const box = boxes[next.i];
    if (box === undefined || next.need === 0) break;
    const parts = halved(box.shades, box.channel).map(boxOf);
    boxes.splice(next.i, 1, ...parts);
  }
  return boxes.map((box) => box.shades);
}

/** The number of the color that is the least away from the middle of a key. */
function nearestOf(table: Uint8Array, count: number, key: number): number {
  const red = ((key >> 10) & 0x1f) * 8 + 4;
  const green = ((key >> 5) & 0x1f) * 8 + 4;
  const blue = (key & 0x1f) * 8 + 4;
  let best = 0;
  let least = Infinity;
  // oxlint-disable-next-line no-restricted-syntax -- eight million times for each file
  for (let number = 0; number < count; number += 1) {
    const [r, g, b] = [number * 3, number * 3 + 1, number * 3 + 2];
    const away =
      (red - (table[r] ?? 0)) ** 2 + (green - (table[g] ?? 0)) ** 2 + (blue - (table[b] ?? 0)) ** 2;
    if (away < least) {
      best = number;
      least = away;
    }
  }
  return best;
}

/** The colors for pictures of dots, each with red in its lowest byte. */
export function colorsOf(pictures: readonly Uint32Array[]): Colors {
  const counts = new Uint32Array(KEYS);
  const sums = new Float64Array(KEYS * 3);
  pictures.forEach((picture) => {
    // oxlint-disable-next-line no-restricted-syntax -- a million dots and more, for which a call each takes ten times as long
    for (let i = 0; i < picture.length; i += 1) {
      const pixel = picture[i] ?? 0;
      const key = keyOf(pixel);
      counts[key] = (counts[key] ?? 0) + 1;
      sums[key * 3] = (sums[key * 3] ?? 0) + (pixel & 0xff);
      sums[key * 3 + 1] = (sums[key * 3 + 1] ?? 0) + ((pixel >> 8) & 0xff);
      sums[key * 3 + 2] = (sums[key * 3 + 2] ?? 0) + ((pixel >> 16) & 0xff);
    }
  });
  const shades = [...counts.entries()].flatMap(([key, count]): Shade[] =>
    count === 0
      ? []
      : [{ key, count, rgb: [0, 1, 2].map((by) => (sums[key * 3 + by] ?? 0) / count) }],
  );
  const table = new Uint8Array(256 * 3);
  const numberOf = new Uint8Array(KEYS);
  const boxes = shades.length === 0 ? [] : boxesOf(shades);
  boxes.forEach((box, number) => {
    const all = countOf(box);
    const rgb = [0, 1, 2].map((by) =>
      Math.round(box.reduce((sum, one) => sum + (one.rgb[by] ?? 0) * one.count, 0) / all),
    );
    table.set(rgb, number * 3);
  });
  // Also for the colors that these pictures do not have, as a later one may
  numberOf.forEach((_, key) => {
    numberOf[key] = nearestOf(table, boxes.length, key);
  });
  boxes.forEach((box, number) => {
    box.forEach(({ key }) => {
      numberOf[key] = number;
    });
  });
  return { table, numberOf };
}
