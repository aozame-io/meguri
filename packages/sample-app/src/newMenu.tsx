/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What can be made anew: the same on each page, and in the same order, so that nobody has to look for it. */
import { GitBranchIcon, LayoutIcon, TableIcon } from '@najimu/icons/preact';
import { Menu, MenuItem } from '@najimu/ui/preact';

import { newBoard, newFlow, newTable } from './make';
import type { PartProps } from './part';
import { NEW, say } from './words';

export function NewMenu({ kept, tables, go }: Pick<PartProps, 'kept' | 'tables' | 'go'>) {
  return (
    <Menu label={NEW} align="end">
      <MenuItem
        title={say('A board', 'ボード')}
        icon={<LayoutIcon />}
        onClick={() => go({ part: 'board', id: newBoard(kept), view: 'edit' })}
      />
      <MenuItem
        title={say('A table', 'テーブル')}
        icon={<TableIcon />}
        onClick={() => go({ part: 'database', id: newTable(kept, tables), view: 'edit' })}
      />
      <MenuItem
        title={say('A flow', 'フロー')}
        icon={<GitBranchIcon />}
        onClick={() => go({ part: 'flow', id: newFlow(kept), view: 'edit' })}
      />
    </Menu>
  );
}
