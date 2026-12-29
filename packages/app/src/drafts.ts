/**
 * What is not saved yet. An iPhone or an iPad ends an app in the background without a word, and a computer stops now and
 * then. So the drawing is kept in the browser until it is in a file, and is there again when the app starts.
 */
import type { Place } from './disk';
import { openStore, type Store } from './store';

export type Draft = {
  /** The name of the file; missing for a new drawing. */
  readonly name: string | undefined;
  /** The drawing as its file would have it. */
  readonly text: string;
  /** Where the file is, so that it is saved there. Missing where the browser only gives copies. */
  readonly place?: Place | undefined;
};
export type Drafts = {
  read: () => Promise<Draft | undefined>;
  /** Without one there is nothing left to keep. */
  write: (draft: Draft | undefined) => Promise<void>;
};

const isDraft = (found: unknown): found is Draft =>
  typeof found === 'object' && found !== null && 'text' in found && typeof found.text === 'string';

/** `true` when no other window has the name. This one then has it until it is closed, however that comes about. */
function holds(name: string): Promise<boolean> {
  const { promise, resolve, reject } = Promise.withResolvers<boolean>();
  const ask = async (): Promise<void> => {
    try {
      await navigator.locks.request(`meguri.draft ${name}`, { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        // Never over: the browser gives the name back when the window is gone
        return lock === null ? undefined : Promise.withResolvers<undefined>().promise;
      });
    } catch (error) {
      reject(error instanceof Error ? error : new Error('no lock'));
    }
  };
  void ask();
  return promise;
}
async function firstFree([name, ...others]: readonly string[]): Promise<string> {
  if (name === undefined) return firstFree([crypto.randomUUID()]);
  return (await holds(name)) ? name : firstFree(others);
}

/**
 * Every window keeps its own, under a name that it holds as long as it is open. What is under a name that nobody holds
 * was left by a window that is gone.
 */
async function nameFor(store: Store): Promise<string> {
  // An old browser cannot tell: there all windows share one place, and the last edit counts
  return 'locks' in navigator ? firstFree(await store.keys()) : 'open';
}

/** Kept in the browser. Where that is not allowed, as in a private window, nothing is kept and nobody is told. */
export function keptDrafts(): Drafts {
  const store = openStore('meguri', 'drafts');
  let named: Promise<string> | undefined;
  const ownName = (): Promise<string> => {
    named ??= nameFor(store);
    return named;
  };
  return {
    async read() {
      try {
        const found = await store.read(await ownName());
        return isDraft(found) ? found : undefined;
      } catch {
        return undefined;
      }
    },
    async write(draft) {
      try {
        const name = await ownName();
        try {
          await store.write(name, draft);
        } catch {
          // A window of our own (@okeru/webview) stands for files with what cannot be kept
          await store.write(name, draft && { ...draft, place: undefined });
        }
      } catch {
        // The drawing is still on the screen
      }
    },
  };
}
