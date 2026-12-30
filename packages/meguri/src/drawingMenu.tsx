/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { MenuAsked, Stage } from '@meguri-dev/core';

import { useEffect, useId, useState } from '#jsx';
import { ContextMenu, MenuItem } from '#najimu-ui';

import type { ActionSearch } from './actionSearch';
import { BackToDrawing } from './backToDrawing';
import { clipping } from './clipping';
import type { Failure } from './downloads';
import { ToolsOver } from './drawTools';
import { EditingItems, LinkItem } from './editingItems';
import { TextWindow } from './fromText';
import { keysOf } from './keyNames';
import { PictureItem } from './moreItems';
import { StartHint } from './startHint';
import type { TemplateWindow } from './templateWindow';
import { usePointing } from './usePointing';
import { windowTitle } from './windowTitle';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

export type DrawingProps = {
  hostRef: { current: HTMLDivElement | null };
  /** The text that says how the keyboard is used. */
  helpId: string;
  stage: Stage | undefined;
  words: DiagramWords;
  readOnly: boolean;
  /** How the menu was asked for last. */
  asked: MenuAsked | undefined;
  /** What the browser does not let the menu do; nothing when it did. */
  onFailed: (what: Failure | undefined) => void;
  /** The file that the drawing is in, for an AI that is told of it. */
  file: string | undefined;
  /** Begins a comment on what is chosen; nothing where they are only read. */
  onComment: (() => void) | undefined;
  /** The window with the drawings to begin with, when there is one. */
  templates: TemplateWindow | undefined;
  /** Whether the tools that draw lie over it, and which. */
  tools: 'all' | 'steps' | undefined;
  /** Makes a text of a drawing that is still empty. */
  onWrite: () => void;
  /** Makes a table of a page that is still empty. */
  onTable: () => void;
  /** The window that finds an action by its name. */
  actions: ActionSearch;
  /** Shows the forms that the chosen shapes can have; nothing where they stay as the app gives them. */
  onForms: (() => void) | undefined;
};
export type ItemsProps = Omit<DrawingProps, 'hostRef' | 'helpId' | 'stage'> & {
  stage: Stage;
  /** The window for the look as a text, and what fills it. */
  styleId: string;
  onStyle: () => void;
  /** Copies what is chosen as words that an AI finds it by. */
  onPoint: () => void;
};

/** The place of the drawing, with what a right click, a long press or the menu key brings up there. */
export function Drawing({ hostRef, helpId, stage, ...rest }: DrawingProps) {
  const { asked } = rest;
  useEffect(() => {
    // Only now the menu has what fits to what was pressed, and its size with that
    if (asked === undefined) return;
    const { clientX, clientY } = asked;
    hostRef.current?.parentElement?.dispatchEvent(
      new MouseEvent('contextmenu', { clientX, clientY, button: 2, cancelable: true }),
    );
  }, [asked, hostRef]);
  const styleId = useId();
  const [style, setStyle] = useState({ text: '', turn: 0 });
  const { words } = rest;
  const pointing = usePointing(stage, hostRef, rest);
  const items = {
    ...rest,
    onPoint: pointing.point,
    styleId,
    onStyle: () => setStyle({ text: stage?.commands.styleText() ?? '', turn: style.turn + 1 }),
  };
  const Items = rest.readOnly ? LookingItems : EditingItems;
  const menu = stage === undefined ? null : <Items {...items} stage={stage} />;
  return (
    <>
      <ContextMenu className={s['drawing']} label={rest.words.drawingMenu} menu={menu}>
        {/* The drawing is put in here by the stage of @meguri-dev/core: nothing is drawn inside */}
        <div
          ref={hostRef}
          className="meguri-canvas"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the drawing takes the keyboard: it goes through the shapes and moves them
          tabIndex={0}
          role="application"
          aria-label={rest.words.canvas}
          aria-describedby={rest.readOnly ? undefined : helpId}
        />
        <BackToDrawing stage={stage} title={words.toDrawing} />
        <StartHint
          stage={stage}
          words={words}
          templates={rest.templates}
          onWrite={rest.onWrite}
          onTable={rest.onTable}
        />
        {rest.tools === undefined ? null : (
          <ToolsOver stage={stage} words={words} mayDraw={rest.tools === 'all'} />
        )}
      </ContextMenu>
      {pointing.told}
      {rest.actions.actionWindow}
      {rest.readOnly ? null : (
        <TextWindow
          id={styleId}
          title={windowTitle(words.styleAsText)}
          field={words.styleField}
          hint={words.styleHint}
          text={style.text}
          turn={style.turn}
          action={words.takeStyle}
          take={(text) => stage?.commands.setStyleText(text)}
          words={words}
        />
      )}
    </>
  );
}

function LookingItems(props: ItemsProps) {
  const { stage, words } = props;
  const { editor, commands } = stage;
  const [only] = editor.selection();
  return (
    <>
      <LinkItem commands={commands} only={only} words={words} />
      {only === undefined ? null : (
        <>
          <MenuItem
            title={words.copy}
            {...keysOf('copy')}
            onClick={() => {
              void clipping(props).copy();
            }}
          />
          <PictureItem {...props} />
        </>
      )}
      <MenuItem title={words.pointOut} {...keysOf('pointOut')} onClick={props.onPoint} />
      {props.onComment === undefined ? null : (
        <MenuItem title={words.addComment} onClick={props.onComment} />
      )}
      <MenuItem title={words.fit} {...keysOf('fit')} onClick={() => commands.fit()} />
      <MenuItem title={words.findAction} {...keysOf('findAction')} onClick={props.actions.find} />
    </>
  );
}
