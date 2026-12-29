/** The files that were open last, to go on with one of them. Only where the browser gives the files themselves. */
import type { FileHandle } from './platform';
import { openStore } from './store';

export type Recent = {
  /** The last one first. */
  read: () => Promise<readonly FileHandle[]>;
  /** Puts it first, and gives the list as it is then. */
  add: (handle: FileHandle) => Promise<readonly FileHandle[]>;
  /** For one that is not there any more. */
  drop: (handle: FileHandle) => Promise<readonly FileHandle[]>;
};

const isFile = (one: unknown): one is FileHandle =>
  typeof one === 'object' && one !== null && 'getFile' in one;
const MOST = 8;
const KEY = 'list';

async function without(list: readonly FileHandle[], handle: FileHandle): Promise<FileHandle[]> {
  const same = await Promise.all(
    list.map(async (one) => one === handle || (await one.isSameEntry?.(handle)) === true),
  );
  return list.filter((_, at) => same[at] !== true);
}

export function keptRecent(): Recent {
  const store = openStore('meguri.recent', 'files');
  const read = async (): Promise<readonly FileHandle[]> => {
    try {
      const found = await store.read(KEY);
      return Array.isArray(found) ? found.filter((one) => isFile(one)) : [];
    } catch {
      return [];
    }
  };
  const change = async (
    to: (list: readonly FileHandle[]) => Promise<readonly FileHandle[]>,
  ): Promise<readonly FileHandle[]> => {
    // Another window may have opened a file since
    const before = await read();
    try {
      const next = await to(before);
      await store.write(KEY, next);
      return next;
    } catch {
      return before;
    }
  };
  return {
    read,
    add: (handle) =>
      change(async (list) => [handle, ...(await without(list, handle))].slice(0, MOST)),
    drop: (handle) => change((list) => without(list, handle)),
  };
}
