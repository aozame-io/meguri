/** Where the cells of a table are on the screen, and which of them are near what is seen. */
import { MOST, type Cells } from '@meguri-dev/core';
import { seenIn, widthOf, worthsOf, type Span } from '@meguri-dev/core/later';

/** The heights of a row, of the letters over the columns and of the fields of the filter, and the room of the numbers of the rows. */
export const [ROW, LETTERS, FIELDS, NUMBERS] = [26, 24, 32, 52];
/** So many more columns and rows are there to go on in. */
const [MORE_COLUMNS, MORE_ROWS, LEAST_COLUMNS] = [4, 60, 14];
const [NARROW, WIDE] = [56, 320];
export const USUAL = 104;
export const [LEAST_WIDTH, MOST_WIDTH] = [28, 1200];

/** What is chosen: from the cell that is written in to the opposite corner. The lines are counted as they are seen, without those that the filter hides. */
export type Place = { readonly line: number; readonly column: number };
export type Chosen = {
  readonly at: Place;
  readonly to: Place;
  /** Nothing is scrolled for it: a whole column has no end to go to. */
  readonly isStill?: boolean;
};
export const spanOf = ({ at, to }: Chosen): Span => ({
  top: Math.min(at.line, to.line),
  left: Math.min(at.column, to.column),
  bottom: Math.max(at.line, to.line),
  right: Math.max(at.column, to.column),
});
export const isOne = ({ top, left, bottom, right }: Span): boolean =>
  top === bottom && left === right;
export const isWithin = ({ top, left, bottom, right }: Span, { line, column }: Place): boolean =>
  line >= top && line <= bottom && column >= left && column <= right;
export const px = (length: number): string => `${String(length)}px`;
export const listed = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/** Letters of Chinese and Japanese are twice as wide. Capitals and digits are wider than the small letters: a number such as WBS-009 has to be read to its end. */
export function roomOf(text: string): number {
  const seen = text.slice(0, 60);
  const wide = seen.match(/[^\0-\u02FF]/gu)?.length ?? 0;
  const broad = seen.match(/[MW@%]/gu)?.length ?? 0;
  const tall = seen.match(/[A-LN-VX-Z\d]/gu)?.length ?? 0;
  return 18 + 13 * wide + 12.5 * broad + 8.6 * tall + 7.3 * (seen.length - wide - broad - tall);
}
/** As wide as what is in the first rows; nothing for an empty column. */
export function widthsFor(cells: Cells): readonly (number | undefined)[] {
  const rows = cells.rows.slice(0, 200);
  const worths = worthsOf(cells);
  return listed(0, widthOf(cells) - 1).map((column) => {
    const most = rows.reduce(
      (wide, _, row) =>
        Math.max(wide, roomOf(seenIn(cells, worths, row, column).split('\n')[0] ?? '')),
      0,
    );
    return most <= 18 ? undefined : Math.round(Math.min(WIDE, Math.max(NARROW, most)));
  });
}
/** One column as wide as its widest cell. */
export const widthFor = (cells: Cells, column: number): number =>
  Math.round(
    Math.min(
      WIDE * 2,
      cells.rows
        .slice(0, 5000)
        .reduce(
          (wide, _, row) => Math.max(wide, roomOf(seenIn(cells, worthsOf(cells), row, column))),
          NARROW,
        ),
    ),
  );

/** Where each column begins, with the end of the last one. */
export function edgesOf(count: number, widthAt: (column: number) => number): readonly number[] {
  const edges = [0];
  listed(0, count - 1).forEach((column) => {
    edges.push((edges[column] ?? 0) + widthAt(column));
  });
  return edges;
}
/** The column at that place. Beyond the ends it is the first or the last one. */
export function columnBy(edges: readonly number[], x: number): number {
  const found = edges.findIndex((edge) => edge > x);
  return found === -1 ? edges.length - 2 : Math.max(0, found - 1);
}

type Filled = {
  readonly width: number;
  readonly lines: number;
  readonly chosen: Chosen;
  readonly readOnly: boolean;
};
/** The columns and lines that there are, with room beyond those that something is in. */
export function roomFor({ width, lines, chosen: { at, to }, readOnly }: Filled) {
  if (readOnly) return { columns: Math.max(1, width), lines: Math.max(1, lines) };
  const far = { line: Math.max(at.line, to.line), column: Math.max(at.column, to.column) };
  return {
    columns: Math.min(
      MOST.columns,
      Math.max(LEAST_COLUMNS, width + MORE_COLUMNS, far.column + 1 + MORE_COLUMNS),
    ),
    lines: Math.min(MOST.rows, Math.max(lines, far.line + 1) + MORE_ROWS),
  };
}

/** Which lines and columns are made. They come in steps, so that not each movement makes some. */
export type Near = {
  readonly from: number;
  readonly to: number;
  readonly left: number;
  readonly right: number;
};
const [LINES, COLUMNS] = [10, 3];
export function nearOf(
  seen: { top: number; left: number; height: number; width: number },
  edges: readonly number[],
  lines: number,
): Near {
  // Where nothing is laid out yet, as many as a window has
  const [height, width] = [seen.height || 800, seen.width || 1400];
  const from = Math.max(0, Math.floor(seen.top / ROW / LINES) - 1) * LINES;
  const left = Math.max(0, Math.floor(columnBy(edges, seen.left) / COLUMNS) - 1) * COLUMNS;
  const right = Math.ceil((columnBy(edges, seen.left + width) + 1) / COLUMNS + 1) * COLUMNS;
  return {
    from,
    to: Math.min(lines - 1, from + (Math.ceil(height / ROW / LINES) + 3) * LINES),
    left,
    right: Math.min(edges.length - 2, right),
  };
}
export const isSameNear = (a: Near, b: Near): boolean =>
  a.from === b.from && a.to === b.to && a.left === b.left && a.right === b.right;
