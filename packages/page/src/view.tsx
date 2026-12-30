/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { createStage, pointTo, type Diagram, type Stage } from '@meguri-dev/core';
import {
  Button,
  CopyButton,
  Disclosure,
  Link,
  Tool,
  UiProvider,
  ja,
  zhHans,
} from '@najimu/ui/preact';

import { useEffect, useRef, useState } from '#jsx';

import type { Change } from '../../core/src/comparing';
import { plain } from '../../core/src/model';
import type { Told } from '../fill';
import { keepWith, type Kept } from './keeping';
import type { Language, Words } from './words';

import '@meguri-dev/core/stage.css';
import s from './view.module.css';

export type ViewProps = {
  language: Language;
  words: Words;
  told: Told;
  diagram: Diagram;
  /** The drawing that the reader has seen, when that is another one. */
  earlier: Diagram | undefined;
  kept: Kept | undefined;
  /** Opens the drawing in the app. Missing when it is too large for a link. */
  link: string | undefined;
};

/** What the parts of Najimu say themselves. */
const WORDS = { ja, 'zh-Hans': zhHans };
/** The color of meguri. */
const TOKENS = { accent: { light: '#5b5bd6', dark: '#8f8ff0' } };

/** More of them nobody reads one by one. */
const MOST = 100;

/** The drawing, to look at, and one line about it. */
export function View({ language, words, told, diagram, earlier, kept, link }: ViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | undefined>(undefined);
  const [, setDrawn] = useState(0);
  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return undefined;
    const next = createStage(host, {
      diagram,
      fixed: true,
      staysInSight: true,
      onState: () => setDrawn((count) => count + 1),
    });
    const { editor, commands } = next;
    const isSamePage = kept !== undefined && diagram.pages.some(({ id }) => id === kept.page);
    if (isSamePage) editor.showPage(kept.page);
    commands.fit();
    if (isSamePage) editor.set({ view: kept.view });
    commands.compareWith(earlier);
    // With the notes come the marks on what is not the same
    commands.showNotes(earlier !== undefined);
    next.appear();
    const room = new ResizeObserver(() => commands.refit());
    room.observe(host);
    keepWith(() => ({
      name: told.name,
      seen: editor.state().earlier === undefined ? told.text : (kept?.seen ?? told.earlier ?? ''),
      page: editor.page().id,
      view: editor.state().view,
    }));
    setStage(next);
    return () => {
      room.disconnect();
      next.destroy();
    };
  }, [told, diagram, earlier, kept]);
  const pages = diagram.pages.filter(({ id }) => stage !== undefined && id !== '');
  return (
    <UiProvider locale={language} theme="system" tokens={TOKENS} words={WORDS}>
      <main className={s['view']}>
        <header className={s['head']}>
          <h1 className={s['name']}>{told.name}</h1>
          <Button size="s" emphasis="quiet" onClick={() => stage?.commands.fit()}>
            {words.fit}
          </Button>
          {/* With nothing chosen it is all of the page */}
          {stage === undefined ? null : (
            <CopyButton
              text={pointTo(stage.editor.page(), stage.editor.selection(), { file: told.name })}
              label={words.point}
              copiedLabel={words.pointed}
            />
          )}
          {link === undefined ? null : (
            <Link href={link} target="_blank" rel="noreferrer">
              {words.edit}
            </Link>
          )}
        </header>
        {stage === undefined ? null : <Changes stage={stage} words={words} />}
        <div className={s['room']}>
          <div
            ref={hostRef}
            className="meguri-canvas"
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the drawing takes the keyboard: it goes through the shapes
            tabIndex={0}
            role="application"
            aria-label={told.name}
          />
        </div>
        {stage === undefined || pages.length < 2 ? null : (
          <nav className={s['pages']} aria-label={words.pages}>
            {pages.map(({ id, name }) => (
              <Tool
                key={id}
                className={s['page']}
                active={id === stage.editor.page().id}
                aria-current={id === stage.editor.page().id ? 'page' : undefined}
                onClick={() => stage.commands.openPage(id)}
              >
                {name}
              </Tool>
            ))}
          </nav>
        )}
      </main>
    </UiProvider>
  );
}

/** How much is not as the reader saw it last, and the way through it. */
function Changes({ stage: { editor, commands }, words }: { stage: Stage; words: Words }) {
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
                <OneChange change={change} words={words} onGo={goTo} />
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

type OneChangeProps = { change: Change; words: Words; onGo: (change: Change) => void };
/** Which thing, and of a table each column. */
function OneChange({ change, words, onGo }: OneChangeProps) {
  const { kind, thing, rows = [] } = change;
  const text = plain(thing.text).replaceAll(/\s+/gu, ' ').trim();
  const reference = thing.kind === 'line' ? rows[0] : undefined;
  const said = (
    <span>
      {words.kinds[kind]}:{' '}
      {reference === undefined ? (
        (thing.name ?? (text === '' ? words.things[thing.kind] : text))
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
