/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';
import type { Change } from '@meguri-dev/core/internal';

import { useRef, useState } from '#jsx';
import { Button, Muted, Notice, Tool } from '#najimu-ui';

import { calledOf } from './describe';
import { OPENED, openedFile, type Failure } from './downloads';
import { filesOf, type FieldEvent } from './events';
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
      <h3 className={s['title']}>{words.compare}</h3>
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
          <input
            ref={ref}
            type="file"
            accept={OPENED}
            hidden
            onChange={(event: FieldEvent) => {
              void take(filesOf(event));
            }}
          />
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
  if (changes.length === 0) return <Muted>{words.noChanges}</Muted>;
  const [only, second] = editor.selection();
  const css = only === undefined || second !== undefined ? undefined : commands.cssChanges(only);
  return (
    <>
      <span role="status">
        <Muted>{words.changeCount(changes.length)}</Muted>
      </span>
      <ul className={s['problems']}>
        {changes.slice(0, MOST).map((change) => (
          <li key={`${change.page} ${change.id}`}>
            <OneChange change={change} editor={editor} commands={commands} words={words} />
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

/** A press goes to it. What is gone has no place to go to. */
function OneChange({ change, editor, commands, words }: CompareProps & { change: Change }) {
  const { page, id, kind, thing, what } = change;
  const about =
    what.length === 0
      ? words.changeKinds[kind]
      : `${words.changeKinds[kind]}: ${what.map((one) => words.differences[one]).join(', ')}`;
  const said = (
    <>
      {calledOf(thing, words)} <Muted>{about}</Muted>
    </>
  );
  if (kind === 'gone') return <span className={s['said']}>{said}</span>;
  return (
    <Tool
      className={s['problem']}
      aria-current={editor.selection().includes(id) ? 'true' : undefined}
      onClick={() => {
        if (editor.page().id !== page) editor.showPage(page);
        editor.select([id]);
        commands.show();
      }}
    >
      <span>{said}</span>
    </Tool>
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
