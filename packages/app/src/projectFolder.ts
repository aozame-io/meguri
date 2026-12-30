/** The documents of a project in a folder of the computer: read as texts, and begun where there are none. */
import {
  decoded,
  isRead,
  newProject,
  PROJECT_FILE,
  readProject,
  today,
  type Project,
  type ProjectFile,
} from '@meguri-dev/project';
import { MOST } from 'meguri/preact';

import type { FileHandle, FolderHandle } from './platform';

const LEVELS = 8;
/** Somebody may have chosen their whole disk. */
const FILES = 2000;

type Found = { readonly path: string; readonly handle: FileHandle };
type Level = readonly { readonly way: string; readonly folder: FolderHandle }[];
async function filesOn(level: Level, depth: number): Promise<readonly Found[]> {
  const inside = await Promise.all(
    level.map(async ({ way, folder }) => {
      const all = await Array.fromAsync(folder.values());
      return all
        .filter(({ name }) => !name.startsWith('.') && name !== 'node_modules')
        .map((one) => ({ one, path: way + one.name }));
    }),
  );
  const all = inside.flat();
  const files = all.flatMap(({ one, path }) =>
    one.kind === 'file' ? [{ path, handle: one }] : [],
  );
  const deeper = all.flatMap(({ one, path }) =>
    one.kind === 'directory' ? [{ way: `${path}/`, folder: one }] : [],
  );
  if (deeper.length === 0 || depth === LEVELS || files.length > FILES) return files;
  return [...files, ...(await filesOn(deeper, depth + 1))];
}

export type OpenProject = {
  /** Missing where the folder has no project yet. */
  readonly project: Project | undefined;
  readonly handles: ReadonlyMap<string, FileHandle>;
};
/** Throws when the folder cannot be read, or holds more than any project has. */
export async function openProject(folder: FolderHandle): Promise<OpenProject> {
  const top = await Array.fromAsync(folder.values());
  if (!top.some(({ name }) => name.normalize('NFC') === PROJECT_FILE))
    return { project: undefined, handles: new Map() };
  const found = await filesOn([{ way: '', folder }], 1);
  if (found.length > FILES) throw new Error('too many files');
  const files = await Promise.all(
    // A Mac may give the letters of a name in parts
    found
      .map(({ path, handle }) => ({ path: path.normalize('NFC'), handle }))
      .toSorted((a, b) => (a.path < b.path ? -1 : 1))
      .map(async ({ path, handle }): Promise<ProjectFile> => {
        if (!isRead(path)) return { path, text: '' };
        const file = await handle.getFile();
        if (file.size > MOST.file) throw new Error(`${path} is too large`);
        return { path, text: decoded(new Uint8Array(await file.arrayBuffer())) };
      }),
  );
  return {
    project: readProject(files, today()),
    handles: new Map(found.map(({ path, handle }) => [path.normalize('NFC'), handle])),
  };
}

/** Safari and Firefox only give a copy of the folder. */
export const canBegin = ({ getDirectoryHandle, getFileHandle }: FolderHandle): boolean =>
  getDirectoryHandle !== undefined && getFileHandle !== undefined;

const isMissing = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'NotFoundError';
function madeIn<T>(made: Promise<T> | undefined): Promise<T> {
  if (made === undefined) throw new Error('only a copy');
  return made;
}
/** Writes the files that are not there yet. `false` when the reader does not allow it. */
export async function beginProject(folder: FolderHandle, name: string): Promise<boolean> {
  const answer = await folder.requestPermission?.({ mode: 'readwrite' });
  if (answer !== undefined && answer !== 'granted') return false;
  // One after the other: the file that makes it a project comes last, when all the others are there
  await newProject(name)
    .toReversed()
    .reduce<Promise<void>>(async (before, { path, text }) => {
      await before;
      const names = path.split('/');
      const file = names.pop() ?? '';
      const place = await names.reduce<Promise<FolderHandle>>(async (at, one) => {
        const parent = await at;
        return madeIn(parent.getDirectoryHandle?.(one, { create: true }));
      }, Promise.resolve(folder));
      try {
        await place.getFileHandle?.(file);
      } catch (error) {
        if (!isMissing(error)) throw error;
        const handle = await madeIn(place.getFileHandle?.(file, { create: true }));
        const writing = await handle.createWritable();
        await writing.write(text);
        await writing.close();
      }
    }, Promise.resolve());
  return true;
}
/** What is written then. */
export const filesOfNew = (): readonly string[] => newProject('').map(({ path }) => path);
