/** A folder on the reader's computer, and the drawings in it. The browser remembers which one it was. */
import { readDiagram } from 'meguri/preact';

import { fitting, FolderOf } from './checked';
import { formOf } from './format';
import { pictureOf } from './picture';
import type { FileHandle, FolderHandle } from './platform';
import type { Entry } from './shelf';
import { openStore } from './store';

export type FolderFile = {
  /** The way to it from the folder, with its name at the end. */
  readonly path: string;
  readonly handle: FileHandle;
};
type Look = {
  /** Whether there is a drawing in it: most files of SQL have none. */
  readonly isDrawing: boolean;
  readonly picture: string | undefined;
};

/** So many files, folders on one level and levels at most: somebody may choose their whole disk. */
const FILES = 500;
const FOLDERS = 300;
const LEVELS = 8;
/** A larger file is shown without a picture. */
const LARGE = 3_000_000;

const isPassed = (name: string): boolean => name.startsWith('.') || name === 'node_modules';
/** Texts that a drawing is made of. It is saved in a file of its own. */
const TOLD = /\.(?:sql|dynamo|mongo|mmd|mermaid|puml|plantuml|pu)$|(?:^|\.)schema\.ts$/iu;
const isOurs = (name: string): boolean =>
  TOLD.test(name) || (formOf(name) !== undefined && !name.toLowerCase().endsWith('.xml'));
/** What has to be in a file that is no drawing by its name alone. */
export const signOf = (name: string): RegExp | undefined => {
  // A schema of Drizzle. Of all the others in a folder of code, not one has a drawing in it
  if (/\.ts$/iu.test(name)) return /["']drizzle-orm\/[a-z]+-core["']/u;
  return /\.sql$/iu.test(name) ? /\bCREATE\s+(?:\w+\s+){0,3}TABLE\b/iu : undefined;
};

type Level = readonly { readonly way: string; readonly folder: FolderHandle }[];
async function filesOn(level: Level, depth: number): Promise<readonly FolderFile[]> {
  const inside = await Promise.all(
    level.map(async ({ way, folder }) => {
      try {
        const all = await Array.fromAsync(folder.values());
        return all
          .filter(({ name }) => !isPassed(name))
          .map((one) => ({ one, path: way + one.name }));
      } catch {
        // One that may not be read, or that is gone by now
        return [];
      }
    }),
  );
  const all = inside.flat();
  const files = all.flatMap(({ one, path }) =>
    one.kind === 'file' && isOurs(one.name) ? [{ path, handle: one }] : [],
  );
  const deeper = all
    .flatMap(({ one, path }) =>
      one.kind === 'directory' ? [{ way: `${path}/`, folder: one }] : [],
    )
    .slice(0, FOLDERS);
  if (files.length >= FILES || deeper.length === 0 || depth === LEVELS) return files;
  return [...files, ...(await filesOn(deeper, depth + 1))];
}
/** What may be a drawing in the folder and in those within it. */
export async function filesIn(folder: FolderHandle): Promise<readonly FolderFile[]> {
  const files = await filesOn([{ way: '', folder }], 1);
  const wayTo = ({ path, handle }: FolderFile): string => path.slice(0, -handle.name.length);
  const order = new Intl.Collator(undefined, { numeric: true });
  // Those that are in the folder itself come first
  return files
    .slice(0, FILES)
    .toSorted(
      (a, b) => order.compare(wayTo(a), wayTo(b)) || order.compare(a.handle.name, b.handle.name),
    );
}

const DIRECTORY = 'directory';
/** Nobody looks for these, and one of them can have thousands of files. */
const HIDDEN = new Set(['.git', '.DS_Store']);
export type Inside = FileHandle | FolderHandle;
export const isFolder = (one: Inside): one is FolderHandle => 'values' in one;
/** All that is directly in the folder, whatever it is: the folders first. Throws when it may not be read. */
export async function insideOf(folder: FolderHandle): Promise<readonly Inside[]> {
  const all = await Array.fromAsync(folder.values());
  const order = new Intl.Collator(undefined, { numeric: true });
  return all
    .filter(({ name }) => !HIDDEN.has(name))
    .toSorted(
      (a, b) =>
        Number(b.kind === DIRECTORY) - Number(a.kind === DIRECTORY) ||
        order.compare(a.name, b.name),
    );
}

export type SeenFile = FolderFile & Look;

const looks = new Map<string, Look>();
/** Reads the file, or remembers what was seen as long as it has not changed. */
async function look({ path, handle }: FolderFile): Promise<Look> {
  try {
    const file = await handle.getFile();
    const key = [path, file.lastModified, file.size].join('|');
    const known = looks.get(key);
    if (known !== undefined) return known;
    const seen = await lookInto(file);
    looks.set(key, seen);
    return seen;
  } catch {
    // It is still in the list: opening it says what is wrong
    return { isDrawing: signOf(path) === undefined, picture: undefined };
  }
}
export async function lookAt(file: FolderFile): Promise<SeenFile> {
  const { isDrawing, picture } = await look(file);
  return { path: file.path, handle: file.handle, isDrawing, picture };
}
async function lookInto(file: File): Promise<Look> {
  // The copy of a whole database can be larger than the memory
  if (file.size > LARGE) return { isDrawing: true, picture: undefined };
  if (signOf(file.name)?.test(await file.text()) === false) {
    return { isDrawing: false, picture: undefined };
  }
  return {
    isDrawing: true,
    picture: pictureOf(await readDiagram(file, { name: file.name })),
  };
}

/** The files of the folder that the app has in its own list too, by their way from the folder. */
export async function knownIn(
  folder: FolderHandle,
  entries: readonly Entry[],
): Promise<ReadonlyMap<string, Entry>> {
  const ways = await Promise.all(
    entries.map(async (entry) => {
      const way = entry.place && (await folder.resolve(entry.place.handle).catch(() => null));
      return way ? ([way.join('/'), entry] as const) : undefined;
    }),
  );
  return new Map(ways.filter((one) => one !== undefined));
}

const KEY = 'folder';
const store = () => openStore('meguri.folders', 'folders');

export async function keptFolder(): Promise<FolderHandle | undefined> {
  try {
    return fitting(FolderOf, await store().read(KEY));
  } catch {
    return undefined;
  }
}
export async function keepFolder(folder: FolderHandle | undefined): Promise<void> {
  try {
    await store().write(new Map([[KEY, folder]]));
  } catch {
    // It is open until the app ends
  }
}
