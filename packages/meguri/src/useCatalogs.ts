import {
  type Catalog,
  CatalogError,
  type CatalogProblem,
  openCatalog,
  type Screens,
  type Stage,
} from '@meguri-dev/core';
import { catalogAddress, copyName } from '@meguri-dev/core/internal';

import { useEffect, useRef, useState } from '#jsx';

import type { DiagramEditorProps } from './diagramEditorProps';

type Reading = 'opening' | CatalogProblem | Catalog;
/** A catalog of the reader, by its address. */
export type OpenedCatalog = { readonly address: string; readonly reading: Reading };
export type Catalogs = {
  /** Those of the app, and those of the reader that have been read. */
  readonly all: readonly Catalog[];
  /** Those of the reader. `undefined` when the app does not let them open any. */
  readonly opened: readonly OpenedCatalog[] | undefined;
  /** What the shapes show; `undefined` when the app has neither screens nor catalogs. */
  readonly screens: Screens | undefined;
  /** `false` when that is no address. */
  readonly open: (address: string) => boolean;
  readonly close: (address: string) => void;
  /** Takes one from this computer. `undefined` when the app has no place for it. */
  readonly take: DiagramEditorProps['onCatalogFiles'];
};
type Given = Pick<
  DiagramEditorProps,
  | 'screens'
  | 'catalogs'
  | 'catalogUrls'
  | 'defaultCatalogUrls'
  | 'onCatalogUrlsChange'
  | 'onCatalogFiles'
  | 'onCatalogRemove'
>;

const NONE: readonly Catalog[] = [];
/** The catalogs of the app and of the reader. Only an address that one of them gave is ever loaded, none that is in a file. */
export function useCatalogs(stage: Stage | undefined, props: Given): Catalogs {
  const { catalogs = NONE, catalogUrls, defaultCatalogUrls, onCatalogUrlsChange } = props;
  const [kept, setKept] = useState<readonly string[]>(defaultCatalogUrls ?? []);
  const [read, setRead] = useState<ReadonlyMap<string, Reading>>(new Map());
  // What was asked for: an effect may run twice
  const askedRef = useRef(new Set<string>());
  const addresses = [...new Set((catalogUrls ?? kept).flatMap((url) => catalogAddress(url) ?? []))];
  const wanted = addresses.join(' ');
  const load = async (address: string): Promise<void> => {
    if (askedRef.current.has(address)) return;
    askedRef.current.add(address);
    const put = (reading: Reading): void => {
      setRead((before: ReadonlyMap<string, Reading>) => new Map(before).set(address, reading));
    };
    put('opening');
    try {
      put(await openCatalog(address));
    } catch (error) {
      // The next time it is opened it is asked for again
      askedRef.current.delete(address);
      put(error instanceof CatalogError ? error.problem : 'unreachable');
    }
  };
  useEffect(() => {
    wanted
      .split(' ')
      .filter((address) => address !== '')
      .forEach((address) => {
        void load(address);
      });
  }, [wanted]);
  const opened = addresses.map((address) => ({
    address,
    reading: read.get(address) ?? ('opening' as const),
  }));
  const taken = new Set(catalogs.map(({ address }) => address));
  const all = [
    ...catalogs,
    ...opened.flatMap(({ address, reading }) =>
      typeof reading === 'string' || taken.has(address) ? [] : [reading],
    ),
  ];
  const screens: Screens = (name, ask) => {
    const { catalog = '' } = ask;
    const frame = all.find(({ address }) => address === catalog)?.show(name, ask.props);
    if (frame !== undefined) ask.follow(frame.set);
    // A shape that names a catalog gets nothing from elsewhere
    return frame === undefined && catalog === '' ? props.screens?.(name, ask) : frame?.element;
  };
  const shown = all.map(({ address }) => address).join(' ');
  const beforeRef = useRef<readonly Catalog[]>(NONE);
  useEffect(() => {
    stage?.renewScreens();
  }, [stage, shown]);
  useEffect(() => {
    // The same catalog again, as it is after another build
    const before = beforeRef.current;
    beforeRef.current = catalogs;
    catalogs
      .filter((one) => before.some((old) => old !== one && old.address === one.address))
      .forEach(({ address }) => stage?.renewScreens(address));
  }, [stage, catalogs]);
  const change = (next: readonly string[]): void => {
    setKept(next);
    onCatalogUrlsChange?.(next);
  };
  const mayOpen = (catalogUrls ?? defaultCatalogUrls) !== undefined;
  const hasScreens = mayOpen || (props.screens ?? props.catalogs) !== undefined;
  return {
    all,
    opened: mayOpen ? opened : undefined,
    screens: hasScreens ? screens : undefined,
    open(text) {
      const address = catalogAddress(text);
      if (address === undefined) return false;
      if (taken.has(address)) return true;
      // Once more, when it could not be read before
      if (addresses.includes(address)) void load(address);
      else change([...addresses, address]);
      return true;
    },
    take: props.onCatalogFiles,
    close(address) {
      if (copyName(address) !== undefined) {
        props.onCatalogRemove?.(address);
        return;
      }
      askedRef.current.delete(address);
      change(addresses.filter((one) => one !== address));
    },
  };
}
