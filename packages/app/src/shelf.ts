/**
 * The drawings that the app keeps by itself, in the browser. One that belongs to a file is there too, with what was changed
 * and not saved yet: only “Save” writes to a file.
 */
import { askPersist } from '@okeru/pwa';

import type { Place } from './disk';
import { sameForm } from './format';
import { keptHistory, type History } from './history';
import type { FileHandle } from './platform';
import { openStore, type Store } from './store';

export type Entry = {
  readonly id: string;
  /** Missing for a drawing that nobody gave a name. */
  readonly name: string | undefined;
  /** When it was open or changed last. */
  readonly used: number;
  /** A small picture, as SVG. Missing for a drawing that is too large for one. */
  readonly picture: string | undefined;
  /** The file that it belongs to. */
  readonly place: Place | undefined;
  /** Whether it has changes that are not in its file. */
  readonly unsaved: boolean;
};
export type Shelf = {
  /** The last one first. */
  list: () => Promise<readonly Entry[]>;
  /** The drawing as its file would have it. Missing for one that is in its file. */
  read: (id: string) => Promise<string | undefined>;
  /** `false` where nothing can be kept, as in a private window, or when the disk is full. */
  write: (entry: Entry, text: string | undefined) => Promise<boolean>;
  /** With its earlier states. */
  drop: (id: string) => Promise<void>;
  /** The earlier states of the drawings. */
  history: History;
  /** Makes it this window's own until that lets go of it. Missing when another window has it. */
  hold: (id: string) => Promise<(() => void) | undefined>;
};

const INFO = 'info ';
const TEXT = 'text ';

const isEntry = (found: unknown): found is Entry =>
  typeof found === 'object' && found !== null && 'id' in found && 'used' in found;

/** The browser gives the name back too when the window is gone, however that comes about. */
function hold(id: string): Promise<(() => void) | undefined> {
  const { promise, resolve } = Promise.withResolvers<(() => void) | undefined>();
  const over = Promise.withResolvers<undefined>();
  const letGo = (): void => over.resolve(undefined);
  // An old browser cannot tell: there the last edit counts
  if (!('locks' in navigator)) return Promise.resolve(letGo);
  const ask = async (): Promise<void> => {
    try {
      await navigator.locks.request(`meguri ${id}`, { ifAvailable: true }, (lock) => {
        resolve(lock === null ? undefined : letGo);
        return lock === null ? undefined : over.promise;
      });
    } catch {
      resolve(letGo);
    }
  };
  void ask();
  return promise;
}

/** The app had a place for one drawing that was not saved. What is there comes into the list. */
async function moveOld(store: Store): Promise<void> {
  const old = openStore('meguri', 'drafts');
  const keys = await old.keys();
  await Promise.all(
    keys.map(async (id) => {
      const found = await old.read(id);
      if (typeof found !== 'object' || found === null || !('text' in found)) return;
      const name = 'name' in found && typeof found.name === 'string' ? found.name : undefined;
      const used = Date.now();
      const entry: Entry = {
        id,
        name,
        used,
        picture: undefined,
        place: undefined,
        unsaved: false,
      };
      await store.write(
        new Map<string, unknown>([
          [INFO + id, entry],
          [TEXT + id, found.text],
        ]),
      );
      await old.write(new Map([[id, undefined]]));
    }),
  );
}

export function keptShelf(): Shelf {
  const store = openStore('meguri.drawings', 'drawings');
  const history = keptHistory();
  let moved: Promise<void> | undefined;
  let isAsked = false;
  const put = (entry: Entry, text: string | undefined): Promise<void> =>
    store.write(
      new Map<string, unknown>([
        [INFO + entry.id, entry],
        [TEXT + entry.id, text],
      ]),
    );
  const drop = (id: string): Promise<void> =>
    store.write(
      new Map([
        [INFO + id, undefined],
        [TEXT + id, undefined],
      ]),
    );
  return {
    async list() {
      try {
        moved ??= moveOld(store);
        await moved;
        const keys = await store.keys();
        const found = await Promise.all(
          keys.filter((key) => key.startsWith(INFO)).map((key) => store.read(key)),
        );
        return found.filter((one) => isEntry(one)).toSorted((a, b) => b.used - a.used);
      } catch {
        return [];
      }
    },
    async read(id) {
      const text = await store.read(TEXT + id);
      return typeof text === 'string' ? text : undefined;
    },
    async write(entry, text) {
      try {
        await put(entry, text);
        if (text !== undefined && !isAsked) {
          isAsked = true;
          // So that the browser does not clear them by itself when the disk gets full. Firefox asks the reader
          void askPersist();
        }
        return true;
      } catch (error) {
        const isFile = error instanceof DOMException && error.name === 'DataCloneError';
        if (!isFile) return false;
      }
      // A window of our own (@okeru/webview) stands for files with what cannot be kept
      try {
        await (entry.unsaved
          ? put({ ...entry, place: undefined, unsaved: false }, text)
          : drop(entry.id));
        return true;
      } catch {
        return false;
      }
    },
    async drop(id) {
      await drop(id);
      // What was deleted is not to be found in another place
      await history.drop(id);
    },
    history,
    hold,
  };
}

/** The entry of a file, if it was open before. */
export async function entryOf(
  entries: readonly Entry[],
  handle: FileHandle,
): Promise<Entry | undefined> {
  const same = await Promise.all(
    entries.map(async ({ place }) =>
      place === undefined
        ? false
        : place.handle === handle || (await place.handle.isSameEntry?.(handle)) === true,
    ),
  );
  return entries.find((_, at) => same[at] === true);
}

/** Another drawing with the same in it, that has a name of its own. */
export async function copied(
  shelf: Shelf,
  entry: Entry,
  nameOf: (name: string | undefined) => string,
): Promise<void> {
  const text = await shelf.read(entry.id);
  const copy = {
    ...entry,
    id: crypto.randomUUID(),
    used: Date.now(),
    name: sameForm(entry.name, nameOf(entry.name?.replace(/(?:\.flow)?\.[a-z]+$/iu, ''))),
  };
  if (!(await shelf.write(copy, text))) throw new Error('not kept');
}
export async function renamed(shelf: Shelf, entry: Entry, name: string): Promise<void> {
  const text = await shelf.read(entry.id);
  const next = name.trim() === '' ? undefined : sameForm(entry.name, name.trim());
  if (!(await shelf.write({ ...entry, name: next }, text))) throw new Error('not kept');
}
