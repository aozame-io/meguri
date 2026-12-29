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
  TextField,
} from '@najimu/ui/preact';

import { useEffect, useId, useState } from '#jsx';

import { saveAll } from './archive';
import type { Session } from './sessionState';
import { copied, renamed, type Entry, type Shelf } from './shelf';
import type { Words } from './words';

import s from './drawingList.module.css';

type Asked = { entry: Entry; to: 'rename' | 'drop' };
type EntryCardProps = {
  entry: Entry;
  words: Words;
  onOpen: () => void;
  onCopy: () => void;
  onAsk: (to: Asked['to']) => void;
};
function EntryCard({ entry, words, onOpen, onCopy, onAsk }: EntryCardProps) {
  const { name = words.untitled, used, picture, place, unsaved } = entry;
  return (
    <li className={s['card']}>
      <button type="button" className={s['open']} onClick={onOpen}>
        <span className={s['picture']}>
          {picture === undefined ? null : (
            <img src={`data:image/svg+xml,${encodeURIComponent(picture)}`} alt="" />
          )}
        </span>
        <span className={s['name']}>{name}</span>
      </button>
      <span className={s['about']}>
        <span>
          <RelativeTime date={used} />
          {place === undefined ? null : ` · ${unsaved ? words.unsavedFile : words.inFile}`}
        </span>
        <Menu label={words.more(name)} icon={<EllipsisIcon />} align="end">
          {place === undefined ? (
            <>
              <MenuItem title={words.rename} onClick={() => onAsk('rename')} />
              <MenuItem title={words.copy} onClick={onCopy} />
              <MenuSeparator />
            </>
          ) : null}
          <MenuItem
            title={place === undefined ? words.remove : words.forget}
            tone="danger"
            onClick={() => onAsk('drop')}
          />
        </Menu>
      </span>
    </li>
  );
}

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
        <Button type="submit" form={form} tone="primary">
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
};
/** All drawings that the app knows, each with a small picture: those that it keeps itself, and the files that were open. */
export function DrawingList({ entries, words, session, shelf }: DrawingListProps) {
  const [asked, setAsked] = useState<Asked | undefined>(undefined);
  const [isBusy, setIsBusy] = useState(false);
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
      await saveAll(shelf, words.untitled);
    } catch {
      session.say('notSaved');
    } finally {
      setIsBusy(false);
    }
  };
  if (entries.length === 0) {
    return (
      <div className={s['list']}>
        <Empty
          title={words.nothingYet}
          actions={
            <Button tone="primary" onClick={() => session.create()}>
              {words.create}
            </Button>
          }
        >
          {words.nothingYetText}
        </Empty>
      </div>
    );
  }
  const done = (): void => setAsked(undefined);
  const entry = asked?.entry;
  const isFile = entry?.place !== undefined;
  return (
    <div className={s['list']}>
      <ul className={s['cards']} aria-label={words.drawings}>
        {entries.map((one) => (
          <EntryCard
            key={one.id}
            entry={one}
            words={words}
            onOpen={() => session.resume(one.id)}
            onCopy={() => void change(one, () => copied(shelf, one, words.copyOf))}
            onAsk={(to) => setAsked({ entry: one, to })}
          />
        ))}
      </ul>
      {entries.some(({ place }) => place === undefined) ? (
        <div className={s['note']}>
          <p>{words.whereKept}</p>
          <Button busy={isBusy} onClick={() => void pack()}>
            {words.saveAll}
          </Button>
        </div>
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
          title={(isFile ? words.askForget : words.askRemove)(entry.name ?? words.untitled)}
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
