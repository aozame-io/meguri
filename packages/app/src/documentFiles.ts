/** The files of Markdown in the open folder, for documents that are made of a drawing: read, and written beside it. */
import { MOST, type DiagramEditorProps } from 'meguri/preact';

import { writeHandle } from './disk';
import { filesIn, knownIn } from './folder';
import type { FileHandle, FolderHandle } from './platform';
import type { Entry } from './shelf';

type Look = Awaited<ReturnType<NonNullable<DiagramEditorProps['documentFolder']>['look']>>;
/** Throws when the reader does not let the app look into the folder. */
export async function markdownIn(
  folder: FolderHandle,
  entries: readonly Entry[],
  /** The id of the drawing that is open. */
  current: string | undefined,
): Promise<Look> {
  const answer = await folder.requestPermission?.({ mode: 'read' });
  if (answer !== undefined && answer !== 'granted') throw new Error('not allowed to read');
  const [found, known] = await Promise.all([filesIn(folder), knownIn(folder, entries)]);
  const files = await Promise.all(
    found
      .filter(({ path }) => /\.mdx?$/iu.test(path))
      .map(async ({ path, handle }) => {
        // One that is gone by now
        const file = await handle.getFile().catch(() => undefined);
        const isBusy = known.get(path)?.unsaved === true;
        return file === undefined ? [] : [{ way: path, file, isBusy }];
      }),
  );
  const drawing = [...known].find(([, { id }]) => id === current)?.[0];
  return { drawing, files: files.flat() };
}

export async function mayWrite(folder: FolderHandle): Promise<boolean> {
  const answer = await folder.requestPermission?.({ mode: 'readwrite' });
  return answer === undefined || answer === 'granted';
}

const isMissing = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'NotFoundError';
function given<T>(one: Promise<T> | undefined): Promise<T> {
  if (one === undefined) throw new Error('only a copy');
  return one;
}
async function placeOf(
  folder: FolderHandle,
  way: string,
): Promise<readonly [FolderHandle, string]> {
  const names = way.split('/');
  const file = names.pop() ?? '';
  const place = await names.reduce<Promise<FolderHandle>>(async (at, name) => {
    const above = await at;
    return given(above.getDirectoryHandle?.(name, { create: true }));
  }, Promise.resolve(folder));
  return [place, file];
}
/** Nothing when there is no such file. */
export async function fileAt(folder: FolderHandle, way: string): Promise<File | undefined> {
  const [place, name] = await placeOf(folder, way);
  try {
    const handle: FileHandle = await given(place.getFileHandle?.(name));
    return await handle.getFile();
  } catch (error) {
    if (isMissing(error)) return undefined;
    throw error;
  }
}
/** One after the other: when one cannot be written, those behind it stay as they are. */
export function writeFiles(
  folder: FolderHandle,
  files: ReadonlyMap<string, string>,
): Promise<void> {
  if (files.size > MOST.files) throw new Error('too many files');
  return [...files].reduce<Promise<void>>(async (before, [way, text]) => {
    await before;
    const [place, name] = await placeOf(folder, way);
    await writeHandle(await given(place.getFileHandle?.(name, { create: true })), text);
  }, Promise.resolve());
}
