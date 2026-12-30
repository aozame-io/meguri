/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { createStage, pointTo, type Diagram, type Stage } from '@meguri-dev/core';
import { Button, CopyButton, Link, Tool, UiProvider, ja, zhHans } from '@najimu/ui/preact';

import { useEffect, useRef, useState } from '#jsx';

import type { Told } from '../fill';
import { CellsView } from './cellsView';
import { Changes } from './changes';
import { keepWith, type Kept } from './keeping';
import { Talk } from './talk';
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
  const cells = stage?.editor.drawn().cells;
  const pages = diagram.pages.filter(({ id }) => stage !== undefined && id !== '');
  const changed = new Set((stage?.commands.changes() ?? []).map(({ page }) => page));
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
        {stage === undefined ? null : (
          <>
            <Changes stage={stage} words={words} earlier={earlier} />
            <Talk stage={stage} words={words} />
          </>
        )}
        <div className={s['room']}>
          <div
            ref={hostRef}
            className="meguri-canvas"
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the drawing takes the keyboard: it goes through the shapes
            tabIndex={0}
            role="application"
            aria-label={told.name}
          />
          {cells === undefined ? null : (
            <CellsView
              cells={cells}
              label={stage?.editor.drawn().name ?? told.name}
              more={words.moreRows}
            />
          )}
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
                {changed.has(id) ? (
                  <span className={s['mark']} role="img" aria-label={words.kinds.changed} />
                ) : null}
              </Tool>
            ))}
          </nav>
        )}
      </main>
    </UiProvider>
  );
}
