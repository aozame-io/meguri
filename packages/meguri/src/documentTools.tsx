/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import {
  BoldIcon,
  CodeIcon,
  ItalicIcon,
  LinkIcon,
  PlusIcon,
  RedoIcon,
  TypeIcon,
  UndoIcon,
} from '#icons';
import { Menu, MenuItem, ToolButton, ToolSeparator } from '#najimu-ui';

import { StrikeIcon } from './strikeIcon';
import type { Writing } from './useWriting';
import type { DiagramWords } from './words';
import { BLOCK_KINDS, linked, marked, turnedInto, type Field } from './writing';

import s from './document.module.css';

/** What can be added, and which part of it is chosen then, to be written over. */
const ADDED = {
  code: { text: '```\n\n```', start: 4, end: 4 },
  table: { text: '|  |  |\n| --- | --- |\n|  |  |', start: 2, end: 2 },
  // Three hyphens would make a heading of the line above, and settings at the head of a file
  rule: { text: '***', start: 3, end: 3 },
  diagram: {
    text: '```mermaid\nflowchart LR\n  begin[Start] --> next[Next]\n```',
    start: 32,
    end: 37,
  },
} as const;
type Added = keyof typeof ADDED;
const isAdded = (name: string): name is Added => name in ADDED;

export type DocumentToolsProps = { stage: Stage; words: DiagramWords; writing: Writing };
/** The buttons for the block that is written in. */
export function DocumentTools({ stage, words, writing }: DocumentToolsProps) {
  const { editor } = stage;
  const { at, all = [] } = writing;
  const isIdle = at === undefined;
  const change = (by: (field: Field) => Field) => (): void => {
    const area = writing.fieldRef.current;
    if (area === null) return;
    const { value: text, selectionStart: start, selectionEnd: end } = area;
    writing.put(by({ text, start, end }));
  };
  const add = (name: Added) => (): void => {
    const { text, start, end } = ADDED[name];
    writing.add(at ?? all.length - 1, text, start, end);
  };
  return (
    <span className={s['tools']} data-tools>
      <ToolButton
        icon={<UndoIcon />}
        label={words.undo}
        disabled={!editor.canUndo()}
        onClick={() => {
          writing.end();
          editor.undo();
        }}
      />
      <ToolButton
        icon={<RedoIcon />}
        label={words.redo}
        disabled={!editor.canRedo()}
        onClick={() => {
          writing.end();
          editor.redo();
        }}
      />
      <ToolSeparator />
      <Menu label={words.documentKind} icon={<TypeIcon />}>
        {BLOCK_KINDS.map((kind) => (
          <MenuItem
            key={kind}
            title={words.documentKinds[kind]}
            disabled={isIdle}
            onClick={change((field) => turnedInto(field, kind))}
          />
        ))}
      </Menu>
      <ToolButton
        icon={<BoldIcon />}
        label={words.bold}
        disabled={isIdle}
        onClick={change((field) => marked(field, '**'))}
      />
      <ToolButton
        icon={<ItalicIcon />}
        label={words.italic}
        disabled={isIdle}
        onClick={change((field) => marked(field, '*'))}
      />
      <ToolButton
        icon={<StrikeIcon />}
        label={words.strike}
        disabled={isIdle}
        onClick={change((field) => marked(field, '~~'))}
      />
      <ToolButton
        icon={<CodeIcon />}
        label={words.documentCode}
        disabled={isIdle}
        onClick={change((field) => marked(field, '`'))}
      />
      <ToolButton
        icon={<LinkIcon />}
        label={words.documentLink}
        disabled={isIdle}
        onClick={change(linked)}
      />
      <Menu label={words.documentAdd} icon={<PlusIcon />}>
        {Object.keys(ADDED)
          .filter(isAdded)
          .map((name) => (
            <MenuItem key={name} title={words.documentAdded[name]} onClick={add(name)} />
          ))}
      </Menu>
    </span>
  );
}
