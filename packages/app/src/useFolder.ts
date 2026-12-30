import { useEffect, useState } from '#jsx';

import { pickFolder } from './disk';
import { filesIn, keepFolder, keptFolder, knownIn, lookAt, type SeenFile } from './folder';
import type { FolderHandle } from './platform';
import type { Entry } from './shelf';

type OpenFolder = {
  readonly handle: FolderHandle;
  readonly name: string;
  /** After a new start the browser wants a yes again before the app may look into it. */
  readonly isLocked: boolean;
  /** Missing while they are looked for. */
  readonly files: readonly SeenFile[] | undefined;
  /** Those that the app has in its own list too, by their way from the folder. */
  readonly known: ReadonlyMap<string, Entry>;
};
export type Folders = {
  readonly folder: OpenFolder | undefined;
  readonly open: () => Promise<void>;
  readonly unlock: () => Promise<void>;
  readonly close: () => void;
};

const NONE: ReadonlyMap<string, Entry> = new Map();
/** So many files are read at once. */
const AT_ONCE = 8;

/** The folder whose drawings are shown below those of the app. It is looked at while the list `isShown`. */
export function useFolder(entries: readonly Entry[], isShown: boolean): Folders {
  const [handle, setHandle] = useState<FolderHandle | undefined>(undefined);
  const [isLocked, setIsLocked] = useState(false);
  const [files, setFiles] = useState<OpenFolder['files']>(undefined);
  const [known, setKnown] = useState(NONE);
  useEffect(() => {
    const again = async (): Promise<void> => {
      const last = await keptFolder();
      if (last === undefined) return;
      const answer = (await last.queryPermission?.({ mode: 'read' })) ?? 'granted';
      setIsLocked(answer !== 'granted');
      setHandle(last);
    };
    void again();
  }, []);
  useEffect(() => {
    if (handle === undefined || isLocked || !isShown) return undefined;
    let isOver = false;
    const look = async (): Promise<void> => {
      const found = await filesIn(handle);
      /** One group after the other, so that the first are there at once. */
      const next = async (from: number, seen: readonly SeenFile[]): Promise<void> => {
        const group = found.slice(from, from + AT_ONCE);
        const looks = await Promise.all(group.map(lookAt));
        if (isOver) return;
        const all = [...seen, ...looks.filter(({ isDrawing }) => isDrawing)];
        const isLast = from + AT_ONCE >= found.length;
        // Looking again shows nothing until it is through: the list would jump
        setFiles((before) =>
          isLast || before === undefined || before.length <= all.length ? all : before,
        );
        if (!isLast) await next(from + AT_ONCE, all);
      };
      await next(0, []);
    };
    const start = (): void => void look();
    start();
    // Another program may have changed it
    addEventListener('focus', start);
    return () => {
      isOver = true;
      removeEventListener('focus', start);
    };
  }, [handle, isLocked, isShown]);
  useEffect(() => {
    if (handle === undefined || isLocked) {
      setKnown(NONE);
      return undefined;
    }
    let isOver = false;
    const match = async (): Promise<void> => {
      const found = await knownIn(handle, entries);
      if (!isOver) setKnown(found);
    };
    void match();
    return () => {
      isOver = true;
    };
  }, [handle, isLocked, entries]);

  return {
    folder: handle && { handle, name: handle.name, isLocked, files, known },
    async open() {
      const next = await pickFolder();
      if (next === undefined) return;
      setFiles(undefined);
      setIsLocked(false);
      setHandle(next);
      await keepFolder(next);
    },
    async unlock() {
      const answer = await handle?.requestPermission?.({ mode: 'read' });
      setIsLocked(answer !== 'granted');
    },
    close() {
      setHandle(undefined);
      setFiles(undefined);
      void keepFolder(undefined);
    },
  };
}
