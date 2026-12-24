/** Puts files into a ZIP archive, as they are: pictures would not get smaller. */
import { crcOf } from './pngText';

type Packed = { readonly name: string; readonly bytes: Uint8Array };

/** The first of January 1980, which is the first day that an archive knows: the same files make the same archive. */
const DAY = 0x21;
/** Says that the names are in UTF-8. */
const UTF8 = 0x08_00;

/** What the archive says of a file, both before the file and in the list at the end. */
function saidOf(name: Uint8Array, bytes: Uint8Array): Uint8Array {
  const view = new DataView(new ArrayBuffer(26));
  view.setUint16(0, 20, true);
  view.setUint16(2, UTF8, true);
  view.setUint16(8, DAY, true);
  view.setUint32(10, crcOf(bytes), true);
  view.setUint32(14, bytes.length, true);
  view.setUint32(18, bytes.length, true);
  view.setUint16(22, name.length, true);
  return new Uint8Array(view.buffer);
}
const words = (...values: readonly number[]): Uint8Array => {
  const view = new DataView(new ArrayBuffer(values.length * 4));
  for (const [i, value] of values.entries()) view.setUint32(i * 4, value, true);
  return new Uint8Array(view.buffer);
};

export function zipOf(files: readonly Packed[]): Uint8Array<ArrayBuffer> {
  const pieces: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let at = 0;
  for (const { name, bytes } of files) {
    const named = new TextEncoder().encode(name);
    const said = saidOf(named, bytes);
    const file = [words(0x04_03_4b_50), said, named, bytes];
    pieces.push(...file);
    // Made by the version that reads it, with no comment and nothing special
    list.push(
      words(0x02_01_4b_50),
      Uint8Array.of(20, 0),
      said,
      new Uint8Array(6),
      words(0, at),
      named,
    );
    at += file.reduce((sum, piece) => sum + piece.length, 0);
  }
  const listed = list.reduce((sum, piece) => sum + piece.length, 0);
  const count = files.length * 0x1_00_01;
  const all = [...pieces, ...list, words(0x06_05_4b_50, 0, count, listed, at), new Uint8Array(2)];
  const out = new Uint8Array(at + listed + 22);
  let to = 0;
  for (const piece of all) {
    out.set(piece, to);
    to += piece.length;
  }
  return out;
}
