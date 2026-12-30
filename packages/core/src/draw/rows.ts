/** The rows of a table in a text, as lines: a cell of several lines, and one that reaches down into the rows below. */
import type { RichText } from '../model';
import { CELL_BREAK, cellsBegun, coveredIn, joined, sliced, type Letters } from '../runs';

/** The parts of a text between a sign. */
function parted(text: RichText, sign: string): RichText[] {
  let at = 0;
  return text
    .map((run) => run.text)
    .join('')
    .split(sign)
    .map((part) => {
      const from = at;
      at += part.length + sign.length;
      return sliced(text, from, from + part.length);
    });
}
type Begun = { cell: string | undefined; begun: Letters | undefined };
const tabbed = (text: RichText, { cell, begun }: Begun): RichText => [
  { text: '\t', cell, cellBack: begun?.cellBack, merged: begun?.merged, upward: begun?.upward },
  ...text,
];
type Row = {
  /** The lines of each cell. */
  readonly cells: RichText[][];
  readonly begun: readonly Letters[];
  readonly color: string | undefined;
};
const underneath = (one: Letters, upward: boolean | undefined): Letters => ({ ...one, upward });
function rowOf(line: RichText): Row {
  const cells = parted(line, '\t').map((cell) => {
    // A cell stands on one side with all of its lines
    const align = cell[0]?.align;
    return parted(cell, CELL_BREAK).map((own) =>
      align === undefined ? own : own.flatMap((run) => [{ ...run, align }]),
    );
  });
  const covered = coveredIn(line);
  const begun = cellsBegun(line).map((one, i) => underneath(one, covered[i]));
  return { cells, begun, color: line.find(({ cell }) => cell !== undefined)?.cell };
}
/** Lines of a cell that reaches down go into the rows below, so that the first one is not as high as all of them. */
function handDown(rows: readonly Row[]): number[] {
  const goesOn = (row: number, column: number): boolean =>
    rows[row]?.begun[column]?.upward === true;
  const heights = rows.map(({ cells }, row) =>
    Math.max(
      1,
      ...cells.map((cell, i) => (goesOn(row, i) || goesOn(row + 1, i) ? 1 : cell.length)),
    ),
  );
  rows.forEach(({ cells }, row) => {
    cells.forEach((cell, column) => {
      if (goesOn(row, column) || !goesOn(row + 1, column)) return;
      const after = rows.findIndex((_, i) => i > row && !goesOn(i, column));
      const last = (after === -1 ? rows.length : after) - 1;
      let left = cell;
      rows.slice(row, last + 1).forEach((one, i) => {
        const room = row + i === last ? left.length : (heights[row + i] ?? 1);
        // What is there is only a blank that holds the place
        if (i === 0 || left.length > 0) one.cells[column] = left.slice(0, room);
        left = left.slice(room);
      });
    });
  });
  return rows.map(({ cells }) => Math.max(1, ...cells.map((cell) => cell.length)));
}
const upwards = (text: RichText): RichText =>
  (text.length === 0 ? [{ text: '\u{A0}' }] : text).flatMap((run) => [{ ...run, upward: true }]);
/** Each line of a cell in a line of the text, and which of those go on with the row before them. */
export function rowsApart(text: RichText): { text: RichText; goingOn: ReadonlySet<number> } {
  if (!text.some((run) => run.text.includes(CELL_BREAK))) return { text, goingOn: new Set() };
  const rows = parted(text, '\n').map(rowOf);
  const heights = handDown(rows);
  const lines = rows.flatMap(({ cells, begun, color }, row) =>
    Array.from({ length: heights[row] ?? 1 }, (_, i) => ({
      isGoingOn: i > 0,
      runs: cells.flatMap((cell, column): RichText => {
        const own = cell[i] ?? [];
        if (column > 0) return tabbed(own, { cell: color, begun: begun[column] });
        // No tab says it of the first cell
        return begun[0]?.upward === true ? upwards(own) : own;
      }),
    })),
  );
  return {
    text: joined(lines.flatMap(({ runs }, i) => (i === 0 ? runs : [{ text: '\n' }, ...runs]))),
    goingOn: new Set(lines.flatMap(({ isGoingOn }, i) => (isGoingOn ? [i] : []))),
  };
}
