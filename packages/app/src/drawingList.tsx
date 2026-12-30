/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { EllipsisIcon } from '@najimu/icons/preact';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogActions,
  Empty,
  FormField,
  Menu,
  MenuItem,
  MenuSeparator,
  RelativeTime,
  SearchField,
  TextField,
} from '@najimu/ui/preact';

import { useEffect, useId, useState } from '#jsx';

import { Card } from './card';
import { canPickFolder } from './disk';
import { FolderPart } from './folderPart';
import { firstIn, isFound } from './seek';
import type { Over, Session } from './sessionState';
import { copied, renamed, type Entry, type Shelf } from './shelf';
import type { Folders } from './useFolder';
import type { Words } from './words';

import s from './drawingList.module.css';

/** Several without a name are told apart by what is written in them. */
function calledBy({ name, picture }: Entry, words: Words): string {
  const first = name === undefined ? firstIn(picture) : undefined;
  return name ?? (first === undefined ? words.untitled : words.untitledWith(first));
}

type Asked = { entry: Entry; to: 'rename' | 'drop' };
type EntryCardProps = {
  entry: Entry;
  words: Words;
  /** Also with something over it. */
  onOpen: (over?: Over) => void;
  onCopy: () => void;
  onAsk: (to: Asked['to']) => void;
};
function EntryCard({ entry, words, onOpen, onCopy, onAsk }: EntryCardProps) {
  const { used, picture, place, unsaved } = entry;
  const name = calledBy(entry, words);
  return (
    <Card name={name} picture={picture} onOpen={() => onOpen()}>
      <span>
        <RelativeTime date={used} />
        {place === undefined ? null : ` · ${unsaved ? words.unsavedFile : words.inFile}`}
      </span>
      <Menu label={words.more(name)} icon={<EllipsisIcon />} align="end">
        {place === undefined ? (
          <>
            <MenuItem title={words.rename} onClick={() => onAsk('rename')} />
            <MenuItem title={words.copy} onClick={onCopy} />
          </>
        ) : null}
        <MenuItem title={words.history} onClick={() => onOpen('history')} />
        <MenuItem title={words.link} onClick={() => onOpen('link')} />
        <MenuSeparator />
        <MenuItem
          title={place === undefined ? words.remove : words.forget}
          tone="danger"
          onClick={() => onAsk('drop')}
        />
      </Menu>
    </Card>
  );
}

/** With fewer they are all seen at once. */
const FEW = 6;

