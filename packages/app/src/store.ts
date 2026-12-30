/** One box in the browser's own database, which can also hold what stands for a file on the computer. */
export type Store = {
  read: (key: string) => Promise<unknown>;
  keys: () => Promise<readonly string[]>;
  /** All of it or nothing. Without a value there is nothing left under a key. */
  write: (values: ReadonlyMap<string, unknown>) => Promise<void>;
};

function done<T>(request: IDBRequest<T>): Promise<T> {
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  request.addEventListener('success', () => resolve(request.result));
  request.addEventListener('error', () => reject(request.error ?? new Error('no answer')));
  return promise;
}
/** Only then it is on the disk: one that is full says so at the end. */
function settled(work: IDBTransaction): Promise<undefined> {
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();
  work.addEventListener('complete', () => resolve(undefined));
  work.addEventListener('abort', () => reject(work.error ?? new Error('not written')));
  return promise;
}

/**
 * Each box is a database of its own. One more box in an old database would raise its version, and that waits until every
 * window with the old app is closed.
 */
export function openStore(database: string, box: string): Store {
  let opened: Promise<IDBDatabase> | undefined;
  const open = async (): Promise<IDBDatabase> => {
    const request = indexedDB.open(database, 1);
    request.addEventListener('upgradeneeded', () => {
      request.result.createObjectStore(box);
    });
    const base = await done(request);
    base.addEventListener('close', () => {
      opened = undefined;
    });
    return base;
  };
  const baseNow = async (): Promise<IDBDatabase> => {
    opened ??= open();
    try {
      return await opened;
    } catch (error) {
      // The next one may find it: the disk may have room by then
      opened = undefined;
      throw error;
    }
  };
  const begin = async (mode: IDBTransactionMode): Promise<IDBTransaction> => {
    const base = await baseNow();
    try {
      return base.transaction(box, mode);
    } catch {
      // Safari lets go of it while the app is out of sight, and does not always say so
      opened = undefined;
      const again = await baseNow();
      return again.transaction(box, mode);
    }
  };
  return {
    async read(key) {
      const work = await begin('readonly');
      return done<unknown>(work.objectStore(box).get(key));
    },
    async keys() {
      const work = await begin('readonly');
      const found = await done(work.objectStore(box).getAllKeys());
      return found.filter((key) => typeof key === 'string');
    },
    async write(values) {
      const work = await begin('readwrite');
      const at = work.objectStore(box);
      try {
        values.forEach((value, key) => {
          if (value === undefined) at.delete(key);
          else at.put(value, key);
        });
      } catch (error) {
        // Something that cannot be kept
        work.abort();
        throw error;
      }
      await settled(work);
    },
  };
}
