/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Catalog, Stage } from '@meguri-dev/core';

import { CommentsPanel } from './commentsPanel';
import type { DiagramEditorProps } from './diagramEditorProps';
import type { Wanted } from './downloads';
import { FormatPanel } from './formatPanel';
import { InspectPanel } from './inspectPanel';
import type { Panels } from './panels';
import { StepPanel } from './stepPanel';
import type { Commenting } from './useComments';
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
};
/** What stands on the right of the drawing. */
export function SidePanels(given: SidePanelsProps) {
  const { props, stage, words, locale, panels, catalogs, commenting, onDownload } = given;
  const { editor, commands } = stage;
  const format = {
    editor,
    commands,
    words,
    math: props.formulas !== undefined,
    screens: props.screenList,
    catalogs,
    onDownload,
  };
  return (
    <>
      {props.readOnly === true || !panels.format ? null : (
        <aside className={s['format']} aria-label={words.format}>
          {props.workflow === undefined ? (
            <FormatPanel {...format} />
          ) : (
            <StepPanel {...format} workflow={props.workflow} />
          )}
        </aside>
      )}
      {panels.inspect ? (
        <aside className={s['format']} aria-label={words.inspect}>
          <InspectPanel commands={commands} words={words} />
        </aside>
      ) : null}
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
