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
  isSameEntry?: (other: FileHandle) => Promise<boolean>;
  requestPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
};

type FileTypes = { types: { description: string; accept: Record<string, readonly string[]> }[] };

type LaunchQueue = {
  setConsumer: (consumer: (launch: { files?: readonly FileHandle[] }) => void) => void;
};

export type Platform = {
  showOpenFilePicker?: (options: FileTypes) => Promise<FileHandle[]>;
  showSaveFilePicker?: (options: FileTypes & { suggestedName: string }) => Promise<FileHandle>;
  launchQueue?: LaunchQueue;
};

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what TypeScript does not know of the window
export const platform = (): Platform => globalThis as unknown as Platform;

/** An iPhone or an iPad, in any browser: only there a page can ask whether it was opened from the Home Screen. */
export const isAppleTouch = (): boolean =>
  'standalone' in navigator && navigator.maxTouchPoints > 1;
