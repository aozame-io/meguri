/** Reads the files in a ZIP archive, which a `.vsdx` file is. */
import { DiagramError, tooLarge } from '../file/error';

const END = 0x06_05_4b_50;
const ENTRY = 0x02_01_4b_50;
const LOCAL = 0x04_03_4b_50;
/** All that is read of one archive, unpacked. A small file can be made that unpacks to far more than there is room for. */
const MOST = 300_000_000;

type Entry = {
  readonly name: string;
  readonly at: number;
  readonly size: number;
  readonly method: number;
};
export type Zip = {
  /** The files in it, by their way from the top. */
  readonly names: readonly string[];
  /** The file of that name; nothing when there is none. */
  readonly read: (name: string) => Promise<Uint8Array<ArrayBuffer> | undefined>;
};

const damaged = (cause?: unknown): DiagramError =>
  new DiagramError('the archive is damaged', cause === undefined ? {} : { cause });

export const isZip = (bytes: Uint8Array): boolean =>
  bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;

function entriesOf(bytes: Uint8Array): Map<string, Entry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The list stands at the end, and behind it only a comment
  let end = bytes.length - 22;
  const first = Math.max(0, end - 0xff_ff);
  // oxlint-disable-next-line no-restricted-syntax -- looks back from the end for the sign
  while (end >= first && view.getUint32(end, true) !== END) end -= 1;
  if (end < first) throw damaged();
  const entries = new Map<string, Entry>();
  let at = view.getUint32(end + 16, true);
  // oxlint-disable-next-line no-restricted-syntax -- each entry says where the next one begins
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    if (view.getUint32(at, true) !== ENTRY) throw damaged();
    const name = view.getUint16(at + 28, true);
    const text = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name));
    entries.set(text.toLowerCase(), {
      name: text,
      method: view.getUint16(at + 10, true),
      size: view.getUint32(at + 20, true),
      at: view.getUint32(at + 42, true),
    });
    at += 46 + name + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

export function readZip(bytes: Uint8Array<ArrayBuffer>): Zip {
  let entries: Map<string, Entry>;
  try {
    entries = entriesOf(bytes);
  } catch (error) {
    throw error instanceof DiagramError ? error : damaged(error);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let left = MOST;

  async function unpacked(packed: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const pieces: Uint8Array<ArrayBuffer>[] = [];
    // oxlint-disable-next-line no-restricted-syntax -- reads piece by piece, and stops when it is too much
    for (;;) {
      // Each piece says whether there is a next one
      // oxlint-disable-next-line no-await-in-loop
      const { done, value } = await reader.read();
      if (done) break;
      left -= value.length;
      if (left < 0) {
        void reader.cancel();
        throw tooLarge('the archive is too large');
      }
      pieces.push(value);
    }
    return new Uint8Array(await new Blob(pieces).arrayBuffer());
  }

  return {
    names: [...entries.values()].map(({ name }) => name).filter((name) => !name.endsWith('/')),
    async read(name) {
      const entry = entries.get(name.toLowerCase());
      if (entry === undefined) return undefined;
      try {
        if (view.getUint32(entry.at, true) !== LOCAL) throw damaged();
        const names = view.getUint16(entry.at + 26, true) + view.getUint16(entry.at + 28, true);
        const from = entry.at + 30 + names;
        const packed = bytes.slice(from, from + entry.size);
        if (entry.method === 0) return packed;
        if (entry.method !== 8) throw damaged();
        return await unpacked(packed);
      } catch (error) {
        throw error instanceof DiagramError ? error : damaged(error);
      }
    },
  };
}
