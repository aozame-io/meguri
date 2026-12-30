/** A folder that the browser only gave a copy of: a list of files that know their way from it. It can be read like any other. */
import type { FileHandle, FolderHandle } from './platform';

type Placed = { readonly way: readonly string[]; readonly file: File };

const fileOf = (file: File): FileHandle & { readonly kind: 'file' } => ({
  kind: 'file',
  name: file.name,
  isCopy: true,
  getFile: () => Promise.resolve(file),
  createWritable: () => Promise.reject(new DOMException('only a copy', 'NotAllowedError')),
});

function folderOf(
  name: string,
  files: readonly Placed[],
): FolderHandle & { readonly kind: 'directory' } {
  const direct = files.flatMap(({ way, file }) => (way.length === 0 ? [fileOf(file)] : []));
  const within = Map.groupBy(
    files.filter(({ way }) => way.length > 0),
    ({ way }) => way[0] ?? '',
  );
  return {
    kind: 'directory',
    name,
    async *values() {
      yield* direct;
      yield* within.entries().map(([inside, those]) =>
        folderOf(
          inside,
          those.map(({ way, file }) => ({ way: way.slice(1), file })),
        ),
      );
    },
    // No file of the app comes from it
    resolve: () => Promise.resolve(null),
  };
}

/** Nothing for a folder without a file: the browser does not even say its name. */
export function copiedFolder(files: readonly File[]): FolderHandle | undefined {
  const [first] = files;
  if (first === undefined) return undefined;
  const [name = ''] = first.webkitRelativePath.split('/');
  return folderOf(
    name,
    files.map((file) => ({ way: file.webkitRelativePath.split('/').slice(1, -1), file })),
  );
}
