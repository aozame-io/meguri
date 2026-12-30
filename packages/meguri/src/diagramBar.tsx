/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Screens, Stage } from '@meguri-dev/core';
import { ALIKE, type ToolName } from '@meguri-dev/core/internal';

import {
  CopyIcon,
  FileTextIcon,
  LayersIcon,
  LineIcon,
  MessageIcon,
  MoveIcon,
  PencilIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PointerIcon,
  RedoIcon,
  RulerIcon,
  TrashIcon,
  UndoIcon,
} from '#icons';
import { useId } from '#jsx';
import { Menu, MenuItem, MenuSeparator, ToolButton, ToolSeparator } from '#najimu-ui';

import { AroundItems } from './aroundItems';
import { ViewSwitch } from './documentScreen';
import { DrawTools } from './drawTools';
import { FileMenu } from './fileMenu';
import { FromTemplate } from './fromTemplate';
import { FromText } from './fromText';
import { FreehandIcon } from './handIcon';
import { hasText } from './hasText';
import { keysOf } from './keyNames';
import { ShapeTools } from './shapeTools';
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
  /** Without room for everything on a line or two: no lines between the groups, and no hand, as a finger is one. */
  narrow: boolean;
  shapes: boolean;
  format: boolean;
  map: boolean;
  onMap: () => void;
  onSearch: () => void;
  /** Opens the window that finds an action by its name. */
  onFind: () => void;
  onShapes: () => void;
  onFormat: () => void;
  /** Whether comments can be written here. Those that are there can always be read. */
  commented: boolean;
  comments: boolean;
  onComments: () => void;
  inspect: boolean;
  onInspect: () => void;
  text: boolean;
  onText: () => void;
  view: DocumentView;
};

