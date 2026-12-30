/** The files of a folder as a tree. A folder in it is read when it is opened, so that also a very large one is there at once. */
import { useEffect, useState } from '#jsx';

import { insideOf, isFolder, type Inside } from './folder';
import type { FileHandle, FolderHandle } from './platform';

/** What is in a folder, or why that is not known. */
type Level = readonly Inside[] | 'failed';
type Levels = ReadonlyMap<string, Level>;
export type FileItem = {
  readonly id: string;
  readonly title: string;
  readonly isFolder: boolean;
  readonly children?: readonly FileItem[];
  readonly loading?: boolean;
  readonly error?: string;
};
export type Files = {
  readonly items: readonly FileItem[] | undefined;
  readonly hasFailed: boolean;
  readonly expanded: readonly string[];
  readonly expand: (expanded: readonly string[]) => void;
  /** The chosen file, by its way from the folder. */
  readonly chosen: { readonly path: string; readonly handle: FileHandle } | undefined;
  readonly choose: (path: string) => void;
};

/** The way of the folder itself. */
const TOP = '';
const wayOf = (above: string, name: string): string => (above === TOP ? name : `${above}/${name}`);

async function levelOf(folder: FolderHandle | undefined): Promise<Level> {
  try {
    return folder === undefined ? 'failed' : await insideOf(folder);
  } catch {
    // It may not be read, or is gone by now
    return 'failed';
  }
}
function itemsIn(levels: Levels, above: string, notRead: string): readonly FileItem[] {
  const level = levels.get(above);
  if (level === undefined || level === 'failed') return [];
  return level.map((one) => {
    const id = wayOf(above, one.name);
    if (!isFolder(one)) return { id, title: one.name, isFolder: false };
    const inside = levels.get(id);
    const item = { id, title: one.name, isFolder: true, children: itemsIn(levels, id, notRead) };
    return inside === 'failed'
      ? Object.assign(item, { error: notRead })
      : Object.assign(item, { loading: inside === undefined });
  });
}
const foundIn = (levels: Levels, path: string): Inside | undefined => {
  const end = path.lastIndexOf('/');
  const level = levels.get(end === -1 ? TOP : path.slice(0, end));
  return level === undefined || level === 'failed'
    ? undefined
    : level.find(({ name }) => name === path.slice(end + 1));
};

type Left = { folder: FolderHandle; levels: Levels; expanded: readonly string[]; path: string };
/** How it was left: whoever comes back from a drawing goes on there. */
let left: Left | undefined;

export function useFiles(folder: FolderHandle | undefined, notRead: string): Files {
  const before = left !== undefined && left.folder === folder ? left : undefined;
  const [levels, setLevels] = useState<Levels>(before?.levels ?? new Map());
  const [expanded, setExpanded] = useState<readonly string[]>(before?.expanded ?? []);
  const [path, setPath] = useState(before?.path ?? TOP);
  useEffect(() => {
    left = folder && { folder, levels, expanded, path };
  }, [folder, levels, expanded, path]);
  const read = async (ways: readonly string[]): Promise<void> => {
    const all = await Promise.all(
      ways.map(async (way) => {
        const one = way === TOP ? folder : foundIn(levels, way);
        return [way, await levelOf(one && isFolder(one) ? one : undefined)] as const;
      }),
    );
    setLevels((known) => new Map([...known, ...all]));
  };
  useEffect(() => {
    if (folder === undefined) return undefined;
    // Another program may have changed it
    const again = (): void => void read([TOP, ...expanded]);
    again();
    addEventListener('focus', again);
    return () => removeEventListener('focus', again);
    // oxlint-disable-next-line react/exhaustive-deps -- `read` takes the levels as they are when it is called
  }, [folder, expanded]);
  const chosen = path === TOP ? undefined : foundIn(levels, path);
  return {
    items: levels.has(TOP) ? itemsIn(levels, TOP, notRead) : undefined,
    hasFailed: levels.get(TOP) === 'failed',
    expanded,
    expand: setExpanded,
    chosen: chosen === undefined || isFolder(chosen) ? undefined : { path, handle: chosen },
    choose(next) {
      const one = foundIn(levels, next);
      if (one === undefined) return;
      if (isFolder(one)) {
        setExpanded(
          expanded.includes(next)
            ? expanded.filter((other) => other !== next)
            : [...expanded, next],
        );
      } else setPath(next);
    },
  };
}
