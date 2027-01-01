/** Changes cells in a table of the project. All else in the file stays as it is, to the letter. */
import type { ProjectFile } from '@meguri-dev/project';
import { DiagramError, readDiagram, writeDiagram } from 'meguri/preact';

import { allowed, changedElsewhere, readHandle, writeHandle } from './disk';
import type { FileHandle } from './platform';

/** `changed`: the file says something else than what is shown. */
export type NotWritten = 'refused' | 'changed' | 'notWritten';

type Cell = {
  /** From 0, as a row of the project has its `place`. */
  readonly row: number;
  /** The name of the column. */
  readonly column: string | undefined;
  readonly cell: string;
};
/** All that stands in a column, with its name. Nothing when there is no such column. */
type CellsOf = (column: string) => readonly string[] | undefined;
/** What each cell says from now on, or why nothing is written. */
type Change = (file: ProjectFile, cellsOf: CellsOf) => ((cell: Cell) => string) | NotWritten;

export async function changeTable(
  handle: FileHandle,
  change: Change,
): Promise<NotWritten | undefined> {
  // First of all, as the browser only asks right after a press
  if (!(await allowed(handle))) return 'refused';
  const { file, name, place } = await readHandle(handle);
  if (place === undefined) return 'refused';
  const diagram = await readDiagram(file, { name });
  const [page] = diagram.pages;
  const head = page?.cells?.rows.find((row) => row.some((cell) => cell.trim() !== ''));
  if (page?.cells === undefined || head === undefined) return 'changed';
  const { cells } = page;
  const titles = head.map((cell) => cell.trim());
  // The last one of two with the same name is the one that is read
  const names = titles.map((title, i) => (titles.lastIndexOf(title) === i ? title : undefined));
  const cellAfter = change({ path: name, text: writeDiagram(diagram, 'csv') }, (column) => {
    const i = names.indexOf(column);
    return i === -1 ? undefined : cells.rows.map((row) => row[i] ?? '');
  });
  if (typeof cellAfter === 'string') return cellAfter;
  const rows = cells.rows.map((before, row) => {
    // A row may end before the last column
    const all = Array.from(
      { length: Math.max(before.length, names.length) },
      (_, i) => before[i] ?? '',
    );
    const after = all.map((cell, i) => cellAfter({ row, column: names[i], cell }));
    // A row that is the same one is written as it was
    return after.every((cell, i) => cell === all[i]) ? before : after;
  });
  const next = writeDiagram({ ...diagram, pages: [{ ...page, cells: { ...cells, rows } }] }, 'csv');
  if (await changedElsewhere(place)) return 'changed';
  await writeHandle(handle, next);
  return undefined;
}

/** For a screen that has to say something in any case. */
export async function tried(
  work: () => Promise<NotWritten | undefined>,
): Promise<NotWritten | undefined> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof DOMException || error instanceof DiagramError) return 'notWritten';
    throw error;
  }
}
