/** Files as Chrome gives them, kept in memory. */
import { keptHistory } from '../src/history';
import type { FileHandle, FolderHandle } from '../src/platform';
import type { Entry, Shelf } from '../src/shelf';
import type { Store } from '../src/store';

export type FakeFile = FileHandle & {
  text: string;
  changed: number;
  /** What the reader answers when the browser asks whether the app may write. */
  allowed: PermissionState;
  gone: boolean;
};

export function fakeFile(name: string, text: string): FakeFile {
  const file: FakeFile = {
    name,
    text,
    changed: 1,
    allowed: 'granted',
    gone: false,
    async getFile() {
      if (file.gone) throw new DOMException('gone', 'NotFoundError');
      return new File([file.text], name, { lastModified: file.changed });
    },
    requestPermission: async () => file.allowed,
    async createWritable() {
      let next = '';
      return {
        async write(more) {
          next += more;
        },
        async close() {
          file.text = next;
          file.changed += 1;
        },
      };
    },
  };
  return file;
}

export const drawing = (text: string): string =>
  `<mxfile><diagram id="p" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="${text}" vertex="1" parent="1"><mxGeometry x="40" y="40" width="120" height="60" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`;

export type FakeDisk = {
  entries: Map<string, Entry>;
  texts: Map<string, string>;
  held: Set<string>;
  /** The earlier states. */
  past: Map<string, unknown>;
  isFull: boolean;
};
export const fakeDisk = (): FakeDisk => ({
  entries: new Map(),
  texts: new Map(),
  held: new Set(),
  past: new Map(),
  isFull: false,
});
export const fakeStore = (kept: Map<string, unknown>): Store => ({
  read: async (key) => kept.get(key),
  keys: async () => [...kept.keys()],
  async write(values) {
    values.forEach((value, key) => {
      if (value === undefined) kept.delete(key);
      else kept.set(key, value);
    });
  },
});
/** What the browser keeps, in memory. Several windows can have the same disk. */
export function fakeShelf(disk: FakeDisk): Shelf {
  const { entries, texts, held } = disk;
  const history = keptHistory(fakeStore(disk.past));
  return {
    list: async () => [...entries.values()].toReversed(),
    read: async (id) => texts.get(id),
    async write(entry, text) {
      if (disk.isFull) return false;
      entries.delete(entry.id);
      entries.set(entry.id, entry);
      if (text === undefined) texts.delete(entry.id);
      else texts.set(entry.id, text);
      return true;
    },
    async drop(id) {
      entries.delete(id);
      texts.delete(id);
      await history.drop(id);
    },
    history,
    async hold(id) {
      if (held.has(id)) return undefined;
      held.add(id);
      return () => void held.delete(id);
    },
  };
}

export type FakeFolder = FolderHandle & {
  inside: (FakeFile | FakeFolder)[];
  /** What the browser says without asking, and what the reader answers. */
  allowed: PermissionState;
};
export function fakeFolder(name: string, inside: FakeFolder['inside']): FakeFolder {
  const folder: FakeFolder = {
    name,
    inside,
    allowed: 'granted',
    async *values() {
      // oxlint-disable-next-line no-restricted-syntax -- the browser gives them one after the other
      for (const one of folder.inside) {
        yield 'inside' in one
          ? { ...one, kind: 'directory' as const }
          : Object.assign(one, { kind: 'file' as const });
      }
    },
    async resolve(handle) {
      const ways = await Promise.all(
        folder.inside.map(async (one) => {
          if (one === handle) return [one.name];
          const more = 'inside' in one ? await one.resolve(handle) : null;
          return more && [one.name, ...more];
        }),
      );
      return ways.find((way) => way !== null) ?? null;
    },
    async getDirectoryHandle(wanted) {
      const there = folder.inside.find((one) => 'inside' in one && one.name === wanted);
      if (there !== undefined && 'inside' in there) return there;
      const made = fakeFolder(wanted, []);
      folder.inside.push(made);
      return made;
    },
    async getFileHandle(wanted, options) {
      const there = folder.inside.find((one) => !('inside' in one) && one.name === wanted);
      if (there !== undefined && !('inside' in there)) return there;
      if (options?.create !== true) throw new DOMException('not there', 'NotFoundError');
      const made = fakeFile(wanted, '');
      folder.inside.push(made);
      return made;
    },
    queryPermission: async () => folder.allowed,
    requestPermission: async () => folder.allowed,
  };
  return folder;
}
