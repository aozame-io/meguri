/** Files on the reader's computer: chosen, read, and written back to where they came from. */
import { OPENED_FILES, saveFile } from 'meguri/preact';

import { copiedFolder } from './folderCopy';
import { kindsFor } from './format';
import { isAppleTouch, platform, type FileHandle, type FolderHandle } from './platform';

/** A file that can be written back, and when it was last changed as far as we know. */
export type Place = { readonly handle: FileHandle; readonly changed: number };
export type OpenedFile = {
  readonly name: string;
  readonly file: File;
  /** Missing where the browser only gives a copy. */
  readonly place: Place | undefined;
  /** It is no file at all, but came with a link. */
  readonly fromLink?: true;
  /** The row of a table that it is opened for, from 0. */
  readonly row?: number | undefined;
};

/** The reader closed the window without choosing. */
const gaveUp = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'AbortError';

async function chosen<T>(ask: () => Promise<T>): Promise<T | undefined> {
  try {
    return await ask();
  } catch (error) {
    if (gaveUp(error)) return undefined;
    throw error;
  }
}

export async function readHandle(handle: FileHandle, row?: number): Promise<OpenedFile> {
  const file = await handle.getFile();
  return {
    name: file.name,
    file,
    place: handle.isCopy === true ? undefined : { handle, changed: file.lastModified },
    row,
  };
}

/** A window that chooses a file only opens right after a press. Saving may have taken too long, or a window of its own. */
export const mayAsk = (): boolean =>
  !('userActivation' in navigator) || navigator.userActivation.isActive;

/** PDFs are shown, and no drawing is made of them. */
const CHOSEN = { ...OPENED_FILES, 'application/pdf': ['.pdf'] } as const;

/** Where there is no window that gives the file itself, a field gives a copy of it. */
function pickCopy(): Promise<OpenedFile | undefined> {
  const { promise, resolve } = Promise.withResolvers<OpenedFile | undefined>();
  const field = document.createElement('input');
  field.type = 'file';
  // An iPhone does not know our kinds of files, and lets nobody choose one of those
  if (!isAppleTouch()) field.accept = Object.values(CHOSEN).flat().join(',');
  field.addEventListener('cancel', () => resolve(undefined));
  field.addEventListener('change', () => {
    const [file] = field.files ?? [];
    resolve(file === undefined ? undefined : { name: file.name, file, place: undefined });
  });
  field.click();
  return promise;
}

export async function pickFile(description: string): Promise<OpenedFile | undefined> {
  const { showOpenFilePicker } = platform();
  if (showOpenFilePicker === undefined) return pickCopy();
  const handle = await chosen(async () => {
    const [first] = await showOpenFilePicker({ types: [{ description, accept: CHOSEN }] });
    return first;
  });
  return handle === undefined ? undefined : readHandle(handle);
}

const canCopyFolder = (): boolean => 'webkitdirectory' in HTMLInputElement.prototype;
/** Safari and Firefox have no window that gives the folder itself, but a field that gives a copy of all files in it. */
function pickFolderCopy(): Promise<FolderHandle | undefined> {
  const { promise, resolve } = Promise.withResolvers<FolderHandle | undefined>();
  const field = document.createElement('input');
  field.type = 'file';
  field.webkitdirectory = true;
  field.addEventListener('cancel', () => resolve(undefined));
  field.addEventListener('change', () => resolve(copiedFolder([...(field.files ?? [])])));
  field.click();
  return promise;
}

/** Only reads it: whether a file in it may be changed is asked when it is saved. */
export const canPickFolder = (): boolean =>
  platform().showDirectoryPicker !== undefined || canCopyFolder();
export function pickFolder(): Promise<FolderHandle | undefined> {
  const { showDirectoryPicker } = platform();
  return showDirectoryPicker === undefined
    ? pickFolderCopy()
    : chosen(() => showDirectoryPicker({ mode: 'read' }));
}

/** Asks where to save. `none` when the browser cannot: the file is then a download. */
export async function pickPlace(
  name: string,
  description: string,
): Promise<FileHandle | 'none' | undefined> {
  const { showSaveFilePicker } = platform();
  if (showSaveFilePicker === undefined) return 'none';
  const types = kindsFor(name, description);
  const place = await chosen(() => showSaveFilePicker({ suggestedName: name, types }));
  return place;
}

/** Another program, or another window of this app, has written the file since we read it. */
export async function changedElsewhere({ handle, changed }: Place): Promise<boolean> {
  try {
    const now = await handle.getFile();
    return now.lastModified !== changed;
  } catch {
    // Moved or deleted: there is nothing left to lose, and writing says whether it still can
    return false;
  }
}

/** Asks the reader once for each file, and again after a new start. */
export const allowed = async (handle: FileHandle): Promise<boolean> =>
  ((await handle.requestPermission?.({ mode: 'readwrite' })) ?? 'granted') === 'granted';

export async function writeHandle(handle: FileHandle, text: string): Promise<Place> {
  if (!(await allowed(handle))) throw new DOMException('not allowed to write', 'NotAllowedError');
  // The browser writes beside the file and takes its place on `close`: a half-written file is never left
  const file = await handle.createWritable();
  await file.write(text);
  await file.close();
  const written = await handle.getFile();
  return { handle, changed: written.lastModified };
}

/** Hands a copy to the reader. `false` when they changed their mind. */
export const download = (name: string, text: string): Promise<boolean> =>
  saveFile(new Blob([text], { type: 'application/octet-stream' }), name);
