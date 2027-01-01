/** Other days for a task, written into its row of the table. All else in the file stays as it is, to the letter. */
import { dayLike, itemsIn, taskOf, type Task } from '@meguri-dev/project';

import type { FileHandle } from './platform';
import { changeTable, type NotWritten } from './projectTable';

export type Days = { readonly from: string; readonly to: string };

const COLUMNS = { from: '予定開始', to: '予定終了' } as const;

/** Says what went wrong. `task` is as it is shown: when the file has other days for it by now, nothing is written. */
export function moveTask(
  handle: FileHandle,
  task: Task,
  days: Days,
): Promise<NotWritten | undefined> {
  return changeTable(handle, (file, cellsOf) => {
    const same = itemsIn(file).filter(({ id }) => id === task.item.id);
    const [item] = same;
    const now = item === undefined ? undefined : taskOf(item);
    const isAsShown = same.length === 1 && now?.from === task.from && now?.to === task.to;
    if (item?.row === undefined || !isAsShown) return 'changed';
    const { place } = item.row;
    // `2027/10/12` alone does not say how the days before October are written
    const isPadded = Object.values(COLUMNS)
      .flatMap((column) => cellsOf(column) ?? [])
      .some((one) => /\D0\d(?:\D|$)/u.test(one));
    return ({ row, column, cell }) => {
      const side = (['from', 'to'] as const).find((one) => COLUMNS[one] === column);
      if (row !== place || side === undefined || days[side] === now?.[side]) return cell;
      return dayLike(cell, days[side], isPadded);
    };
  });
}
