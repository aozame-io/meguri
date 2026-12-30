/** Writes GIF files that move. Each picture after the first only has the part that is not as in the one before. */
import { colorsOf, keyOf, SAME } from './gifColors';

const MOST_CODES = 4096;
const CLEAR = 256;
const END = 257;

/** The bytes of a list of colors in the way of GIF: runs that came before get a number. */
function packed(numbers: Uint8Array): Uint8Array<ArrayBuffer> {
  const bytes: number[] = [];
  let [held, bits, width, next, round] = [0, 0, 9, END + 1, 1];
  // The code of a run and one more color, and in which round it was given: nothing has to be cleared
  const known = new Uint32Array(MOST_CODES * 256);
  const put = (code: number): void => {
    held |= code << bits;
    bits += width;
    // oxlint-disable-next-line no-restricted-syntax -- gives out each whole byte that is held
    for (; bits >= 8; bits -= 8) {
      bytes.push(held & 0xff);
      held >>>= 8;
    }
  };
  put(CLEAR);
  let run = -1;
  numbers.forEach((number) => {
    if (run === -1) {
      run = number;
      return;
    }
    const at = run * 256 + number;
    const code = known[at] ?? 0;
    if (code >>> 12 === round) {
      run = code & 0xf_ff;
      return;
    }
    put(run);
    run = number;
    if (next === MOST_CODES) {
      put(CLEAR);
      [width, next, round] = [9, END + 1, round + 1];
      return;
    }
    known[at] = (round << 12) | next;
    // The reader knows this one a step later, so the codes only get longer after it
    if (next === 1 << width) width += 1;
    next += 1;
  });
  if (run !== -1) put(run);
  put(END);
  if (bits > 0) bytes.push(held & 0xff);
  return new Uint8Array(bytes);
}

const two = (value: number): [number, number] => [value & 0xff, (value >> 8) & 0xff];
/** Bytes in blocks of at most 255, each with its length before it, and an empty one at the end. */
function inBlocks(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>[] {
  const count = Math.ceil(bytes.length / 255);
  return [
    ...Array.from({ length: count }, (_, i) => bytes.subarray(i * 255, (i + 1) * 255)).flatMap(
      (block) => [new Uint8Array([block.length]), block],
    ),
    new Uint8Array([0]),
  ];
}

type Part = { x: number; y: number; width: number; height: number };
/** Where two pictures differ. One dot where they do not: a GIF has no empty pictures. */
function changedPart(now: Uint32Array, before: Uint32Array, width: number): Part {
  let [left, top, right, bottom] = [Infinity, Infinity, -1, -1];
  // oxlint-disable-next-line no-restricted-syntax -- a million dots and more in each of up to 200 pictures
  for (let i = 0; i < now.length; i += 1)
    if (now[i] !== before[i]) {
      const x = i % width;
      const y = (i - x) / width;
      if (x < left) left = x;
      if (x > right) right = x;
      if (top === Infinity) top = y;
      bottom = y;
    }
  return right === -1
    ? { x: 0, y: 0, width: 1, height: 1 }
    : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

export type GifOptions = {
  readonly width: number;
  readonly height: number;
  /** How long each picture is seen, in hundredths of a second. */
  readonly delay: number;
  /** Pictures that have about all the colors there are. */
  readonly samples: readonly Uint32Array[];
};
/** Takes one picture after the other, each a list of dots with red in the lowest byte. It begins anew after the last. */
export function gifWriter({ width, height, delay, samples }: GifOptions) {
  const { table, numberOf } = colorsOf(samples);
  const parts: Uint8Array<ArrayBuffer>[] = [
    new TextEncoder().encode('GIF89a'),
    new Uint8Array([...two(width), ...two(height), 0xf7, 0, 0]),
    table,
    new Uint8Array([0x21, 0xff, 11]),
    new TextEncoder().encode('NETSCAPE2.0'),
    new Uint8Array([3, 1, 0, 0, 0]),
  ];
  let before: Uint32Array | undefined;
  return {
    add(picture: Uint32Array): void {
      const last = before;
      const part =
        last === undefined ? { x: 0, y: 0, width, height } : changedPart(picture, last, width);
      const numbers = new Uint8Array(part.width * part.height);
      let at = part.y * width + part.x;
      // oxlint-disable-next-line no-restricted-syntax -- as above
      for (let i = 0; i < numbers.length; i += 1) {
        const pixel = picture[at] ?? 0;
        numbers[i] = pixel === last?.[at] ? SAME : (numberOf[keyOf(pixel)] ?? 0);
        // At the end of a row of the part, on to its next one
        at += (i + 1) % part.width === 0 ? width - part.width + 1 : 1;
      }
      parts.push(
        // Stays when the next one comes, and `SAME` shows what is there
        new Uint8Array([0x21, 0xf9, 4, 0b101, ...two(delay), SAME, 0]),
        new Uint8Array([
          0x2c,
          ...[part.x, part.y, part.width, part.height].flatMap(two),
          0,
          // The first codes tell the 256 colors
          8,
        ]),
        ...inBlocks(packed(numbers)),
      );
      before = picture;
    },
    finish: (): Blob => new Blob([...parts, new Uint8Array([0x3b])], { type: 'image/gif' }),
  };
}
