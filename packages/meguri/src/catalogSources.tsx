/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { DiagramError, type CatalogFiles } from '@meguri-dev/core';
import { filesInZip } from '@meguri-dev/core/internal';

import { PlusIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Button, TextField, ToolButton } from '#najimu-ui';

import type { CatalogCopyProblem } from './diagramEditorProps';
import type { KeyEvent } from './events';
import { FilePick } from './filePick';
import { askFile } from './save';
import type { Catalogs } from './useCatalogs';
import type { DiagramWords } from './words';

import s from './palette.module.css';

/** Parts to try it with, for somebody who has no catalog yet: Najimu, whose catalog is made with Soroe. Its stories need no storage, which they do not get beside an editor of the same origin. */
const SAMPLE = 'https://aozame-io.github.io/najimu/catalog/';

/** The field for the address of another catalog. */
function AddressField({ words, open }: { words: DiagramWords } & Pick<Catalogs, 'open'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [isRefused, setIsRefused] = useState(false);
  const enter = (): void => {
    const field = ref.current?.querySelector('input') ?? null;
    if (field === null) return;
    const isOpen = open(field.value);
    setIsRefused(!isOpen);
    if (isOpen) field.value = '';
  };
  return (
    <>
      <div ref={ref} className={s['address']}>
        <TextField
          type="url"
          aria-label={words.catalogAddress}
          placeholder={words.catalogAddress}
          invalid={isRefused}
          onInput={() => setIsRefused(false)}
          onKeyDown={(event: KeyEvent) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            enter();
          }}
        />
        <ToolButton icon={<PlusIcon />} label={words.addCatalog} onClick={enter} />
      </div>
      <p className={s['nothing']} role="status">
        {isRefused ? words.catalogProblems.address : ''}
      </p>
    </>
  );
}

const chosen = (files: readonly File[]): CatalogFiles =>
  new Map(files.map((file) => [file.webkitRelativePath || file.name, file]));
/** The name of the archive stands for that of the folder that was packed. */
async function unpacked(archive: File): Promise<CatalogFiles> {
  const folder = archive.name.replace(/\.zip$/iu, '');
  return new Map(
    Array.from(await filesInZip(archive), ([path, file]) => [`${folder}/${path}`, file] as const),
  );
}

type Taking = { words: DiagramWords; take: NonNullable<Catalogs['take']> };
/** Takes a catalog from this computer. Not every browser of a phone lets a folder be chosen, so there is the archive too. */
function CopyButtons({ words, take }: Taking) {
  const folderRef = useRef<HTMLInputElement>(null);
  const archiveRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'taking' | CatalogCopyProblem | undefined>(undefined);
  const start = async (read: () => Promise<CatalogFiles>): Promise<void> => {
    setState('taking');
    try {
      setState(await take(await read()));
    } catch (error) {
      setState(error instanceof DiagramError && error.isTooLarge ? 'tooLarge' : 'noCatalog');
    }
  };
  return (
    <>
      <div className={s['sources']} role="group" aria-label={words.catalogHere}>
        <Button size="s" onClick={() => askFile(folderRef.current)}>
          {words.catalogFolder}
        </Button>
        <Button size="s" onClick={() => askFile(archiveRef.current)}>
          {words.catalogArchive}
        </Button>
      </div>
      <p className={s['nothing']} role="status">
        {state === undefined ? '' : words.copyStates[state]}
      </p>
      <FilePick
        inputRef={folderRef}
        isFolder
        onFiles={(files) => {
          if (files.length > 0) void start(() => Promise.resolve(chosen(files)));
        }}
      />
      <FilePick
        inputRef={archiveRef}
        accept=".zip,application/zip"
        onFiles={([archive]) => {
          if (archive !== undefined) void start(() => unpacked(archive));
        }}
      />
    </>
  );
}

type CatalogSourcesProps = {
  words: DiagramWords;
  open: Catalogs['open'] | undefined;
  take: Catalogs['take'];
  /** There is no catalog yet. */
  isFirst: boolean;
};
/** The two ways to a catalog: one on the web by its address, and one that this computer has. */
export function CatalogSources({ words, open, take, isFirst }: CatalogSourcesProps) {
  return (
    <>
      {open === undefined ? null : <AddressField words={words} open={open} />}
      {take === undefined ? null : <CopyButtons words={words} take={take} />}
      {isFirst && open !== undefined ? (
        <Button
          size="s"
          emphasis="quiet"
          onClick={() => {
            open(SAMPLE);
          }}
        >
          {words.sampleCatalog}
        </Button>
      ) : null}
    </>
  );
}
