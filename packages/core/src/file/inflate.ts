/**
 * Unpacks and packs `deflate` at once, without waiting. The browser does it too, but only as a stream, and the form of a shape
 * is asked for in the middle of drawing.
 */
const LENGTHS = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
];
const LENGTH_BITS = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const LONGEST = 15;

/** How many codes there are of each length, and what they stand for, from the first code on. */
type Codes = { readonly counts: readonly number[]; readonly signs: readonly number[] };
function codesOf(lengths: readonly number[]): Codes {
  const counts = Array.from({ length: LONGEST + 1 }, () => 0);
  // oxlint-disable-next-line no-restricted-syntax -- runs for every block of packed data
  for (const length of lengths) if (length > 0) counts[length] = (counts[length] ?? 0) + 1;
  const signs = lengths
    .map((length, sign) => ({ length, sign }))
    .filter(({ length }) => length > 0)
    .toSorted((a, b) => a.length - b.length || a.sign - b.sign)
    .map(({ sign }) => sign);
  return { counts, signs };
}
const FIXED = codesOf(
  Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)),
);
const FIXED_FAR = codesOf(Array.from({ length: 30 }, () => 5));

const bad = (): Error => new RangeError('damaged data');

class Bits {
  #at = 0;
  readonly #bytes: Uint8Array;
  constructor(bytes: Uint8Array) {
    this.#bytes = bytes;
  }
  one(): number {
    const byte = this.#bytes[this.#at >> 3];
    if (byte === undefined) throw bad();
    const bit = (byte >> (this.#at & 7)) & 1;
    this.#at += 1;
    return bit;
  }
  many(count: number): number {
    let value = 0;
    // oxlint-disable-next-line no-restricted-syntax -- reads bit by bit
    for (let i = 0; i < count; i += 1) value += this.one() * 2 ** i;
    return value;
  }
  toByte(): void {
    this.#at = Math.ceil(this.#at / 8) * 8;
  }
  sign({ counts, signs }: Codes): number {
    let [code, first, index] = [0, 0, 0];
    // oxlint-disable-next-line no-restricted-syntax -- stops at the length whose code fits
    for (let length = 1; length <= LONGEST; length += 1) {
      code += this.one();
      const count = counts[length] ?? 0;
      if (code - first < count) return signs[index + code - first] ?? 0;
      index += count;
      first = (first + count) * 2;
      code *= 2;
    }
    throw bad();
  }
}

function tables(bits: Bits): [Codes, Codes] {
  const [near, far, count] = [bits.many(5) + 257, bits.many(5) + 1, bits.many(4) + 4];
  const small = Array.from({ length: 19 }, () => 0);
  // oxlint-disable-next-line no-restricted-syntax -- reads from the bits in this order
  for (const at of ORDER.slice(0, count)) small[at] = bits.many(3);
  const codes = codesOf(small);
  const lengths: number[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- a repeat adds several lengths at once
  while (lengths.length < near + far) {
    const sign = bits.sign(codes);
    if (sign < 16) lengths.push(sign);
    else {
      const again = sign === 16 ? (lengths.at(-1) ?? 0) : 0;
      const times =
        sign === 16 ? bits.many(2) + 3 : sign === 17 ? bits.many(3) + 3 : bits.many(7) + 11;
      // oxlint-disable-next-line no-restricted-syntax -- puts in a number of the same length
      for (let i = 0; i < times; i += 1) lengths.push(again);
    }
  }
  return [codesOf(lengths.slice(0, near)), codesOf(lengths.slice(near, near + far))];
}

/** The data unpacked. Throws when it is damaged, or longer than `most`. */
export function inflate(packed: Uint8Array, most: number): Uint8Array {
  const bits = new Bits(packed);
  const out: number[] = [];
  const copy = (length: number, far: number): void => {
    if (far > out.length) throw bad();
    // oxlint-disable-next-line no-restricted-syntax -- may copy what it has just written, byte by byte
    for (let i = 0; i < length; i += 1) out.push(out[out.length - far] ?? 0);
  };
  // oxlint-disable-next-line no-restricted-syntax -- a block says itself whether it is the last
  for (let isLast = false; !isLast;) {
    isLast = bits.one() === 1;
    const kind = bits.many(2);
    if (kind === 0) {
      bits.toByte();
      const length = bits.many(16);
      bits.many(16);
      if (out.length + length > most) throw bad();
      // oxlint-disable-next-line no-restricted-syntax -- reads byte by byte
      for (let i = 0; i < length; i += 1) out.push(bits.many(8));
      continue;
    }
    if (kind === 3) throw bad();
    const [near, far] = kind === 1 ? [FIXED, FIXED_FAR] : tables(bits);
    // oxlint-disable-next-line no-restricted-syntax -- reads sign by sign up to the one that ends the block
    for (let sign = bits.sign(near); sign !== 256; sign = bits.sign(near)) {
      if (out.length > most) throw bad();
      if (sign < 256) out.push(sign);
      else {
        const length = (LENGTHS[sign - 257] ?? 0) + bits.many(LENGTH_BITS[sign - 257] ?? 0);
        const away = bits.sign(far);
        const extra = Math.max(0, Math.floor(away / 2) - 1);
        copy(length, away < 4 ? away + 1 : (2 + (away % 2)) * 2 ** extra + 1 + bits.many(extra));
      }
    }
  }
  return Uint8Array.from(out);
}

const BLOCK = 0xff_ff;
/** The data in the same form, but as long as it was: packing it well is not worth the code. */
export function stored(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- goes on in steps of a block, and writes one also for no bytes
  for (let at = 0; at === 0 || at < bytes.length; at += BLOCK) {
    const piece = bytes.subarray(at, at + BLOCK);
    const { length } = piece;
    const not = BLOCK - length;
    out.push(at + BLOCK >= bytes.length ? 1 : 0, length & 0xff, length >> 8, not & 0xff, not >> 8);
    // oxlint-disable-next-line no-restricted-syntax -- runs for every byte, and a spread would be too long for a call
    for (const byte of piece) out.push(byte);
  }
  return Uint8Array.from(out);
}
