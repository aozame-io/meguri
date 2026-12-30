/** Writes video files, MP4 and WebM, of pictures that a browser has made small already. */

/** One picture as the browser gives it: `at` is its place in the order in which they are shown. */
export type Packet = {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly at: number;
  /** Whether it can be shown without those before it. */
  readonly isWhole: boolean;
};
export type VideoOf = {
  readonly width: number;
  readonly height: number;
  /** How many pictures there are in a second. */
  readonly rate: number;
  /** In the order in which they were made. */
  readonly packets: readonly Packet[];
};

type Bytes = Uint8Array<ArrayBuffer>;
const joined = (parts: readonly Bytes[]): Bytes => {
  const all = new Uint8Array(parts.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  parts.forEach((part) => {
    all.set(part, at);
    at += part.length;
  });
  return all;
};
const letters = (text: string): Bytes => new TextEncoder().encode(text);
/** A number in so many bytes, the highest first. */
const number = (value: number, size: number): Bytes =>
  Uint8Array.from({ length: size }, (_, i) => Math.floor(value / 256 ** (size - 1 - i)) % 256);
const four = (...values: readonly number[]): Bytes =>
  joined(values.map((value) => number(value, 4)));
const two = (...values: readonly number[]): Bytes =>
  joined(values.map((value) => number(value, 2)));
const zeros = (count: number): Bytes => new Uint8Array(count);

const box = (name: string, ...inside: readonly Bytes[]): Bytes => {
  const all = joined(inside);
  return joined([four(all.length + 8), letters(name), all]);
};
/** One that says which version of itself it is, and has flags. */
const fullBox = (name: string, flags: number, ...inside: readonly Bytes[]): Bytes =>
  box(name, four(flags), ...inside);
/** Turned and moved by nothing. */
const AS_IT_IS = four(0x1_00_00, 0, 0, 0, 0x1_00_00, 0, 0, 0, 0x40_00_00_00);
/** So many parts of a second for each picture. */
const TICKS = 1000;
const VERSION_1 = 0x1_00_00_00;

/** An MP4 file with H.264 in it. `setup`: what the browser says of how it was made small, which is an `avcC`. */
export function mp4File(video: VideoOf, setup: Bytes): Bytes {
  const { width, height, rate, packets } = video;
  const count = packets.length;
  const length = count * TICKS;
  const scale = rate * TICKS;
  const late = packets.map(({ at }, i) => at - i);
  const sizes = packets.map(({ bytes }) => bytes.length);
  const whole = packets.flatMap(({ isWhole }, i) => (isWhole ? [i + 1] : []));
  const head = box('ftyp', letters('isom'), four(0x2_00), letters('isomiso2avc1mp41'));
  const picture = box(
    'avc1',
    zeros(6),
    two(1),
    zeros(16),
    two(width, height),
    four(0x48_00_00, 0x48_00_00, 0),
    two(1),
    zeros(32),
    two(0x18, 0xff_ff),
    box('avcC', setup),
  );
  /** What is in the file and where, when the pictures begin so far into it. */
  const list = (start: number): Bytes =>
    box(
      'moov',
      fullBox(
        'mvhd',
        0,
        four(0, 0, scale, length, 0x1_00_00),
        two(0x1_00, 0),
        zeros(8),
        AS_IT_IS,
        zeros(24),
        four(2),
      ),
      box(
        'trak',
        // 3: it is used, and is seen
        fullBox('tkhd', 3, four(0, 0, 1, 0, length), zeros(16), AS_IT_IS, two(width, 0, height, 0)),
        box(
          'mdia',
          // The language is `und`
          fullBox('mdhd', 0, four(0, 0, scale, length), two(0x55_c4, 0)),
          fullBox('hdlr', 0, four(0), letters('vide'), zeros(12), letters('video\0')),
          box(
            'minf',
            fullBox('vmhd', 1, zeros(8)),
            box('dinf', fullBox('dref', 0, four(1), fullBox('url ', 1))),
            box(
              'stbl',
              fullBox('stsd', 0, four(1), picture),
              fullBox('stts', 0, four(1, count, TICKS)),
              ...(late.every((by) => by === 0)
                ? []
                : [
                    fullBox(
                      'ctts',
                      VERSION_1,
                      four(count),
                      // Less than 0 is counted down from the largest number
                      ...late.map((by) => four(1, by < 0 ? 2 ** 32 + by * TICKS : by * TICKS)),
                    ),
                  ]),
              fullBox('stss', 0, four(whole.length, ...whole)),
              // All of them in one piece
              fullBox('stsc', 0, four(1, 1, count, 1)),
              fullBox('stsz', 0, four(0, count, ...sizes)),
              fullBox('stco', 0, four(1, start)),
            ),
          ),
        ),
      ),
    );
  const start = head.length + list(0).length + 8;
  return joined([head, list(start), box('mdat', ...packets.map(({ bytes }) => bytes))]);
}

/** An element of WebM: its number, how long it is, and what is in it. */
const element = (id: number, ...inside: readonly Bytes[]): Bytes => {
  const all = joined(inside);
  const name = number(id, Math.ceil(Math.log2(id + 1) / 8));
  // The 1 at the front says that seven bytes follow
  return joined([name, Uint8Array.of(1), number(all.length, 7), all]);
};
const whole = (value: number): Bytes => number(value, 4);
const real = (value: number): Bytes => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value);
  return bytes;
};
export type WebmCodec = 'V_VP9' | 'V_VP8';

/** A WebM file. A new part of it begins at each picture that needs none before it. */
export function webmFile(video: VideoOf, codec: WebmCodec): Bytes {
  const { width, height, rate, packets } = video;
  const time = (at: number): number => Math.round((at * 1000) / rate);
  const starts = packets.flatMap(({ isWhole }, i) => (isWhole || i === 0 ? [i] : []));
  const parts = starts.map((from, i) => {
    const own = packets.slice(from, starts[i + 1]);
    const begin = time(own[0]?.at ?? 0);
    const blocks = own.map(({ bytes, at, isWhole }) =>
      element(
        0xa3,
        Uint8Array.of(0x81),
        two(time(at) - begin),
        Uint8Array.of(isWhole ? 0x80 : 0),
        bytes,
      ),
    );
    return element(0x1f_43_b6_75, element(0xe7, whole(begin)), ...blocks);
  });
  return joined([
    element(
      0x1a_45_df_a3,
      element(0x42_86, whole(1)),
      element(0x42_f7, whole(1)),
      element(0x42_f2, whole(4)),
      element(0x42_f3, whole(8)),
      element(0x42_82, letters('webm')),
      element(0x42_87, whole(4)),
      element(0x42_85, whole(2)),
    ),
    element(
      0x18_53_80_67,
      element(
        0x15_49_a9_66,
        element(0x2a_d7_b1, whole(1_000_000)),
        element(0x4d_80, letters('meguri')),
        element(0x57_41, letters('meguri')),
        element(0x44_89, real(time(packets.length))),
      ),
      element(
        0x16_54_ae_6b,
        element(
          0xae,
          element(0xd7, whole(1)),
          element(0x73_c5, whole(1)),
          element(0x83, whole(1)),
          element(0x86, letters(codec)),
          element(0xe0, element(0xb0, whole(width)), element(0xba, whole(height))),
        ),
      ),
      ...parts,
    ),
  ]);
}
