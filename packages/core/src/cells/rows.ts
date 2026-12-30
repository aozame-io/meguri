/** What every file needs to know of tables. All else about them (cells.ts) is loaded with the first one. */
import type { Cells, Row } from './cells';

/** `A`, `B`… `Z`, `AA`: the name of a column, counted from 0. */
export const columnName = (at: number): string =>
  (at < 26 ? '' : columnName(Math.floor(at / 26) - 1)) + String.fromCodePoint(65 + (at % 26));
const isBlank = (row: Row): boolean => row.every((text) => text === '');

/** Without the empty rows at the end, as it goes into a file. */
export function trimmed(rows: Cells['rows']): Cells['rows'] {
  const last = rows.findLastIndex((row) => !isBlank(row));
  return last === rows.length - 1 ? rows : rows.slice(0, last + 1);
}
