/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Catalog, Stage } from '@meguri-dev/core';

import { useLayoutEffect, useRef } from '#jsx';

import { CommentsPanel } from './commentsPanel';
import { cx } from './cx';
import type { DiagramEditorProps } from './diagramEditorProps';
import type { Wanted } from './downloads';
import { FormatPanel } from './formatPanel';
import { InspectPanel } from './inspectPanel';
import type { Panels } from './panels';
import { StepPanel } from './stepPanel';
import { TableFormat } from './tableFormat';
import { TextPanel } from './textPanel';
import type { Commenting } from './useComments';
import type { useForms } from './useForms';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

export type SidePanelsProps = {
  /** What the app gave the editor. */
  props: DiagramEditorProps;
  stage: Stage;
  words: DiagramWords;
  locale: string;
  panels: Panels;
  catalogs: readonly Catalog[];
  commenting: Commenting;
  onDownload: (...wanted: Wanted) => Promise<void>;
  onText: () => void;
  forms: ReturnType<typeof useForms>;
};
/** What stands on the right of the drawing. */
export function SidePanels(given: SidePanelsProps) {
  const { props, stage, words, locale, panels, catalogs, commenting, onDownload, onText } = given;
  const { editor, commands } = stage;
  const formatRef = useRef<HTMLElement>(null);
  const [first] = editor.chosen();
  const kind = first?.kind;
  // Another list of settings begins at its top; among shapes it stays where the reader was. Before it is seen: later
  // it would take away what the reader has scrolled to by then
  useLayoutEffect(() => {
    if (formatRef.current !== null) formatRef.current.scrollTop = 0;
  }, [kind]);
  const format = {
    editor,
    commands,
    words,
    math: props.formulas !== undefined,
    screens: props.screenList,
    catalogs,
    onDownload,
    onText,
    narrow: panels.narrow,
    forms: given.forms,
  };
  return (
    <>
      {props.readOnly === true || !panels.format ? null : (
        <aside
          ref={formatRef}
          className={cx(s['format'], props.only !== undefined && s['tables'])}
          aria-label={words.format}
        >
          {props.only === undefined ? (
            props.workflow === undefined ? (
              <FormatPanel {...format} />
            ) : (
              <StepPanel {...format} workflow={props.workflow} />
            )
          ) : (
            <TableFormat editor={editor} commands={commands} words={words} />
          )}
        </aside>
      )}
      {panels.inspect ? (
        <aside className={s['format']} aria-label={words.inspect}>
          <InspectPanel
            editor={editor}
            commands={commands}
            words={words}
            isCompared={props.earlier !== undefined}
          />
        </aside>
      ) : null}
      {props.readOnly === true || !panels.text ? null : (
        <aside className={cx(s['format'], s['wide'])} aria-label={words.asText}>
          <TextPanel
            stage={stage}
            words={words}
            narrow={panels.narrow}
            onlyTables={props.only !== undefined}
          />
        </aside>
      )}
      {panels.comments ? (
        <aside className={s['format']} aria-label={words.comments}>
          <CommentsPanel
            editor={editor}
            words={words}
            locale={locale}
            author={props.author}
            commenting={commenting}
          />
        </aside>
      ) : null}
    </>
  );
}