type RenameProps = { name: string; words: Words; onDone: (name: string | undefined) => void };
function Rename({ name, words, onDone }: RenameProps) {
  const [typed, setTyped] = useState(name);
  const form = useId();
  return (
    <Dialog open title={words.rename} onClose={() => onDone(undefined)}>
      <form
        id={form}
        onSubmit={(event: { preventDefault: () => void }) => {
          event.preventDefault();
          onDone(typed);
        }}
      >
        <FormField label={words.name}>
          {(control) => (
            <TextField
              {...control}
              value={typed}
              onInput={(event: { currentTarget: HTMLInputElement }) =>
                setTyped(event.currentTarget.value)
              }
            />
          )}
        </FormField>
      </form>
      <DialogActions>
        <Button onClick={() => onDone(undefined)}>{words.cancel}</Button>
        <Button type="submit" form={form} emphasis="strong">
          {words.rename}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export type DrawingListProps = {
  entries: readonly Entry[];
  words: Words;
  session: Session;
  shelf: Shelf;
  ofFolder: Folders;
};
/** All drawings that the app knows, each with a small picture: those that it keeps itself, and the files that were open. */
export function DrawingList({ entries, words, session, shelf, ofFolder }: DrawingListProps) {
  const [asked, setAsked] = useState<Asked | undefined>(undefined);
  const [isBusy, setIsBusy] = useState(false);
  const [typed, setTyped] = useState('');
  useEffect(() => {
    // Another window may have changed it
    const look = (): void => void session.refresh();
    addEventListener('focus', look);
    return () => removeEventListener('focus', look);
  }, [session]);
  /** Changes what no other window has open. */
  const change = async (entry: Entry, work: () => Promise<unknown>): Promise<void> => {
    const letGo = await shelf.hold(entry.id);
    if (letGo === undefined) session.say('elsewhere');
    else {
      try {
        await work();
      } catch {
        session.say('notSaved');
      } finally {
        letGo();
      }
    }
    await session.refresh();
  };
  const pack = async (): Promise<void> => {
    setIsBusy(true);
    try {
      const { saveAll } = await import('./archive');
      await saveAll(shelf, words.untitled);
    } catch {
      session.say('notSaved');
    } finally {
      setIsBusy(false);
    }
  };
  // A file of the folder is shown there
  const inFolder = new Set(ofFolder.folder?.known.values());
  const apart = entries.filter((one) => !inFolder.has(one));
  const canSeek = apart.length + (ofFolder.folder?.files?.length ?? 0) > FEW;
  // What was typed does not count while there is no field to see it in
  const sought = canSeek ? typed : '';
  const shown = apart.filter(({ name = words.untitled, picture }) =>
    isFound(sought, name, picture),
  );
  const files = ofFolder.folder?.files?.filter(({ path, picture }) =>
    isFound(sought, path, ofFolder.folder?.known.get(path)?.picture ?? picture),
  );
  const done = (): void => setAsked(undefined);
  const entry = asked?.entry;
  const isFile = entry?.place !== undefined;
  return (
    <div className={s['list']}>
      {entries.length === 0 && ofFolder.folder === undefined ? (
        <Empty
          title={words.nothingYet}
          actions={
            <Button emphasis="strong" onClick={() => session.create()}>
              {words.create}
            </Button>
          }
        >
          {words.nothingYetText}
        </Empty>
      ) : null}
      {canSeek ? (
        <div className={s['seek']}>
          <SearchField
            aria-label={words.seek}
            placeholder={words.seek}
            value={typed}
            onInput={(event: { currentTarget: HTMLInputElement }) =>
              setTyped(event.currentTarget.value)
            }
          />
        </div>
      ) : null}
      {canSeek && shown.length === 0 && (files ?? []).length === 0 ? (
        <p className={s['hint']} role="status">
          {words.notFound}
        </p>
      ) : null}
      {shown.length === 0 ? null : (
        <ul className={s['cards']} aria-label={words.drawings}>
          {shown.map((one) => (
            <EntryCard
              key={one.id}
              entry={one}
              words={words}
              onOpen={(over) => session.resume(one.id, over)}
              onCopy={() => void change(one, () => copied(shelf, one, words.copyOf))}
              onAsk={(to) => setAsked({ entry: one, to })}
            />
          ))}
        </ul>
      )}
      {entries.some(({ place }) => place === undefined) ? (
        <div className={s['note']}>
          <p>{words.whereKept}</p>
          <Button size="s" busy={isBusy} onClick={() => void pack()}>
            {words.saveAll}
          </Button>
        </div>
      ) : null}
      {canPickFolder() ? (
        <FolderPart of={ofFolder} files={files} words={words} session={session} />
      ) : null}
      {asked?.to === 'rename' && entry !== undefined ? (
        <Rename
          name={entry.name ?? ''}
          words={words}
          onDone={(name) => {
            done();
            if (name !== undefined) void change(entry, () => renamed(shelf, entry, name));
          }}
        />
      ) : null}
      {asked?.to === 'drop' && entry !== undefined ? (
        <ConfirmDialog
          open
          title={(isFile ? words.askForget : words.askRemove)(calledBy(entry, words))}
          description={
            isFile ? (entry.unsaved ? words.forgetUnsaved : words.forgetText) : words.removeText
          }
          confirmLabel={isFile ? words.forget : words.remove}
          cancelLabel={words.cancel}
          tone="danger"
          onConfirm={() => void change(entry, () => shelf.drop(entry.id))}
          onClose={done}
        />
      ) : null}
    </div>
  );
}
