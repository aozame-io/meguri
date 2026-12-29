/** One box in the browser's own database, which can also hold what stands for a file on the computer. */
export type Store = {
  read: (key: string) => Promise<unknown>;
  keys: () => Promise<readonly string[]>;
  /** Without a value there is nothing left under the key. */
  write: (key: string, value: unknown) => Promise<void>;
};

function done<T>(request: IDBRequest<T>): Promise<T> {
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  request.addEventListener('success', () => resolve(request.result));
  request.addEventListener('error', () => reject(request.error ?? new Error('no answer')));
  return promise;
}

/**
 * Each box is a database of its own. One more box in an old database would raise its version, and that waits until every
 * window with the old app is closed.
 */
export function openStore(database: string, box: string): Store {
  let opened: Promise<IDBDatabase> | undefined;
  const store = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
    if (opened === undefined) {
      const request = indexedDB.open(database, 1);
      request.addEventListener('upgradeneeded', () => {
        request.result.createObjectStore(box);
      });
      opened = done(request);
    }
    const base = await opened;
    return base.transaction(box, mode).objectStore(box);
  };
  return {
    async read(key) {
      const at = await store('readonly');
      return done<unknown>(at.get(key));
    },
    async keys() {
      const at = await store('readonly');
      const found = await done(at.getAllKeys());
      return found.filter((key) => typeof key === 'string');
    },
    async write(key, value) {
      const at = await store('readwrite');
      await (value === undefined ? done(at.delete(key)) : done(at.put(value, key)));
    },
  };
}
