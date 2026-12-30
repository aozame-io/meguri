/** Catalogs of components from the reader's computer. The app has a copy of their files, so they are there without a network. */
import { copyOf, openCopy, type Catalog, type CatalogCopy, type CatalogFiles } from 'meguri/preact';

import { openStore, type Store } from './store';

const isCopy = (found: unknown): found is CatalogCopy =>
  typeof found === 'object' &&
  found !== null &&
  'address' in found &&
  'name' in found &&
  'files' in found &&
  found.files instanceof Map;

const storiesOf = ({ parts }: Catalog): string[] =>
  parts.flatMap(({ stories }) => stories.map(({ id }) => id));
/** The same one, as another build has left it. Two may have the same name, such as that of a folder. */
const isSame = (one: Catalog, other: Catalog): boolean => {
  const known = new Set(storiesOf(one));
  return known.size === 0 || storiesOf(other).some((id) => known.has(id));
};

export type CatalogCopies = {
  readonly all: () => Promise<readonly Catalog[]>;
  /** Opens the catalog in the files, in the place of the same one from before. Fails when there is none. */
  readonly take: (
    files: CatalogFiles,
    open: readonly Catalog[],
  ) => Promise<{ catalog: Catalog; isKept: boolean }>;
  readonly drop: (address: string) => Promise<void>;
};
export function catalogCopies(
  store: Store = openStore('meguri.catalogCopies', 'copies'),
): CatalogCopies {
  return {
    async all() {
      try {
        const keys = await store.keys();
        const found = await Promise.all(
          keys.map(async (key) => {
            const copy = await store.read(key);
            return isCopy(copy) ? openCopy(copy).catch(() => undefined) : undefined;
          }),
        );
        return found.filter((one) => one !== undefined);
      } catch {
        return [];
      }
    },
    async take(files, open) {
      const first = await copyOf(files);
      const opened = await openCopy(first);
      const named = (copy: CatalogCopy, count: number): CatalogCopy => {
        const next =
          count === 1
            ? copy
            : {
                ...copy,
                name: `${first.name} ${String(count)}`,
                address: `${first.address}%20${String(count)}`,
              };
        const before = open.find(({ address }) => address === next.address);
        return before === undefined || isSame(before, opened) ? next : named(copy, count + 1);
      };
      const copy = named(first, 1);
      const catalog = await openCopy(copy);
      try {
        await store.write(new Map([[copy.address, copy]]));
        return { catalog, isKept: true };
      } catch {
        return { catalog, isKept: false };
      }
    },
    async drop(address) {
      try {
        await store.write(new Map([[address, undefined]]));
      } catch {
        // It was not kept
      }
    },
  };
}
