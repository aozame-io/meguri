/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  CopyIcon,
  ExpandIcon,
  FileIcon,
  FileTextIcon,
  MessageIcon,
  PanelRightIcon,
  PlusIcon,
  RedoIcon,
  TrashIcon,
  UndoIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '#icons';
import { useId, useState } from '#jsx';
import { Button, Menu, MenuItem, ToolButton, ToolSeparator } from '#najimu-ui';

import { databasedNow } from './databased';
import { DatabaseWindow, type Databased } from './databaseWindow';
import type { DiagramBarProps } from './diagramBar';
import { FromText } from './fromText';

import s from './diagram.module.css';

type TableBarProps = Pick<
  DiagramBarProps,
  | 'stage'
  | 'words'
  | 'readOnly'
  | 'narrow'
  | 'format'
  | 'text'
  | 'onText'
  | 'onFormat'
  | 'commented'
  | 'comments'
  | 'onComments'
  | 'onSave'
  | 'onDownload'
>;
/** What comes in and goes out: SQL, the document of the tables, and a picture. */
function TableFiles({ stage, words, readOnly, onSave, onDownload }: TableBarProps) {
  const [sqlId, databaseId] = [useId(), useId()];
  const [databased, setDatabased] = useState<Databased | undefined>(undefined);
  return (
    <>
      <Menu label={words.file} icon={<FileIcon />}>
        {onSave === undefined || readOnly ? null : <MenuItem title={words.save} onClick={onSave} />}
        {readOnly ? null : <MenuItem title={words.fromSql} opens={sqlId} />}
        <MenuItem
          title={words.asDatabase}
          opens={databaseId}
          onClick={() => {
            if (stage !== undefined) setDatabased(databasedNow(stage));
          }}
        />
        <MenuItem title={words.asPng} onClick={() => onDownload('png')} />
      </Menu>
      <DatabaseWindow id={databaseId} of={databased} words={words} />
      {stage === undefined || readOnly ? null : <FromText id={sqlId} stage={stage} words={words} />}
    </>
  );
}

/** The bar above the drawing where only the tables of a database are drawn. */
export function TableBar(props: TableBarProps) {
  const { stage, words, readOnly, narrow, format } = props;
  const editor = stage?.editor;
  const commands = stage?.commands;
  const nothing = (editor?.selection().length ?? 0) === 0;
  const between = narrow ? null : <ToolSeparator />;
  const hasComments =
    props.commented || editor?.diagram().pages.some(({ comments = [] }) => comments.length > 0);
  return (
    <div className={s['bar']} role="group" aria-label={words.tools}>
      {readOnly ? null : (
        <>
          <Button
            size="s"
            emphasis="strong"
            disabled={stage === undefined}
            onClick={() => commands?.addTable()}
          >
            <PlusIcon />
            {words.addTable}
          </Button>
          {between}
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
          {between}
        </>
      )}
      {/* Two fingers do it where there is little room */}
      {narrow ? null : (
        <>
          <ToolButton
            icon={<ZoomOutIcon />}
            label={words.zoomOut}
            onClick={() => commands?.zoomBy(-1)}
          />
          <ToolButton
            icon={<ZoomInIcon />}
            label={words.zoomIn}
            onClick={() => commands?.zoomBy(1)}
          />
        </>
      )}
      <ToolButton icon={<ExpandIcon />} label={words.fit} onClick={() => commands?.fit()} />
      <span className={s['space']} />
      <TableFiles {...props} />
      {hasComments === true ? (
        <ToolButton
          icon={<MessageIcon />}
          label={words.comments}
          pressed={props.comments}
          onClick={props.onComments}
        />
      ) : null}
      {readOnly ? null : (
        <ToolButton
          icon={<FileTextIcon />}
          label={words.asSql}
          pressed={props.text}
          onClick={props.onText}
        />
      )}
      {readOnly ? null : (
        <ToolButton
          icon={<PanelRightIcon />}
          label={words.format}
          pressed={format}
          onClick={props.onFormat}
        />
      )}
    </div>
  );
}
