/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  formatOf,
  type DiagramFormat,
  type OwnShape,
  type Screens,
  type Stage,
  type Thing,
} from '@meguri-dev/core';
import type { ToolName } from '@meguri-dev/core/internal';

import {
  CopyIcon,
  ExpandIcon,
  FileIcon,
  LayersIcon,
  LineIcon,
  MapIcon,
  MessageIcon,
  MoveIcon,
  PencilIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PauseIcon,
  PlayIcon,
  PointerIcon,
  RedoIcon,
  RulerIcon,
  SearchIcon,
  TrashIcon,
  UndoIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '#icons';
import { useId, useState } from '#jsx';
import { Menu, MenuItem, MenuSeparator, Tool, ToolButton, ToolSeparator } from '#soroe-ui';

import type { DownloadKind } from './downloads';
import { ExploreButton } from './exploreWindow';
import { FromTemplate } from './fromTemplate';
import { FromText } from './fromText';
import { PlayButton } from './playWindow';
import { languageOf, percentOf, type DiagramWords } from './words';

import s from './diagram.module.css';

const hasFlow = (thing: Thing): boolean => thing.kind === 'line' && thing.flow !== undefined;

export type DiagramBarProps = {
  stage: Stage | undefined;
  words: DiagramWords;
  locale: string;
  readOnly: boolean;
  /** The drawings to begin with that the app brings. */
  templates: readonly OwnShape[];
  screens: Screens | undefined;
  /** Without room for everything on a line or two: no lines between the groups, and no hand, as a finger is one. */
  narrow: boolean;
  shapes: boolean;
  format: boolean;
  map: boolean;
  onMap: () => void;
  onSearch: () => void;
  onShapes: () => void;
  onFormat: () => void;
  /** Whether comments can be written here. Those that are there can always be read. */
  commented: boolean;
  comments: boolean;
  onComments: () => void;
  inspect: boolean;
  onInspect: () => void;
  onOpen: () => void;
  onSave: (() => void) | undefined;
  /** `chosen` for a picture of what is chosen only. */
  onDownload: (kind: DownloadKind, chosen?: boolean) => void;
  onPrint: () => void;
};

/** The form of `*.flow.json` is only for a drawing that came in it: another would hardly fit. */
const FILES: Readonly<Record<DiagramFormat, readonly DownloadKind[]>> = {
  json: ['json', 'drawio'],
  drawio: ['drawio', 'json'],
  flow: ['flow', 'json', 'drawio'],
};
const PICTURES: readonly DownloadKind[] = ['png', 'svg', 'drawio.png', 'drawio.svg'];

/** The bar above the drawing. */
export function DiagramBar(props: DiagramBarProps) {
  const { stage, words, locale, readOnly, narrow, shapes, format, onSave, onDownload } = props;
  const editor = stage?.editor;
  const commands = stage?.commands;
  const state = editor?.state();
  const count = editor?.selection().length ?? 0;
  const nothing = count === 0;
  const said = editor?.diagram().pages.flatMap(({ comments = [] }) => comments) ?? [];
  const hasComments = props.commented || said.length > 0;
  const waiting = said.filter(({ done }) => done !== true).length;
  // The form that the drawing came in is the first
  const files = FILES[editor === undefined ? 'json' : formatOf(editor.diagram())];
  const fromTextId = useId();
  const fromTemplateId = useId();
  const [asked, setAsked] = useState(false);
  const between = narrow ? null : <ToolSeparator />;
  const tool = (name: ToolName, label: string, icon: typeof MoveIcon) => {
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
      <Menu label={words.file} icon={<FileIcon />}>
        {readOnly ? null : <MenuItem title={words.open} onClick={props.onOpen} />}
        {onSave === undefined || readOnly ? null : <MenuItem title={words.save} onClick={onSave} />}
        {readOnly ? null : (
          <>
            <MenuItem
              title={words.fromTemplate}
              opens={fromTemplateId}
              onClick={() => setAsked(true)}
            />
            <MenuItem title={words.fromText} opens={fromTextId} />
            <MenuSeparator />
          </>
        )}
        {files.map((kind) => (
          <MenuItem key={kind} title={words.downloads[kind]} onClick={() => onDownload(kind)} />
        ))}
        <MenuSeparator />
        {PICTURES.map((kind) => (
          <MenuItem key={kind} title={words.downloads[kind]} onClick={() => onDownload(kind)} />
        ))}
        {nothing ? null : (
          <>
            <MenuItem title={words.chosenPng} onClick={() => onDownload('png', true)} />
            <MenuItem title={words.chosenSvg} onClick={() => onDownload('svg', true)} />
          </>
        )}
        <MenuSeparator />
        <MenuItem title={words.print} onClick={props.onPrint} />
      </Menu>
      {between}
      {tool('select', words.select, PointerIcon)}
      {narrow ? null : tool('hand', words.hand, MoveIcon)}
      {readOnly ? null : tool('line', words.line, LineIcon)}
      {readOnly ? null : tool('pen', words.pen, PencilIcon)}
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
            <MenuItem title={words.toFront} onClick={() => commands?.arrange('front')} />
            <MenuItem title={words.forward} onClick={() => commands?.arrange('forward')} />
            <MenuItem title={words.backward} onClick={() => commands?.arrange('backward')} />
            <MenuItem title={words.toBack} onClick={() => commands?.arrange('back')} />
            <MenuSeparator />
            {count < 2 ? null : <MenuItem title={words.group} onClick={() => commands?.group()} />}
            {commands?.canStack() === true ? (
              <MenuItem title={words.makeStack} onClick={() => commands.stack()} />
            ) : null}
            {commands?.canMakeComponent() === true ? (
              <MenuItem title={words.makeComponent} onClick={() => commands.makeComponent()} />
            ) : null}
            {commands?.hasGroup() === true ? (
              <MenuItem title={words.ungroup} onClick={() => commands.ungroup()} />
            ) : null}
            {nothing ? null : (
              <>
                <MenuItem title={words.flipAcross} onClick={() => commands?.flip('x')} />
                <MenuItem title={words.flipDown} onClick={() => commands?.flip('y')} />
                <MenuItem title={words.copyLook} onClick={() => commands?.copyLook()} />
              </>
            )}
            {!nothing && commands?.hasLook() === true ? (
              <MenuItem title={words.pasteLook} onClick={() => commands.pasteLook()} />
            ) : null}
            {nothing ? null : <MenuItem title={words.lock} onClick={() => commands?.lock()} />}
            {commands?.hasLocked() === true ? (
              <MenuItem title={words.unlockAll} onClick={() => commands.unlockAll()} />
            ) : null}
          </Menu>
          {between}
        </>
      )}
      <span className={s['zoom']}>
        <ToolButton
          icon={<ZoomOutIcon />}
          label={words.zoomOut}
          onClick={() => commands?.zoomBy(-1)}
        />
        <Tool className={s['scale']} title={words.actualSize} onClick={() => commands?.zoomTo(1)}>
          {percentOf(state?.view.scale ?? 1, locale)}
        </Tool>
        <ToolButton
          icon={<ZoomInIcon />}
          label={words.zoomIn}
          onClick={() => commands?.zoomBy(1)}
        />
        <ToolButton icon={<ExpandIcon />} label={words.fit} onClick={() => commands?.fit()} />
        <ToolButton
          icon={<MapIcon />}
          label={words.map}
          pressed={props.map}
          onClick={props.onMap}
        />
        {editor?.page().things.some(hasFlow) === true ? (
          <ToolButton
            icon={state?.still === true ? <PlayIcon /> : <PauseIcon />}
            label={state?.still === true ? words.flowOn : words.flowOff}
            onClick={() => editor.set({ still: state?.still !== true })}
          />
        ) : null}
        <ToolButton icon={<SearchIcon />} label={words.search} onClick={props.onSearch} />
        {stage === undefined ? null : (
          <>
            <ExploreButton stage={stage} words={words} screens={props.screens} />
            <PlayButton stage={stage} words={words} screens={props.screens} />
          </>
        )}
      </span>
      <span className={s['space']} />
      <ToolButton
        icon={<RulerIcon />}
        label={words.inspect}
        pressed={props.inspect}
        onClick={props.onInspect}
      />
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
          {stage === undefined ? null : (
            <>
              <FromTemplate
                id={fromTemplateId}
                stage={stage}
                words={words}
                language={languageOf(locale)}
                own={props.templates}
                shown={asked}
              />
              <FromText id={fromTextId} commands={stage.commands} words={words} />
            </>
          )}
        </>
      )}
    </div>
  );
}
