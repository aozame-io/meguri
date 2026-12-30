/** The video files: what is in them and where, read back by hand. */
import { describe, expect, test } from 'bun:test';

import { mp4File, webmFile, type Packet, type VideoOf } from '../src/draw/videoFile';

const packet = (at: number, size: number, isWhole = false): Packet => ({
  bytes: new Uint8Array(size).fill(at + 1),
  at,
  isWhole,
});
const video = (packets: readonly Packet[]): VideoOf => ({
  width: 320,
  height: 180,
  rate: 30,
  packets,
});
const THREE = [packet(0, 5, true), packet(1, 3), packet(2, 4, true)];

const HOLD_BOXES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf']);
type Found = { name: string; at: number; bytes: Uint8Array };
/** All boxes of an MP4 file, also those in others. */
function boxesIn(bytes: Uint8Array, start = 0): Found[] {
  if (bytes.length === 0) return [];
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  const name = new TextDecoder().decode(bytes.subarray(4, 8));
  const inside = bytes.subarray(8, size);
  return [
    { name, at: start + 8, bytes: inside },
    ...(HOLD_BOXES.has(name) ? boxesIn(inside, start + 8) : []),
    ...boxesIn(bytes.subarray(size), start + size),
  ];
}
const numbersIn = (bytes: Uint8Array): number[] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  return Array.from({ length: Math.floor(bytes.length / 4) }, (_, i) => view.getInt32(i * 4));
};
const setup = Uint8Array.of(1, 100, 0, 42);

describe('an MP4', () => {
  test('says where its pictures are, how large each is, and which can be shown first', () => {
    const file = mp4File(video(THREE), setup);
    const boxes = boxesIn(file);
    const of = (name: string): number[] =>
      numbersIn(boxes.find((one) => one.name === name)?.bytes ?? new Uint8Array());
    expect(boxes.slice(0, 2).map(({ name }) => name)).toEqual(['ftyp', 'moov']);
    expect(of('stsz')).toEqual([0, 0, 3, 5, 3, 4]);
    expect(of('stss')).toEqual([0, 2, 1, 3]);
    expect(of('stts')).toEqual([0, 1, 3, 1000]);
    const data = boxes.find(({ name }) => name === 'mdat');
    expect(of('stco')).toEqual([0, 1, data?.at ?? 0]);
    expect([...(data?.bytes ?? [])]).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3]);
    // A tenth of a second
    const [scale, length] = of('mdhd').slice(3);
    expect((length ?? 0) / (scale ?? 1)).toBeCloseTo(0.1);
    expect(boxes.some(({ name }) => name === 'ctts')).toBe(false);
  });

  test('says when each is shown, where that is not the order in which they were made', () => {
    const file = mp4File(video([packet(0, 1, true), packet(2, 1), packet(1, 1)]), setup);
    const late = boxesIn(file).find(({ name }) => name === 'ctts');
    expect(numbersIn(late?.bytes ?? new Uint8Array()).slice(1)).toEqual([
      3, 1, 0, 1, 1000, 1, -1000,
    ]);
  });
});

const HOLD_ELEMENTS = new Set([
  '18538067',
  '1549a966',
  '1654ae6b',
  'ae',
  'e0',
  '1f43b675',
  '1a45dfa3',
]);
type Element = { id: string; bytes: Uint8Array };
function elementsIn(bytes: Uint8Array): Element[] {
  const [first] = bytes;
  if (first === undefined) return [];
  const long = Math.clz32(first) - 23;
  const id = bytes.subarray(0, long).toHex();
  const size = Number(`0x${bytes.subarray(long + 1, long + 8).toHex()}`);
  const from = long + 8;
  const inside = bytes.subarray(from, from + size);
  return [
    { id, bytes: inside },
    ...(HOLD_ELEMENTS.has(id) ? elementsIn(inside) : []),
    ...elementsIn(bytes.subarray(from + size)),
  ];
}

describe('a WebM', () => {
  test('begins a new part at each picture that needs none before it', () => {
    const all = elementsIn(webmFile(video(THREE), 'V_VP9'));
    const of = (id: string): string[] =>
      all.filter((one) => one.id === id).map(({ bytes }) => bytes.toHex());
    expect(of('1f43b675')).toHaveLength(2);
    // The times of the parts, in milliseconds
    expect(of('e7')).toEqual(['00000000', '00000043']);
    // The track, the time from the beginning of its part, the flags, the picture
    expect(of('a3')).toEqual(['810000800101010101', '81002100020202', '8100008003030303']);
    expect(new TextDecoder().decode(all.find(({ id }) => id === '86')?.bytes)).toBe('V_VP9');
    expect([of('b0'), of('ba')]).toEqual([['00000140'], ['000000b4']]);
  });

  test('is a file also with no picture in it', () => {
    expect(elementsIn(webmFile(video([]), 'V_VP8')).some(({ id }) => id === '1f43b675')).toBe(
      false,
    );
  });
});