/** The bar above the drawing. */
export function DiagramBar(props: DiagramBarProps) {
  const { stage, words, locale, readOnly, narrow, shapes, format } = props;
  const { editor, commands } = stage ?? {};
  const state = editor?.state();
  const count = editor?.selection().length ?? 0;
  const nothing = count === 0;
  const said = editor?.diagram().pages.flatMap(({ comments = [] }) => comments) ?? [];
  const hasComments = props.commented || said.length > 0;
  const waiting = said.filter(({ done }) => done !== true).length;
  const fromTextId = useId();
  // What only looks at a drawing has few tools, and room for all of them
  const isShort = narrow && !readOnly;
  const mayDraw = !readOnly && !props.isLimited;
  const between = narrow ? null : <ToolSeparator />;
  const tool = (name: ToolName, label: string, icon: typeof MoveIcon | typeof FreehandIcon) => {
    const Icon = icon;
    return (
      <ToolButton
        icon={<Icon />}
        label={label}
        pressed={state === undefined ? name === 'select' : state.tool === name}
        onClick={() => editor?.set({ tool: name })}
      />
    );
  };
  return (
    <div className={s['bar']} role="group" aria-label={words.tools}>
      {readOnly ? null : (
        <ToolButton
          icon={<PanelLeftIcon />}
          label={words.shapes}
          pressed={shapes}
          onClick={props.onShapes}
        />
      )}
      <FileMenu {...props} fromTextId={fromTextId} />
      <ViewSwitch words={words} view={props.view} />
      {between}
      {tool('select', words.select, PointerIcon)}
      {narrow ? null : tool('hand', words.hand, MoveIcon)}
      {mayDraw && !narrow ? <ShapeTools stage={stage} words={words} /> : null}
      {readOnly ? null : tool('line', words.line, LineIcon)}
      {!mayDraw || (isShort && state?.tool !== 'pen') ? null : tool('pen', words.pen, PencilIcon)}
      {mayDraw ? tool('freehand', words.freehand, FreehandIcon) : null}
      {mayDraw && !narrow ? <DrawTools stage={stage} words={words} /> : null}
      {between}
      {readOnly ? null : (
        <>
          <ToolButton
            icon={<UndoIcon />}
            label={words.undo}
            disabled={editor?.canUndo() !== true}
            onClick={() => editor?.undo()}
          />
          <ToolButton
            icon={<RedoIcon />}
            label={words.redo}
            disabled={editor?.canRedo() !== true}
            onClick={() => editor?.redo()}
          />
          {between}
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
          <Menu label={words.arrange} icon={<LayersIcon />}>
            <MenuItem
              title={words.toFront}
              {...keysOf('toFront')}
              disabled={nothing}
              onClick={() => commands?.arrange('front')}
            />
            <MenuItem
              title={words.forward}
              {...keysOf('forward')}
              disabled={nothing}
              onClick={() => commands?.arrange('forward')}
            />
            <MenuItem
              title={words.backward}
              {...keysOf('backward')}
              disabled={nothing}
              onClick={() => commands?.arrange('backward')}
            />
            <MenuItem
              title={words.toBack}
              {...keysOf('toBack')}
              disabled={nothing}
              onClick={() => commands?.arrange('back')}
            />
            {nothing && commands?.hasLocked() !== true ? null : <MenuSeparator />}
            {count < 2 ? null : (
              <MenuItem
                title={words.group}
                {...keysOf('group')}
                onClick={() => commands?.group()}
              />
            )}
            {commands?.canMask() === true ? (
              <MenuItem title={words.mask} onClick={() => commands.mask()} />
            ) : null}
            {commands?.hasMask() === true ? (
              <MenuItem title={words.unmask} onClick={() => commands.unmask()} />
            ) : null}
            <AroundItems commands={commands} words={words} />
            {commands?.canMakeComponent() === true ? (
              <MenuItem
                title={words.makeComponent}
                {...keysOf('makeComponent')}
                onClick={() => commands.makeComponent()}
              />
            ) : null}
            {commands?.hasGroup() === true ? (
              <MenuItem
                title={words.ungroup}
                {...keysOf('ungroup')}
                onClick={() => commands.ungroup()}
              />
            ) : null}
            {nothing ? null : (
              <>
                <MenuItem title={words.flipAcross} onClick={() => commands?.flip('x')} />
                <MenuItem title={words.flipDown} onClick={() => commands?.flip('y')} />
                <MenuItem title={words.scaleWith} onClick={() => commands?.scaleWith(true)} />
                <MenuItem
                  title={words.copyLook}
                  {...keysOf('copyLook')}
                  onClick={() => commands?.copyLook()}
                />
              </>
            )}
            {!nothing && commands?.hasLook() === true ? (
              <MenuItem
                title={words.pasteLook}
                {...keysOf('pasteLook')}
                onClick={() => commands.pasteLook()}
              />
            ) : null}
            {nothing ? null : (
              <MenuItem title={words.lock} {...keysOf('lock')} onClick={() => commands?.lock()} />
            )}
            {commands?.hasLocked() === true ? (
              <MenuItem title={words.unlockAll} onClick={() => commands.unlockAll()} />
            ) : null}
            {nothing ? null : (
              <>
                <MenuSeparator />
                {ALIKE.map((by) => (
                  <MenuItem
                    key={by}
                    title={words.selectAlike[by]}
                    onClick={() => commands?.selectAlike(by)}
                  />
                ))}
              </>
            )}
          </Menu>
          {between}
        </>
      )}
      <ViewTools {...props} short={isShort} />
      {isShort ? null : <span className={s['space']} />}
      {isShort || !mayDraw || !(props.text || hasText(stage)) ? null : (
        <ToolButton
          icon={<FileTextIcon />}
          label={words.asText}
          pressed={props.text}
          onClick={props.onText}
        />
      )}
      {isShort ? null : (
        <ToolButton
          icon={<RulerIcon />}
          label={words.inspect}
          pressed={props.inspect}
          onClick={props.onInspect}
        />
      )}
      {hasComments ? (
        <ToolButton
          icon={<MessageIcon />}
          label={waiting === 0 ? words.comments : words.commentsOpen(waiting)}
          pressed={props.comments}
          onClick={props.onComments}
        />
      ) : null}
      {readOnly ? null : (
        <>
          <ToolButton
            icon={<PanelRightIcon />}
            label={words.format}
            pressed={format}
            onClick={props.onFormat}
          />
          {isShort ? <MoreTools {...props} /> : null}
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
    </div>
  );
}
