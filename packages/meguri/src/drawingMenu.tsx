/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, MenuAsked, Stage } from '@meguri-dev/core';

import { useEffect, useId, useState } from '#jsx';
import { ContextMenu, MenuItem, MenuSeparator } from '#najimu-ui';

import { useActionSearch } from './actionSearch';
import { AppMenu, type MenuItemsOf } from './appMenu';
import { AroundItems } from './aroundItems';
import { copyPicture, type Failure } from './downloads';
import { TextWindow } from './fromText';
import { StartHint } from './startHint';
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
};
type ItemsProps = Omit<DrawingProps, 'hostRef' | 'helpId' | 'stage'> & {
  stage: Stage;
  /** The window for the look as a text, and what fills it. */
  styleId: string;
  onStyle: () => void;
  /** Opens the window that finds an action by its name. */
  onFind: () => void;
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
  const { find, actionWindow } = useActionSearch(hostRef, words);
  const items = {
    ...rest,
    styleId,
    onStyle: () => setStyle({ text: stage?.commands.styleText() ?? '', turn: style.turn + 1 }),
    onFind: find,
  };
  const Items = rest.readOnly ? LookingItems : EditingItems;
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
        <StartHint stage={stage} words={words} templates={rest.templates} />
      </ContextMenu>
      {actionWindow}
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

const clipping = ({ stage: { commands }, asked, onFailed }: ItemsProps) => ({
  /** Copies what is chosen, and only does `then` once that is safe. */
  copy: async (then?: () => void): Promise<void> => {
    const text = commands.copied();
    if (text === undefined) return;
    try {
      await navigator.clipboard.writeText(text);
      then?.();
    } catch {
      // Not on a page with https, or somebody said no
      onFailed('noClipboard');
    }
  },
  paste: async (): Promise<void> => {
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch {
      onFailed('noClipboard');
      return;
    }
    try {
      await commands.paste(text, asked?.at);
    } catch {
      // It began like a drawing and was none: nothing is pasted
    }
  },
});

function PictureItem({ stage, words, onFailed }: ItemsProps) {
  const copy = async (): Promise<void> => onFailed(await copyPicture(stage));
  return (
    <MenuItem
      title={words.copyPicture}
      onClick={() => {
        void copy();
      }}
    />
  );
}

function LinkItem({ commands, only, words }: OnlyProps) {
  return only !== undefined && commands.hasLink(only) ? (
    <MenuItem title={words.openLink} onClick={() => void commands.follow(only)} />
  ) : null;
}
type OnlyProps = { commands: Commands; only: string | undefined; words: DiagramWords };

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
            onClick={() => {
              void clipping(props).copy();
            }}
          />
          <PictureItem {...props} />
        </>
      )}
      <MenuItem title={words.fit} onClick={() => commands.fit()} />
      <MenuItem title={words.findAction} onClick={props.onFind} />
    </>
  );
}

/** The places of the shape that lines are fixed to, where it was pressed. */
function PortItems({ stage: { commands }, words, asked }: ItemsProps) {
  const at = asked?.at;
  const isThere = at && commands.hasPort(at);
  return (
    <>
      {at === undefined || isThere === undefined ? null : isThere ? (
        <MenuItem title={words.removePort} onClick={() => commands.removePort(at)} />
      ) : (
        <MenuItem title={words.addPort} onClick={() => commands.addPort(at)} />
      )}
      {commands.hasOwnPorts() ? (
        <MenuItem title={words.resetPorts} onClick={() => commands.resetPorts()} />
      ) : null}
    </>
  );
}

