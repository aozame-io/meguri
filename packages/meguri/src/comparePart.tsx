/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';
import type { Change, RowChange } from '@meguri-dev/core/internal';

import { useRef, useState } from '#jsx';
import { Button, Heading, Muted, Notice, RowButton } from '#najimu-ui';

import { cx } from './cx';
import { calledOf } from './describe';
import { OPENED, openedFile, type Failure } from './downloads';
import { FilePick } from './filePick';
import { askFile } from './save';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type CompareProps = { editor: Editor; commands: Commands; words: DiagramWords };

/** More of them nobody reads one by one. */
const MOST = 100;

/** What is not as it was in an earlier file of the drawing, or in the one that is given. */
export function ComparePart({
  editor,
  commands,
  words,
  isGiven = false,
}: CompareProps & { isGiven?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState<Failure | undefined>(undefined);
  const changes = commands.changes();
  const take = async ([file]: readonly File[]): Promise<void> => {
    if (file === undefined) return;
    const earlier = await openedFile(file);
    setFailed(typeof earlier === 'string' ? earlier : undefined);
    if (typeof earlier !== 'string') commands.compareWith(earlier);
  };
  return (
    <section className={s['part']} aria-label={words.compare}>
      <Heading level={3} className={s['title']}>
        {words.compare}
      </Heading>
      {changes === undefined ? (
        <Muted>{words.compareHint}</Muted>
      ) : (
        <Changes changes={changes} editor={editor} commands={commands} words={words} />
      )}
      {failed === undefined ? null : (
        <Notice tone="danger" alert onClose={() => setFailed(undefined)}>
          {words[failed]}
        </Notice>
      )}
      {isGiven ? null : (
        <>
          <div className={s['tools']}>
            <Button size="s" onClick={() => askFile(ref.current)}>
              {words.compareWith}
            </Button>
            {changes === undefined ? null : (
              <Button size="s" emphasis="quiet" onClick={() => commands.compareWith(undefined)}>
                {words.endCompare}
              </Button>
            )}
          </div>
          <FilePick inputRef={ref} accept={OPENED} onFiles={(files) => void take(files)} />
        </>
      )}
    </section>
  );
}

function Changes({
  changes,
  editor,
  commands,
  words,
}: CompareProps & { changes: readonly Change[] }) {
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const countRef = useRef<HTMLSpanElement>(null);
  if (changes.length === 0) return <Muted>{words.noChanges}</Muted>;
  const [only, second] = editor.selection();
  /** What is gone cannot be chosen on the drawing, so the list knows which one it is. */
  const isPicked = ({ page, id, kind }: Change): boolean =>
    kind === 'gone'
      ? only === undefined && picked === `${page} ${id}`
      : only === id && second === undefined && page === editor.page().id;
  const css = only === undefined || second !== undefined ? undefined : commands.cssChanges(only);
  return (
    <>
      <span ref={countRef} role="status" tabIndex={-1}>
        <Muted>{words.changeCount(changes.length)}</Muted>
      </span>
      <ul className={s['problems']}>
        {changes.slice(0, MOST).map((change) => (
          <li key={`${change.page} ${change.id}`} className={s['change']}>
            <OneChange
              change={change}
              editor={editor}
              commands={commands}
              words={words}
              isPicked={isPicked(change)}
              onPick={() => setPicked(`${change.page} ${change.id}`)}
            />
            {commands.canTakeBack(change) ? (
              <Button
                size="s"
                aria-label={`${words.putBack}: ${calledOf(change.thing, words)}`}
                onClick={() => {
                  commands.takeBack(change);
                  // The button is gone with the change
                  countRef.current?.focus();
                }}
              >
                {words.putBack}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {changes.length > MOST ? <Muted>{words.moreChanges(changes.length - MOST)}</Muted> : null}
      {css === undefined ? null : (
        <>
          <Lines title={words.cssBefore} lines={css.gone} />
          <Lines title={words.cssNow} lines={css.come} />
        </>
      )}
    </>
  );
}

type OneChangeProps = CompareProps & { change: Change; isPicked: boolean; onPick: () => void };
/** A press goes to it. What is gone has no place to go to, and is only chosen in the list. */
function OneChange({ change, editor, commands, words, isPicked, onPick }: OneChangeProps) {
  const { page, id, kind, thing, rows = [] } = change;
  // The rows say what the text was and is
  const what = change.what.filter((one) => rows.length === 0 || (one !== 'text' && one !== 'ends'));
  const about =
    what.length === 0
      ? words.changeKinds[kind]
      : `${words.changeKinds[kind]}: ${what.map((one) => words.differences[one]).join(', ')}`;
  const reference = thing.kind === 'line' ? rows[0] : undefined;
  const said = (
    <>
      {reference === undefined ? calledOf(thing, words) : <Row row={reference} />}{' '}
      <span className={s['about']}>{about}</span>
    </>
  );
  const details =
    reference !== undefined || rows.length === 0
      ? undefined
      : rows.map((row) => (
          <span key={row.id + row.kind} className={s['detail']}>
            {words.changeKinds[row.kind]} <Row row={row} />
          </span>
        ));
  if (kind === 'gone' && !commands.canTakeBack(change))
    return (
      <span className={cx(s['said'], s['gone'])}>
        {said}
        {details}
      </span>
    );
  return (
    <RowButton
      size="s"
      title={said}
      current={isPicked}
      onClick={() => {
        if (editor.page().id !== page) editor.showPage(page);
        onPick();
        editor.select(kind === 'gone' ? [] : [id]);
        if (kind !== 'gone') commands.show();
      }}
    >
      {details}
    </RowButton>
  );
}

/** How a column or a reference was, and how it is. */
function Row({ row: { was, now } }: { row: RowChange }) {
  return (
    <>
      {was === undefined ? null : <del>{was}</del>} {now}
    </>
  );
}

function Lines({ title, lines }: { title: string; lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <div>
      <Muted>{title}</Muted>
      <pre
        className={s['lines']}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- what is too wide is scrolled with the keys
        tabIndex={0}
        aria-label={title}
        role="group"
      >
        {lines.join('\n')}
      </pre>
    </div>
  );
}
