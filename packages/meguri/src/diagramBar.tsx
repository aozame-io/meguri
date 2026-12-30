/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Screens, Stage } from '@meguri-dev/core';
import { isPlayable } from '@meguri-dev/core/internal';

import {
  CopyIcon,
  FileTextIcon,
  MessageIcon,
  PanelLeftIcon,
  PanelRightIcon,
  RedoIcon,
  RulerIcon,
  TrashIcon,
  UndoIcon,
} from '#icons';
import { useId, useState } from '#jsx';
import { ToolButton, ToolSeparator } from '#najimu-ui';

import { ArrangeMenu } from './arrangeMenu';
import type { DiagramEditorProps } from './diagramEditorProps';
import { ViewSwitch } from './documentScreen';
import { DrawTools } from './drawTools';
import { FileMenu } from './fileMenu';
import { FromTemplate } from './fromTemplate';
import { FromText } from './fromText';
import { hasText } from './hasText';
import type { Panels, toggled } from './panels';
import type { TemplateWindow } from './templateWindow';
import type { DocumentView } from './useDocumentView';
import type { Files } from './useFiles';
import { MoreTools, ViewTools } from './viewTools';
import { languageOf, type DiagramWords } from './words';

import s from './diagram.module.css';

export type DiagramBarProps = Omit<Files, 'save'> & {
  stage: Stage | undefined;
  words: DiagramWords;
  locale: string;
  readOnly: boolean;
  /** The window with the drawings to begin with. */
  templateWindow: TemplateWindow | undefined;
  screens: Screens | undefined;
  /** Whether only the steps of the app are drawn: then there is nothing to draw freely with. */
  isLimited: boolean;
  /** Narrow, there is no room for everything on a line or two: no lines between the groups, and what draws is in the bar. */
  panels: Panels;
  toggle: (which: Parameters<typeof toggled>[1]) => void;
  map: boolean;
  onMap: () => void;
  onSearch: () => void;
  /** Opens the window that finds an action by its name. */
  onFind: () => void;
  /** Whether comments can be written here. Those that are there can always be read. */
  commented: boolean;
  view: DocumentView;
} & Pick<DiagramEditorProps, 'barStart' | 'barEnd'>;

/** Whether the bar has a button that tries the screens or presents the slides. */
const isShown = (stage: Stage | undefined): boolean =>
  stage !== undefined &&
  (stage.commands.hasSlides() || isPlayable(stage.editor.diagram(), stage.editor.page()));

/** The bar above the drawing. */
export function DiagramBar(props: DiagramBarProps) {
  const { stage, words, locale, readOnly, panels, toggle } = props;
  const { narrow, tight } = panels;
  const { editor, commands } = stage ?? {};
  const count = editor?.selection().length ?? 0;
  const nothing = count === 0;
  const said = editor?.diagram().pages.flatMap(({ comments = [] }) => comments) ?? [];
  const hasComments = props.commented || said.length > 0;
  const waiting = said.filter(({ done }) => done !== true).length;
  const fromTextId = useId();
  const [explored, setExplored] = useState(0);
  // What only looks at a drawing has few tools, and room for all of them
  const isShort = (narrow || tight) && !readOnly;
  const mayDraw = !readOnly && !props.isLimited;
  const between = narrow ? null : <ToolSeparator />;
  return (
    <div className={s['bar']} role="group" aria-label={words.tools}>
      {narrow ? null : props.barStart}
      <FileMenu {...props} onText={() => toggle('text')} fromTextId={fromTextId} />
      {readOnly ? null : (
        <ToolButton
          icon={<PanelLeftIcon />}
          label={words.shapes}
          pressed={panels.shapes}
          onClick={() => toggle('shapes')}
        />
      )}
      <ViewSwitch words={words} view={props.view} />
      {between}
      {readOnly ? (
        <DrawTools
          stage={stage}
          words={words}
          readOnly={readOnly}
          mayDraw={mayDraw}
          narrow={narrow}
        />
      ) : null}
      {readOnly ? between : null}
      {readOnly ? null : (
        <>
          <ToolButton
            icon={<UndoIcon />}
            label={words.undo}
            disabled={editor?.canUndo() !== true}
            onClick={() => editor?.undo()}
          />
          {narrow ? null : (
            <ToolButton
              icon={<RedoIcon />}
              label={words.redo}
              disabled={editor?.canRedo() !== true}
              onClick={() => editor?.redo()}
            />
          )}
          {between}
          {/* On a phone there is room for one of both */}
          {narrow && (nothing || editor?.state().tool !== 'select') ? (
            <DrawTools stage={stage} words={words} readOnly={false} mayDraw={mayDraw} narrow />
          ) : (
            <>
              <ToolButton
                icon={<CopyIcon />}
                label={words.duplicate}
                disabled={nothing}
                onClick={() => commands?.duplicate()}
              />
              <ToolButton
                icon={<TrashIcon />}
                label={words.remove}
                disabled={nothing}
                onClick={() => commands?.remove()}
              />
              {/* The button that tries the screens takes its room there, and a long press has the same */}
              {narrow && isShown(stage) ? null : <ArrangeMenu stage={stage} words={words} />}
            </>
          )}
        </>
      )}
      {narrow || readOnly ? null : <span className={s['space']} />}
      <ViewTools {...props} short={isShort} {...(!readOnly && { explored })} />
      {readOnly ? <span className={s['space']} /> : null}
      {isShort ? null : between}
      {isShort || !mayDraw || !(panels.text || hasText(stage)) ? null : (
        <ToolButton
          icon={<FileTextIcon />}
          label={words.asText}
          pressed={panels.text}
          onClick={() => toggle('text')}
        />
      )}
      {isShort || !(readOnly || panels.inspect) ? null : (
        <ToolButton
          icon={<RulerIcon />}
          label={words.inspect}
          pressed={panels.inspect}
          onClick={() => toggle('inspect')}
        />
      )}
      {hasComments ? (
        <ToolButton
          icon={<MessageIcon />}
          label={waiting === 0 ? words.comments : words.commentsOpen(waiting)}
          pressed={panels.comments}
          onClick={() => toggle('comments')}
        />
      ) : null}
      {readOnly ? null : (
        <>
          <ToolButton
            icon={<PanelRightIcon />}
            label={words.format}
            pressed={panels.format}
            onClick={() => toggle('format')}
          />
          <MoreTools
            {...props}
            short={isShort}
            onExplore={() => setExplored((times: number) => times + 1)}
          />
          {stage === undefined ? null : (
            <>
              {props.templateWindow === undefined ? null : (
                <FromTemplate
                  id={props.templateWindow.id}
                  stage={stage}
                  words={words}
                  language={languageOf(locale)}
                  shown={props.templateWindow.asked}
                />
              )}
              {props.isLimited ? null : <FromText id={fromTextId} stage={stage} words={words} />}
            </>
          )}
        </>
      )}
      {narrow ? null : props.barEnd}
    </div>
  );
}
