/**
 * What is not saved yet. An iPhone or an iPad ends an app in the background without a word, and nobody can be asked before
 * that. So the drawing is kept in the browser until it is in a file, and is there again when the app starts.
 */
export type Draft = {
  /** The name of the file; missing for a new drawing. */
  readonly name: string | undefined;
  /** The drawing as its file would have it. */
  readonly text: string;
};
export type Drafts = {
  read: () => Promise<Draft | undefined>;
  /** Without one there is nothing left to keep. */
  write: (draft: Draft | undefined) => Promise<void>;
};

const [STORE, KEY] = ['drafts', 'open'];

function done<T>(request: IDBRequest<T>): Promise<T> {
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  request.addEventListener('success', () => resolve(request.result));
  request.addEventListener('error', () => reject(request.error ?? new Error('no answer')));
  return promise;
}

const isDraft = (found: unknown): found is Draft =>
  typeof found === 'object' && found !== null && 'text' in found && typeof found.text === 'string';

/** Kept in the browser. Where that is not allowed, as in a private window, nothing is kept and nobody is told. */
export function keptDrafts(): Drafts {
  let opened: Promise<IDBDatabase> | undefined;
  const store = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
    if (opened === undefined) {
      const request = indexedDB.open('meguri', 1);
      request.addEventListener('upgradeneeded', () => {
        request.result.createObjectStore(STORE);
      });
      opened = done(request);
    }
    const base = await opened;
    return base.transaction(STORE, mode).objectStore(STORE);
  };
  return {
    async read() {
      try {
        const kept = await store('readonly');
        const found: unknown = await done(kept.get(KEY));
        return isDraft(found) ? found : undefined;
      } catch {
        return undefined;
      }
    },
    async write(draft) {
      try {
        const kept = await store('readwrite');
        await (draft === undefined ? done(kept.delete(KEY)) : done(kept.put(draft, KEY)));
      } catch {
        // The drawing is still on the screen
      }
    },
  };
}
