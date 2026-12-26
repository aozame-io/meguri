/** Reads GIF files for the tests, as a browser does: from what their definition says, and not from how ours are written. */
type Shown = { readonly colors: number[]; readonly delay: number };
export type Gif = {
  readonly width: number;
  readonly height: number;
  readonly isEndless: boolean;
  readonly pictures: readonly Shown[];
};

function unpacked(bytes: readonly number[], least: number): number[] {
  const [clear, end] = [1 << least, (1 << least) + 1];
  let table: number[][] = [];
  let [width, at] = [least + 1, 0];
  let before: number[] | undefined;
  const found: number[] = [];
  const next = (): number => {
    const code = Array.from({ length: width }, (_, i) => {
      const byte = bytes[(at + i) >> 3] ?? 0;
      return ((byte >> ((at + i) & 7)) & 1) << i;
    }).reduce((sum, bit) => sum | bit, 0);
    at += width;
    return code;
  };
  // oxlint-disable-next-line no-restricted-syntax -- reads code after code until the last
  for (let code = next(); code !== end; code = next()) {
    if (at > bytes.length * 8) throw new Error('no end');
    if (code === clear) {
      table = Array.from({ length: end + 1 }, (_, i) => [i]);
      width = least + 1;
      before = undefined;
    } else {
      const run: number[] | undefined =
        table[code] ?? (before === undefined ? undefined : [...before, before[0] ?? 0]);
      if (run === undefined || code > table.length)
        throw new Error(`no such code: ${String(code)}`);
      found.push(...run);
      if (before !== undefined && table.length < 4096) table.push([...before, run[0] ?? 0]);
      if (table.length === 1 << width && width < 12) width += 1;
      before = run;
    }
  }
  return found;
}

/** Every picture as it is seen, with the colors of its dots as numbers: red, green, blue. */
export async function readGif(file: Blob): Promise<Gif> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let at = 0;
  const take = (count: number): number[] => {
    at += count;
    if (at > bytes.length) throw new Error('too short');
    return [...bytes.subarray(at - count, at)];
  };
  const two = (): number => {
    const [low = 0, high = 0] = take(2);
    return low + 256 * high;
  };
  const blocks = (): number[] => {
    const all: number[][] = [];
    // oxlint-disable-next-line no-restricted-syntax -- block after block until an empty one
    for (let [size = 0] = take(1); size > 0; [size = 0] = take(1)) all.push(take(size));
    return all.flat();
  };
  if (String.fromCodePoint(...take(6)) !== 'GIF89a') throw new Error('no GIF');
  const [width, height] = [two(), two()];
  const [flags = 0] = take(3);
  const table = take(3 * 2 ** ((flags & 7) + 1));
  const screen = Array.from({ length: width * height }, () => -1);
  const pictures: Shown[] = [];
  const put = (numbers: readonly number[], [x, y, wide]: readonly number[], same: number): void => {
    numbers.forEach((number, i) => {
      if (number === same) return;
      const [red = 0, green = 0, blue = 0] = table.slice(number * 3, number * 3 + 3);
      const row = (y ?? 0) + Math.floor(i / (wide ?? 1));
      screen[row * width + (x ?? 0) + (i % (wide ?? 1))] = red * 65_536 + green * 256 + blue;
    });
  };
  let [delay, clear, isEndless] = [0, -1, false];
  // oxlint-disable-next-line no-restricted-syntax -- part after part until the last
  for (let [kind] = take(1); kind !== 0x3b; [kind] = take(1)) {
    if (kind === 0x21) {
      const [label] = take(1);
      const data = blocks();
      if (label === 0xf9) {
        delay = (data[1] ?? 0) + 256 * (data[2] ?? 0);
        clear = ((data[0] ?? 0) & 1) === 1 ? (data[3] ?? -1) : -1;
      } else isEndless = String.fromCodePoint(...data.slice(0, 11)) === 'NETSCAPE2.0';
    } else if (kind === 0x2c) {
      const [x, y, wide, high] = [two(), two(), two(), two()];
      const [, least = 8] = take(2);
      const numbers = unpacked(blocks(), least);
      if (numbers.length !== wide * high) throw new Error('not all dots');
      put(numbers, [x, y, wide], clear);
      pictures.push({ colors: [...screen], delay });
    } else throw new Error(`no such part: ${String(kind)}`);
  }
  if (at !== bytes.length) throw new Error('more after the end');
  return { width, height, isEndless, pictures };
}
