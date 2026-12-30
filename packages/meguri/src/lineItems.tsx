/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { MenuItem, MenuSeparator } from '#najimu-ui';

import type { CellsWords } from './cellsWords';
import { keysOf } from './keyNames';
import type { CellsDone } from './useCells';
import type { Writer } from './useWriter';

/** What can be done with the rows and the columns: in the bar, and at a right click. */
export function LineItems({ done, own }: { done: CellsDone; own: CellsWords }) {
  return (
    <>
      <MenuItem title={own.rowAbove} onClick={() => done.addLines('row', true)} />
      <MenuItem title={own.rowBelow} onClick={() => done.addLines('row', false)} />
      <MenuItem title={own.columnBefore} onClick={() => done.addLines('column', true)} />
      <MenuItem title={own.columnAfter} onClick={() => done.addLines('column', false)} />
      <MenuSeparator />
      <MenuItem title={own.removeRows} onClick={() => done.removeLines('row')} />
      <MenuItem title={own.removeColumns} onClick={() => done.removeLines('column')} />
    </>
  );
}

type CellItemsProps = { done: CellsDone; writer: Writer; own: CellsWords; readOnly: boolean };
/** What a right click on the table brings up. */
export function CellItems({ done, writer, own, readOnly }: CellItemsProps) {
  return (
    <>
      {readOnly ? null : (
        <MenuItem
          title={own.edit}
          {...keysOf('editText')}
          onClick={() => {
            // The menu gives the keyboard back first
            setTimeout(() => writer.begin());
          }}
        />
      )}
      {readOnly ? null : (
        <MenuItem title={own.cut} {...keysOf('cut')} onClick={() => writer.copy(true)} />
      )}
      <MenuItem title={own.copy} {...keysOf('copy')} onClick={() => writer.copy(false)} />
      {readOnly ? null : (
        <>
          <MenuItem title={own.fill} {...keysOf('duplicate')} onClick={() => done.fill()} />
          <MenuItem title={own.clear} {...keysOf('remove')} onClick={done.clear} />
          <MenuSeparator />
          <LineItems done={done} own={own} />
        </>
      )}
    </>
  );
}
