/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { FileIcon, FolderIcon } from '@najimu/icons/preact';
import { Button, Empty, Heading, Notice, Tree } from '@najimu/ui/preact';

import { useEffect, useRef, useState, type JSX } from '#jsx';

import type { Drafts } from './drafts';
import { FileShown } from './fileShown';
import { filesWords } from './filesWords';
import type { FileHandle } from './platform';
import { Question } from './question';
import { seenIn, type Seen } from './seen';
import type { Session } from './sessionState';
import { useDrafts } from './useDrafts';
import { useFiles, type FileItem } from './useFiles';
import type { Folders } from './useFolder';
import type { Language, Words } from './words';

import s from './files.module.css';

export type FilesViewProps = {
  language: Language;
  /** The words of the app. */
  words: Words;
  session: Session;
  /** A file by itself. Else those of the folder are shown. */
  alone: File | undefined;
  folder: Folders['folder'];
};

type Drawn = { id: string; title: string; icon: JSX.Element; children?: readonly Drawn[] };
/** A dot marks what is not saved. */
const withIcon = ({ isFolder, children, ...item }: FileItem, drafts: Drafts): Drawn => ({
  ...item,
  title: drafts.has(item.id) ? `${item.title} •` : item.title,
  icon: isFolder ? <FolderIcon /> : <FileIcon />,
  ...(children && { children: children.map((one) => withIcon(one, drafts)) }),
});

/** What is in the file, once it is read. `failed` when it cannot be. */
function useSeen(
  alone: File | undefined,
  handle: FileHandle | undefined,
  path: string,
): { seen: Seen | 'failed' | undefined; look: () => Promise<void> } {
  const [seen, setSeen] = useState<{ of: string; is: Seen | 'failed' } | undefined>(undefined);
  /** The state of the file that is shown: it is only read again when it has changed. */
  const stampRef = useRef('');
  const lookRef = useRef<(() => Promise<void>) | undefined>(undefined);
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
    lookRef.current = read;
    void read();
    const again = (): void => void read();
    addEventListener('focus', again);
    return () => {
      isOver = true;
      removeEventListener('focus', again);
    };
    // oxlint-disable-next-line react/exhaustive-deps -- the folder is read again and again, and gives another handle for the same file
  }, [alone, path]);
  return {
    seen: seen?.of === path ? seen.is : undefined,
    look: async () => {
      await lookRef.current?.();
    },
  };
}

/** The files of a folder beside the one that is chosen, over the drawing. A text is changed here, and a drawing is opened to change it. */
export function FilesView({ language, words: ofApp, session, alone, folder }: FilesViewProps) {
  const words = filesWords[language];
  const backRef = useRef<HTMLButtonElement>(null);
  const files = useFiles(alone === undefined ? folder?.handle : undefined, words.folderNotRead);
  const { chosen } = files;
  const { seen, look } = useSeen(alone, chosen?.handle, alone?.name ?? chosen?.path ?? '');
  const editing = useDrafts(alone === undefined ? folder?.handle : undefined, look);
  const { drafts, problem } = editing;
  /** What the reader wants to do that ends this view, while they are asked about the drafts. */
  const [leaving, setLeaving] = useState<{ go: () => void } | undefined>(undefined);
  const leave = (go: () => void): void => {
    if (drafts.size === 0) go();
    else setLeaving({ go });
  };
  const path = chosen?.path ?? '';
  useEffect(() => backRef.current?.focus(), []);
  useEffect(() => {
    const save = (event: KeyboardEvent): void => {
      const isSave = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's';
      if (!isSave || event.altKey || event.shiftKey) return;
      event.preventDefault();
      void editing.save(path);
    };
    addEventListener('keydown', save);
    return () => removeEventListener('keydown', save);
  });
  const edit = (): void => {
    if (chosen === undefined) return;
    const known = folder?.known.get(chosen.path);
    // What goes wrong is told below this view
    session.lay(undefined);
    if (known === undefined) session.launch(chosen.handle);
    else session.resume(known.id);
  };
  const saveAndLeave = async (go: () => void): Promise<void> => {
    setLeaving(undefined);
    if (await editing.saveAll()) go();
  };
  const isText = seen !== undefined && seen !== 'failed' && seen.kind === 'text';
  const type =
    chosen === undefined || chosen.handle.isCopy === true || !isText
      ? undefined
      : (typed: string): void => {
          const { text, file } = seen;
          editing.type(path, typed, { handle: chosen.handle, changed: file.lastModified, text });
        };
  const isDrawing = seen !== undefined && seen !== 'failed' && seen.kind === 'drawing';
  return (
    <section className={s['files']} aria-label={words.files}>
      <header className={s['head']}>
        <Button ref={backRef} size="s" onClick={() => leave(() => session.lay(undefined))}>
          {words.back}
        </Button>
        <Heading level={1} className={s['title']}>
          {alone?.name ?? chosen?.path ?? folder?.name ?? ''}
        </Heading>
        {isDrawing && alone === undefined ? (
          <Button size="s" emphasis="strong" onClick={() => leave(edit)}>
            {words.edit}
          </Button>
        ) : null}
        {drafts.has(path) ? (
          <Button size="s" emphasis="strong" onClick={() => void editing.save(path)}>
            {ofApp.save}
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
                items={(files.items ?? []).map((item) => withIcon(item, drafts))}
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
          {problem?.is === 'notSaved' ? (
            <Notice tone="danger" alert onClose={editing.dismiss}>
              {`${problem.path}: ${words.notSaved}`}
            </Notice>
          ) : null}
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
            <FileShown
              key={`${seen.kind} ${path}`}
              seen={seen}
              words={words}
              typed={drafts.get(path)?.typed}
              onType={type}
            />
          )}
        </div>
      </div>
      {leaving === undefined ? null : (
        <Question
          of={ofApp.discard}
          cancel={ofApp.cancel}
          onCancel={() => setLeaving(undefined)}
          onYes={() => {
            editing.dropAll();
            leaving.go();
          }}
          instead={ofApp.save}
          onInstead={() => void saveAndLeave(leaving.go)}
        />
      )}
      {problem?.is === 'changed' ? (
        <Question
          of={ofApp.overwrite}
          cancel={ofApp.cancel}
          onCancel={editing.dismiss}
          onYes={() => void editing.save(problem.path, true)}
        />
      ) : null}
    </section>
  );
}
