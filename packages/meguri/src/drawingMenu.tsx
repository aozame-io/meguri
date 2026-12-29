/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { MenuAsked, Stage } from '@meguri-dev/core';

import { useEffect, useId, useState } from '#jsx';
import { ContextMenu, MenuItem } from '#najimu-ui';

import type { ActionSearch } from './actionSearch';
import { AppMenu, type MenuItemsOf } from './appMenu';
import { BackToDrawing } from './backToDrawing';
import { clipping } from './clipping';
import type { Failure } from './downloads';
import { EditingItems, LinkItem, PictureItem } from './editingItems';
import { TextWindow } from './fromText';
import { keysOf } from './keyNames';
import { StartHint } from './startHint';
import { TableItems } from './tableItems';
import type { TemplateWindow } from './templateWindow';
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
  /** What the app adds to the menu. */
  items: MenuItemsOf | undefined;
  /** What the browser does not let the menu do; nothing when it did. */
  onFailed: (what: Failure | undefined) => void;
  /** The window with the drawings to begin with, when there is one. */
  templates: TemplateWindow | undefined;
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
  const items = {
    ...rest,
    styleId,
    onStyle: () => setStyle({ text: stage?.commands.styleText() ?? '', turn: style.turn + 1 }),
  };
  const Editing = words.offers?.only === undefined ? EditingItems : TableItems;
  const Items = rest.readOnly ? LookingItems : Editing;
  const menu =
    stage === undefined ? null : (
      <>
        <Items {...items} stage={stage} />
        <AppMenu stage={stage} items={rest.items} />
      </>
    );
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
        <StartHint stage={stage} words={words} templates={rest.templates} />
      </ContextMenu>
      {rest.actions.actionWindow}
      {rest.readOnly ? null : (
        <TextWindow
          id={styleId}
          title={words.styleAsText}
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
      <MenuItem title={words.fit} {...keysOf('fit')} onClick={() => commands.fit()} />
      <MenuItem title={words.findAction} {...keysOf('findAction')} onClick={props.actions.find} />
    </>
  );
}
