/**
 * What Chrome and Edge have for apps that work on files, and TypeScript's DOM types do not know: windows to choose a
 * file, and the files an installed app was opened with. Safari and Firefox have none of it.
 */
export type FileHandle = {
  readonly name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (text: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
  /** The browser gave the file only to read it: what is made of it is saved elsewhere. */
  readonly isCopy?: true;
  isSameEntry?: (other: FileHandle) => Promise<boolean>;
  requestPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
};

export type FolderHandle = {
  readonly name: string;
  values: () => AsyncIterable<
    (FileHandle & { readonly kind: 'file' }) | (FolderHandle & { readonly kind: 'directory' })
  >;
  /** The names on the way to the file, or `null` for one that is somewhere else. */
  resolve: (handle: FileHandle) => Promise<readonly string[] | null>;
  queryPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
  requestPermission?: (options: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  /** With `create`, one that is not there is made. Missing for a copy, into which nothing can be written. */
  getDirectoryHandle?: (name: string, options: { create: true }) => Promise<FolderHandle>;
  getFileHandle?: (name: string, options?: { create: true }) => Promise<FileHandle>;
};

type FileTypes = { types: { description: string; accept: Record<string, readonly string[]> }[] };

type LaunchQueue = {
  setConsumer: (consumer: (launch: { files?: unknown }) => void) => void;
};

export type Platform = {
  showOpenFilePicker?: (options: FileTypes) => Promise<FileHandle[]>;
  showSaveFilePicker?: (options: FileTypes & { suggestedName: string }) => Promise<FileHandle>;
  showDirectoryPicker?: (options: { mode: 'read' }) => Promise<FolderHandle>;
  launchQueue?: LaunchQueue;
};

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what TypeScript does not know of the window
export const platform = (): Platform => globalThis as unknown as Platform;

/** An iPhone or an iPad, in any browser: only there a page can ask whether it was opened from the Home Screen. */
export const isAppleTouch = (): boolean =>
  'standalone' in navigator && navigator.maxTouchPoints > 1;
