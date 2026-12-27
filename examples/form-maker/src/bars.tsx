/**
 * What stands above a page and above what is set for a part. Only what is used all the time is a button of its own; the
 * rest is behind one with three dots.
 */
import { CopyIcon, EllipsisIcon, RedoIcon, TrashIcon, UndoIcon } from '@najimu/icons/react';
import { IconButton, Menu, MenuItem, MenuSeparator } from '@najimu/ui/react';
import type { Canvas } from 'meguri/react';
import type { ReactNode } from 'react';

import { DELETE, say } from './words';

/** `MenuItem`s: what takes something away stands last. */
export const More = ({ label, children }: { label: string; children: ReactNode }) => (
  <Menu label={label} icon={<EllipsisIcon />} align="end">
    {children}
  </Menu>
);

export const Undoing = ({ canvas: { undo, redo, canUndo, canRedo } }: { canvas: Canvas }) => (
  <>
    <IconButton
      icon={<UndoIcon />}
      label={say('Undo', '元に戻す')}
      disabled={!canUndo}
      onClick={undo}
    />
    <IconButton
      icon={<RedoIcon />}
      label={say('Redo', 'やり直す')}
      disabled={!canRedo}
      onClick={redo}
    />
  </>
);

/** The name of what is chosen, and what can be done with it. */
export const ChosenBar = ({ canvas, title }: { canvas: Canvas; title: string }) => (
  <div className="bar">
    <h2>{title}</h2>
    <More label={say('With this part', 'この項目の操作')}>
      <MenuItem
        title={say('Copy', '複製')}
        icon={<CopyIcon />}
        onClick={() => canvas.stage?.commands.duplicate()}
      />
      <MenuSeparator />
      <MenuItem title={DELETE} tone="danger" icon={<TrashIcon />} onClick={canvas.remove} />
    </More>
  </div>
);
