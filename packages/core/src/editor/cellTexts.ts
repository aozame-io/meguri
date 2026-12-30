/** Texts for the cells of a table, as a spreadsheet gives them: a tab between two columns, a line for each row. */
import type { ThingId } from '../brands';
import { richOf, type Page, type Thing } from '../model';
import { cellAt, columnsOf } from '../shapes/tables';
import { patched } from './edits';
import { cellsIn, partOf, withLine, type Part, type TableAxis } from './tableEdits';
import { tableOf } from './templates';

export type CellTexts = readonly (readonly string[])[];

/** Each cell in turn: what ends it, and what it says. One with a tab, a line or a quote in it stands in quotes. */
const ONE = /(?<ends>^|\t|\n)(?:"(?<quoted>(?:[^"]|"")*)"(?=\t|\n|$)|(?<bare>[^\t\n]*))/gu;
export function cellTextsOf(text: string): CellTexts {
  const rows: string[][] = [];
  text.matchAll(ONE).forEach(({ groups }) => {
    const cell = groups?.['quoted']?.replaceAll('""', '"') ?? groups?.['bare'] ?? '';
    const row = groups?.['ends'] === '\t' ? rows.at(-1) : undefined;
    if (row === undefined) rows.push([cell]);
    else row.push(cell);
  });
  return rows;
}

/** Whether they are more than a text with a tab in it, like a program: all rows as long, and something in each column. */
function isTableLike(rows: CellTexts): boolean {
  const columns = rows[0]?.length ?? 0;
  return (
    columns > 1 &&
    rows.every((row) => row.length === columns) &&
    Array.from({ length: columns }, (_, at) => at).every((at) => rows.some((row) => row[at] !== ''))
  );
}

/** What a new cell is at first: wide enough for a name or a number. */
const ROOM = { width: 120, height: 40 };
/** A new table with these texts; nothing when they are none for a table. */
export function tableWith(rows: CellTexts): readonly Thing[] | undefined {
  if (!isTableLike(rows)) return undefined;
  const form = { rows: rows.length, columns: rows[0]?.length ?? 1, cell: ROOM, head: 0 };
  return tableOf('', { ...form, says: (row, column) => rows[row]?.[column] ?? '' });
}

/** The page with the texts in the cells from the first chosen one on. The table grows where it is too small for them. */
export function withCellTexts(
  page: Page,
  part: Part,
  rows: CellTexts,
): { page: Page; ids: readonly ThingId[] } {
  const [only] = rows.flat();
  // One text for several cells goes into each
  if (rows.flat().length === 1 && only !== undefined) {
    const ids = cellsIn(part);
    return { page: patched(page, ids, (cell) => ({ ...cell, text: richOf(only) })), ids };
  }
  const [row, column] = [part.row[0], part.column[0]];
  const { id } = part.grid.table;
  const wanted = {
    row: row + rows.length,
    column: column + Math.max(...rows.map((r) => r.length)),
  };
  let next = page;
  let { grid } = part;
  const grown = (axis: TableAxis, from: number): void => {
    // oxlint-disable-next-line no-restricted-syntax -- each new line is added to the table with the one before
    for (let at = from; at < wanted[axis]; at += 1) {
      next = withLine(next, { grid }, axis, at);
      grid = partOf(next, [id])?.grid ?? grid;
    }
  };
  grown('row', grid.rows.length);
  grown('column', columnsOf(grid));
  const texts = new Map(
    rows.flatMap((cells, i) =>
      cells.flatMap((text, j): [ThingId, string][] => {
        const cell = cellAt(grid, row + i, column + j);
        return cell === undefined || cell.hidden ? [] : [[cell.id, text]];
      }),
    ),
  );
  const ids = [...texts.keys()];
  return {
    page: patched(next, ids, (cell) => ({ ...cell, text: richOf(texts.get(cell.id) ?? '') })),
    ids,
  };
}
/** A text without the empty lines around it. */
export const withoutEdges = (text: string): string =>
  text.replaceAll('\r\n', '\n').replaceAll(/^\n+|\n+$/gu, '');