function EditingItems(props: ItemsProps) {
  const { stage, words } = props;
  const { editor, commands } = stage;
  const [only, second] = editor.selection();
  const { copy, paste } = clipping(props);
  const pasteItem = (
    <MenuItem
      title={words.paste}
      onClick={() => {
        void paste();
      }}
    />
  );
  if (only === undefined)
    return (
      <>
        {pasteItem}
        <MenuSeparator />
        <MenuItem title={words.selectAll} onClick={() => commands.selectAll()} />
        <MenuItem title={words.selectShapes} onClick={() => commands.selectKind('shape')} />
        <MenuItem title={words.selectLines} onClick={() => commands.selectKind('line')} />
        {commands.hasLocked() ? (
          <MenuItem title={words.unlockAll} onClick={() => commands.unlockAll()} />
        ) : null}
        <MenuSeparator />
        {commands.hasStandard() ? (
          <MenuItem title={words.clearStandard} onClick={() => commands.clearStandard()} />
        ) : null}
        <MenuItem
          title={commands.hasRulers() ? words.hideRulers : words.showRulers}
          onClick={() => commands.showRulers(!commands.hasRulers())}
        />
        <MenuItem title={words.fit} onClick={() => commands.fit()} />
        <MenuItem title={words.findAction} onClick={props.onFind} />
      </>
    );
  const chosen = editor.chosen();
  const isGroup = chosen.some((thing) => thing.kind === 'shape' && thing.shape === 'group');
  return (
    <>
      {second === undefined && !isGroup ? (
        <MenuItem title={words.editTextOf} onClick={() => commands.type(only)} />
      ) : null}
      {second === undefined ? <LinkItem commands={commands} only={only} words={words} /> : null}
      {second === undefined && chosen[0]?.kind === 'line' ? (
        <MenuItem title={words.turnAround} onClick={() => commands.turnAround()} />
      ) : null}
      <MenuItem
        title={words.cut}
        onClick={() => {
          void copy(() => commands.remove());
        }}
      />
      <MenuItem title={words.copy} onClick={() => void copy()} />
      <PictureItem {...props} />
      {pasteItem}
      <MenuItem title={words.duplicate} onClick={() => commands.duplicate()} />
      <MenuItem title={words.remove} onClick={() => commands.remove()} />
      <MenuSeparator />
      <MenuItem title={words.copyLook} onClick={() => commands.copyLook()} />
      {commands.hasLook() ? (
        <MenuItem title={words.pasteLook} onClick={() => commands.pasteLook()} />
      ) : null}
      <MenuItem title={words.selectAlike.look} onClick={() => commands.selectAlike('look')} />
      <MenuItem title={words.styleAsText} opens={props.styleId} onClick={props.onStyle} />
      {commands.canSetStandard() ? (
        <MenuItem title={words.setStandard} onClick={() => commands.setStandard()} />
      ) : null}
      {commands.canFitText() ? (
        <MenuItem title={words.fitText} onClick={() => commands.fitText()} />
      ) : null}
      <PortItems {...props} />
      <MenuSeparator />
      {commands.hasHome() ? (
        <MenuItem title={words.selectHome} onClick={() => commands.chooseHome()} />
      ) : null}
      {commands.hasTrunk() ? (
        <>
          <MenuItem title={words.addChild} onClick={() => commands.addChild()} />
          <MenuItem title={words.addSibling} onClick={() => commands.addSibling()} />
        </>
      ) : null}
      <MenuItem title={words.toFront} onClick={() => commands.arrange('front')} />
      <MenuItem title={words.toBack} onClick={() => commands.arrange('back')} />
      {second === undefined ? null : (
        <MenuItem title={words.group} onClick={() => commands.group()} />
      )}
      {commands.hasGroup() ? (
        <MenuItem title={words.ungroup} onClick={() => commands.ungroup()} />
      ) : null}
      {commands.canMask() ? <MenuItem title={words.mask} onClick={() => commands.mask()} /> : null}
      {commands.hasMask() ? (
        <MenuItem title={words.unmask} onClick={() => commands.unmask()} />
      ) : null}
      <AroundItems commands={commands} words={words} />
      {commands.canMakeComponent() ? (
        <MenuItem title={words.makeComponent} onClick={() => commands.makeComponent()} />
      ) : null}
      <MenuItem title={words.lock} onClick={() => commands.lock()} />
    </>
  );
}
