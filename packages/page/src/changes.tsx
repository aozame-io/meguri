/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** What is not as the reader saw it last. */
import type { Diagram, Stage, Thing } from '@meguri-dev/core';
import { Button, Disclosure, Tool } from '@najimu/ui/preact';

import { useRef } from '#jsx';

import type { Change } from '../../core/src/comparing';
import { nameOf, textOf } from './naming';
import type { Words } from './words';

import s from './view.module.css';

/** More of them nobody reads one by one. */
const MOST = 100;

const thingIn = (diagram: Diagram | undefined, { page, id }: Change): Thing | undefined =>
  (diagram?.pages.find((one) => one.id === page) ?? diagram?.pages[0])?.things.find(
    (one) => one.id === id,
  );

/** How much is not as the reader saw it last, and the way through it. */
type ChangesProps = { stage: Stage; words: Words; earlier: Diagram | undefined };
export function Changes({ stage: { editor, commands }, words, earlier }: ChangesProps) {
  const atRef = useRef(-1);
  const changes = commands.changes() ?? [];
  if (changes.length === 0) return null;
  const count = (kind: string): number => changes.filter((one) => one.kind === kind).length;
  // What is gone has no place to go to
  const there = changes.filter(({ kind }) => kind !== 'gone');
  const goTo = (change: Change | undefined): void => {
    if (change === undefined) return;
    atRef.current = there.indexOf(change);
    if (editor.page().id !== change.page) commands.openPage(change.page);
    editor.select([change.id]);
    commands.show();
  };
  return (
    <div className={s['changes']}>
      <span role="status">
        {words.changed({ new: count('new'), changed: count('changed'), gone: count('gone') })}
      </span>
      {there.length === 0 ? null : (
        <Button size="s" onClick={() => goTo(there[(atRef.current + 1) % there.length])}>
          {words.next}
        </Button>
      )}
      <Button
        size="s"
        emphasis="quiet"
        onClick={() => {
          commands.compareWith(undefined);
          commands.showNotes(false);
        }}
      >
        {words.seen}
      </Button>
      <div className={s['list']}>
        <Disclosure title={words.list}>
          <ul className={s['things']}>
            {changes.slice(0, MOST).map((change) => (
              <li key={`${change.page} ${change.id}`}>
                <OneChange
                  change={change}
                  words={words}
                  name={(thing) => nameOf(thing, editor.diagram(), words)}
                  was={thingIn(earlier, change)}
                  onGo={goTo}
                />
              </li>
            ))}
          </ul>
        </Disclosure>
      </div>
    </div>
  );
}

/** How a column or a reference was, and how it is. */
function Row({ row: { was, now } }: { row: NonNullable<Change['rows']>[number] }) {
  return (
    <>
      {was === undefined ? null : <del>{was}</del>} {now}
    </>
  );
}

type OneChangeProps = {
  change: Change;
  words: Words;
  name: (thing: Thing) => string;
  /** The same thing, as it was. */
  was: Thing | undefined;
  onGo: (change: Change) => void;
};
/** Which thing, and of a table each column. */
function OneChange({ change, words, name, was, onGo }: OneChangeProps) {
  const { kind, thing, rows = [] } = change;
  const [before, now] = [was === undefined ? '' : textOf(was), name(thing)];
  const isRenamed = kind === 'changed' && before !== '' && before !== textOf(thing);
  const reference = thing.kind === 'line' ? rows[0] : undefined;
  const said = (
    <span>
      {words.kinds[kind]}:{' '}
      {reference === undefined ? (
        <>
          {isRenamed ? <del>{before}</del> : null} {now}
        </>
      ) : (
        <Row row={reference} />
      )}
      {reference === undefined
        ? rows.map((row) => (
            <span key={row.id + row.kind} className={s['row']}>
              {words.kinds[row.kind]}: <Row row={row} />
            </span>
          ))
        : null}
    </span>
  );
  // What is gone has no place to go to
  if (kind === 'gone') return said;
  return (
    <Tool className={s['thing']} onClick={() => onGo(change)}>
      {said}
    </Tool>
  );
}
