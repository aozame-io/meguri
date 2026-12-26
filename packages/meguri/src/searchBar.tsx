/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import { found, isComposing } from '@meguri-dev/core/internal';

import { ArrowDownIcon, ArrowUpIcon, CloseIcon, PencilIcon } from '#icons';
import { useEffect, useLayoutEffect, useRef, useState } from '#jsx';
import { Button, SearchField, TextField, ToolButton } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

export type SearchBarProps = {
  /** Another number puts the focus into the field. */
  asked: number;
  stage: Stage;
  words: DiagramWords;
  onClose: () => void;
};

/** Finds texts of the drawing, and goes from one to the next. */
export function SearchBar({ asked, stage, words, onClose }: SearchBarProps) {
  const [wanted, setWanted] = useState('');
  const [at, setAt] = useState(0);
  const [replacing, setReplacing] = useState(false);
  const [other, setOther] = useState('');
  // How many texts were changed last, until something else is looked for
  const [changed, setChanged] = useState<number | undefined>(undefined);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const field = ref.current?.querySelector('input');
    field?.focus();
    field?.select();
  }, [asked]);
  const { editor, commands } = stage;
  const all = found(editor.diagram(), wanted);
  // An edit may have taken some away
  const now = Math.min(at, Math.max(0, all.length - 1));
  const go = (list: typeof all, to: number): void => {
    const next = list[to];
    setAt(to);
    if (next === undefined) return;
    if (next.page !== editor.page().id) editor.showPage(next.page);
    editor.select([next.id]);
    commands.show();
  };
  const step = (by: 1 | -1): void => {
    if (all.length > 0) go(all, (now + by + all.length) % all.length);
  };
  /** Changes the text that is shown, and goes to the one after it. */
  const replace = (): void => {
    const one = all[now];
    if (one === undefined || commands.replaceIn(one, wanted, other) === 0) {
      step(1);
      return;
    }
    // The new words may have the old ones in them
    const next = found(editor.diagram(), wanted);
    const isStill = next.some(({ page, id }) => page === one.page && id === one.id);
    go(next, next.length === 0 ? 0 : (now + (isStill ? 1 : 0)) % next.length);
  };
  const press = (event: KeyboardEvent): void => {
    if (isComposing(event)) return;
    if (event.key === 'Enter') step(event.shiftKey ? -1 : 1);
    else if (event.key === 'Escape') onClose();
    else return;
    event.preventDefault();
  };
  // One listener for all of the time: hono/jsx leaves a gap between taking one off and putting the next one on
  const pressRef = useRef(press);
  // Before the next frame: Enter right after a letter would else go on in the list from before it
  useLayoutEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    const field = ref.current?.querySelector('input');
    const listen = (event: KeyboardEvent): void => pressRef.current(event);
    field?.addEventListener('keydown', listen);
    return () => {
      field?.removeEventListener('keydown', listen);
    };
  }, []);
  return (
    <div ref={ref} className={s['search']} role="search">
      <div className={s['search-row']}>
        <SearchField
          className={s['search-field']}
          aria-label={words.search}
          onInput={(event: FieldEvent) => {
            const next = valueOf(event);
            setWanted(next);
            setChanged(undefined);
            go(found(editor.diagram(), next), 0);
          }}
        />
        <span className={s['search-count']} role="status">
          {changed === undefined
            ? wanted.trim() === ''
              ? ''
              : words.found(all.length === 0 ? 0 : now + 1, all.length)
            : words.replaced(changed)}
        </span>
        <span className={s['search-steps']}>
          <ToolButton
            icon={<ArrowUpIcon />}
            label={words.previous}
            disabled={all.length === 0}
            onClick={() => step(-1)}
          />
          <ToolButton
            icon={<ArrowDownIcon />}
            label={words.next}
            disabled={all.length === 0}
            onClick={() => step(1)}
          />
          {editor.state().fixed ? null : (
            <ToolButton
              icon={<PencilIcon />}
              label={words.replaceMode}
              pressed={replacing}
              onClick={() => setReplacing(!replacing)}
            />
          )}
          <ToolButton icon={<CloseIcon />} label={words.closeSearch} onClick={onClose} />
        </span>
      </div>
      {replacing && !editor.state().fixed ? (
        <div className={s['search-row']}>
          <TextField
            className={s['search-by']}
            aria-label={words.replaceBy}
            placeholder={words.replaceBy}
            value={other}
            onInput={(event: FieldEvent) => setOther(valueOf(event))}
          />
          <Button disabled={all.length === 0} onClick={replace}>
            {words.replaceOne}
          </Button>
          <Button
            disabled={all.length === 0}
            onClick={() => setChanged(commands.replaceAll(wanted, other))}
          >
            {words.replaceEvery}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
