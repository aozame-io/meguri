/** Other days for a task, written into its row of the table. All else in the file stays as it is, to the letter. */
import { dayLike, itemsIn, taskOf, type Task } from '@meguri-dev/project';
import { DiagramError, readDiagram, writeDiagram } from 'meguri/preact';

import { allowed, changedElsewhere, readHandle, writeHandle } from './disk';
import type { FileHandle } from './platform';

export type Days = { readonly from: string; readonly to: string };
export type NotMoved = 'refused' | 'changed' | 'notMoved';

const COLUMNS = { from: '予定開始', to: '予定終了' } as const;

/** Says what went wrong. `task` is as it is shown: when the file has other days for it by now, nothing is written. */
export async function moveTask(
  handle: FileHandle,
  task: Task,
  days: Days,
): Promise<NotMoved | undefined> {
  // First of all, as the browser only asks right after a press
  if (!(await allowed(handle))) return 'refused';
  const { file, name, place } = await readHandle(handle);
  if (place === undefined) return 'refused';
  const diagram = await readDiagram(file, { name });
  const text = writeDiagram(diagram, 'csv');
  const same = itemsIn({ path: name, text }).filter(({ id }) => id === task.item.id);
  const [item] = same;
  const now = item === undefined ? undefined : taskOf(item);
  const isAsShown = same.length === 1 && now?.from === task.from && now?.to === task.to;
  if (item?.row === undefined || !isAsShown) return 'changed';
  const { place: at } = item.row;
  const pages = diagram.pages.map((page) => {
    const { cells } = page;
    const head = cells?.rows.find((row) => row.some((cell) => cell.trim() !== ''));
    if (cells === undefined || head === undefined) return page;
    const names = head.map((cell) => cell.trim());
    const columns = Object.values(COLUMNS).map((one) => names.lastIndexOf(one));
    // `2027/10/12` alone does not say how the days before October are written
    const isPadded = cells.rows.some((row) =>
      columns.some((column) => /\D0\d(?:\D|$)/u.test(row[column] ?? '')),
    );
    const rows = cells.rows.map((row, i) => {
      if (i !== at) return row;
      return row.map((cell, column) => {
        const side = (['from', 'to'] as const).find(
          (one) => names.lastIndexOf(COLUMNS[one]) === column,
        );
        return side === undefined || days[side] === now?.[side]
          ? cell
          : dayLike(cell, days[side], isPadded);
      });
    });
    return { ...page, cells: { ...cells, rows } };
  });
  const next = writeDiagram({ ...diagram, pages }, 'csv');
  if (await changedElsewhere(place)) return 'changed';
  await writeHandle(handle, next);
  return undefined;
}

/** The same, for a screen that has to say something in any case. */
export async function tryToMove(
  ...given: Parameters<typeof moveTask>
): Promise<NotMoved | undefined> {
  try {
    return await moveTask(...given);
  } catch (error) {
    if (error instanceof DOMException || error instanceof DiagramError) return 'notMoved';
    throw error;
  }
}
