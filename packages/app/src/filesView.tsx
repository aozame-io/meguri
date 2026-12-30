/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { FileIcon, FolderIcon } from '@najimu/icons/preact';
import { Button, Empty, Heading, Notice, Tree } from '@najimu/ui/preact';

import { useEffect, useRef, useState, type JSX } from '#jsx';

import { FileShown } from './fileShown';
import { filesWords } from './filesWords';
import type { FileHandle } from './platform';
import { seenIn, type Seen } from './seen';
import type { Session } from './sessionState';
import { useFiles, type FileItem } from './useFiles';
import type { Folders } from './useFolder';
import type { Language } from './words';

import s from './files.module.css';

export type FilesViewProps = {
  language: Language;
  session: Session;
  /** A file by itself. Else those of the folder are shown. */
  alone: File | undefined;
  folder: Folders['folder'];
};

type Drawn = { id: string; title: string; icon: JSX.Element; children?: readonly Drawn[] };
const withIcon = ({ isFolder, children, ...item }: FileItem): Drawn => ({
  ...item,
  icon: isFolder ? <FolderIcon /> : <FileIcon />,
  ...(children && { children: children.map(withIcon) }),
});

/** What is in the file, once it is read. `failed` when it cannot be. */
function useSeen(
  alone: File | undefined,
  handle: FileHandle | undefined,
  path: string,
): Seen | 'failed' | undefined {
  const [seen, setSeen] = useState<{ of: string; is: Seen | 'failed' } | undefined>(undefined);
  /** The state of the file that is shown: it is only read again when it has changed. */
  const stampRef = useRef('');
  useEffect(() => {
    let isOver = false;
    const show = (next: { of: string; is: Seen | 'failed' }, stamp: string): void => {
      // The reader may have chosen another one by now
      if (isOver) return;
      stampRef.current = stamp;
      setSeen(next);
    };
    const read = async (): Promise<void> => {
      try {
        const file = alone ?? (await handle?.getFile());
        if (file === undefined) return;
        const stamp = [path, file.lastModified, file.size].join('|');
        if (stamp === stampRef.current) return;
        const is = await seenIn(file);
        show({ of: path, is }, stamp);
      } catch {
        show({ of: path, is: 'failed' }, '');
      }
    };
    void read();
    const again = (): void => void read();
    addEventListener('focus', again);
    return () => {
      isOver = true;
      removeEventListener('focus', again);
    };
    // oxlint-disable-next-line react/exhaustive-deps -- the folder is read again and again, and gives another handle for the same file
  }, [alone, path]);
  return seen?.of === path ? seen.is : undefined;
}

/** The files of a folder beside the one that is chosen, over the drawing. They are only looked at: a drawing is opened to change it. */
export function FilesView({ language, session, alone, folder }: FilesViewProps) {
  const words = filesWords[language];
  const backRef = useRef<HTMLButtonElement>(null);
  const files = useFiles(alone === undefined ? folder?.handle : undefined, words.folderNotRead);
  const { chosen } = files;
  const seen = useSeen(alone, chosen?.handle, alone?.name ?? chosen?.path ?? '');
  useEffect(() => backRef.current?.focus(), []);
  const edit = (): void => {
    if (chosen === undefined) return;
    const known = folder?.known.get(chosen.path);
    // What goes wrong is told below this view
    session.lay(undefined);
    if (known === undefined) session.launch(chosen.handle);
    else session.resume(known.id);
  };
  const isDrawing = seen !== undefined && seen !== 'failed' && seen.kind === 'drawing';
  return (
    <section className={s['files']} aria-label={words.files}>
      <header className={s['head']}>
        <Button ref={backRef} size="s" onClick={() => session.lay(undefined)}>
          {words.back}
        </Button>
        <Heading level={1} className={s['title']}>
          {alone?.name ?? chosen?.path ?? folder?.name ?? ''}
        </Heading>
        {isDrawing && alone === undefined ? (
          <Button size="s" emphasis="strong" onClick={edit}>
            {words.edit}
          </Button>
        ) : null}
      </header>
      <div className={s['body']}>
        {alone === undefined ? (
          <nav className={s['list']} aria-label={folder?.name ?? words.files}>
            {files.hasFailed ? (
              <p className={s['about']}>{words.folderNotRead}</p>
            ) : (
              <Tree
                label={folder?.name ?? words.files}
                items={(files.items ?? []).map(withIcon)}
                loading={files.items === undefined}
                expanded={files.expanded}
                onExpand={files.expand}
                selected={chosen?.path}
                onSelect={files.choose}
                empty={words.emptyFolder}
              />
            )}
          </nav>
        ) : null}
        <div className={s['shown']}>
          {seen === 'failed' ? (
            <Notice tone="danger" alert>
              {words.notRead}
            </Notice>
          ) : null}
          {alone === undefined && chosen === undefined ? (
            <div className={s['none']}>
              <Empty title={words.choose}>{words.chooseText}</Empty>
            </div>
          ) : null}
          {seen === undefined || seen === 'failed' ? null : (
            <FileShown key={`${seen.kind} ${chosen?.path ?? ''}`} seen={seen} words={words} />
          )}
        </div>
      </div>
    </section>
  );
}
