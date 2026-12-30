import type { Catalog, DiagramEditorProps } from 'meguri/preact';

import { useEffect, useRef, useState } from '#jsx';

import { catalogCopies } from './catalogCopies';

type Given = Required<Pick<DiagramEditorProps, 'catalogs' | 'onCatalogFiles' | 'onCatalogRemove'>>;
const copies = catalogCopies();

/** The catalogs from the reader's computer, as the editor takes them. */
export function useCatalogCopies(): Given {
  const [catalogs, setCatalogs] = useState<readonly Catalog[]>([]);
  const nowRef = useRef(catalogs);
  const change = (next: readonly Catalog[]): void => {
    nowRef.current = next;
    setCatalogs(next);
  };
  const without = (address: string): readonly Catalog[] =>
    nowRef.current.filter((one) => one.address !== address);
  useEffect(() => {
    const start = async (): Promise<void> => {
      const kept = await copies.all();
      // Nothing is said then: the whole app would be drawn once more, right at the start
      if (kept.length === 0) return;
      // One may have been taken in while they were read
      const taken = new Set(nowRef.current.map(({ address }) => address));
      change([...kept.filter(({ address }) => !taken.has(address)), ...nowRef.current]);
    };
    void start();
  }, []);
  return {
    catalogs,
    async onCatalogFiles(files) {
      const { catalog, isKept } = await copies.take(files, nowRef.current);
      change([...without(catalog.address), catalog]);
      return isKept ? undefined : 'notKept';
    },
    onCatalogRemove(address) {
      change(without(address));
      void copies.drop(address);
    },
  };
}
