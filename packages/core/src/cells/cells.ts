/**
 * A table of texts, as a spreadsheet has it: the place of a page that nothing is drawn on. A cell that begins with `=` is a sum
 * (`formula.ts`), and all others say what they say. Rows that nobody touches stay the same objects, so that a file keeps them
 * to the letter (`csv.ts`).
 */
export type Row = readonly string[];
export type Cells = {
  /** A row may be shorter than the others: what is missing is empty. */
  readonly rows: readonly Row[];
  /** The first row does not say what the columns are. */
  readonly headless?: boolean | undefined;
  /** In pixels, for the columns that somebody made wider or narrower. */
  readonly widths?: Readonly<Record<string, number>> | undefined;
};
/** Both from 0. */
export type Spot = { readonly row: number; readonly column: number };
/** With its last row and column in it. */
export type Span = {
  readonly top: number;
  readonly left: number;
  readonly bottom: number;
  readonly right: number;
};
export type CellAxis = 'row' | 'column';

/** With room to begin in. */
export const NO_CELLS: Cells = { rows: [] };

/** `A`, `B`… `Z`, `AA`: the name of a column, counted from 0. */
export const columnName = (at: number): string =>
  (at < 26 ? '' : columnName(Math.floor(at / 26) - 1)) + String.fromCodePoint(65 + (at % 26));
/** The place of the column of that name, from 0. */
export const columnAt = (name: string): number =>
  name
    .toUpperCase()
    .split('')
    .reduce((sum, sign) => sum * 26 + (sign.codePointAt(0) ?? 64) - 64, 0) - 1;
export const spotName = ({ row, column }: Spot): string =>
  `${columnName(column)}${String(row + 1)}`;

export const isFormula = (text: string): boolean => text.startsWith('=') && text.length > 1;
export const textAt = ({ rows }: Cells, row: number, column: number): string =>
  rows[row]?.[column] ?? '';

const widths = new WeakMap<Cells['rows'], number>();
/** How many columns something is in. */
export function widthOf({ rows }: Cells): number {
  const known = widths.get(rows);
  if (known !== undefined) return known;
  const width = rows.reduce((most, { length }) => Math.max(most, length), 0);
  widths.set(rows, width);
  return width;
}

/** The row with another text there: the same one when that says nothing new. */
function rowWith(row: Row, texts: ReadonlyMap<number, string>): Row {
  const news = [...texts].filter(([column, text]) => (row[column] ?? '') !== text);
  if (news.length === 0) return row;
  const width = Math.max(row.length, ...news.map(([column]) => column + 1));
  return Array.from({ length: width }, (_, at) => texts.get(at) ?? row[at] ?? '');
}
const isBlank = (row: Row): boolean => row.every((text) => text === '');

/** `texts` by their column, for each row that something is put into. */
export type Changes = ReadonlyMap<number, ReadonlyMap<number, string>>;
/** Puts texts into cells, also below and beside what is there. */
export function withTexts(cells: Cells, changes: Changes): Cells {
  const filled = [...changes].filter(([, texts]) => [...texts.values()].some((one) => one !== ''));
  const height = filled.reduce((most, [row]) => Math.max(most, row + 1), cells.rows.length);
  const rows = Array.from({ length: height }, (_, at) => {
    const row = cells.rows[at] ?? [];
    const texts = changes.get(at);
    return texts === undefined ? row : rowWith(row, texts);
  });
  return rows.length === cells.rows.length && rows.every((row, at) => row === cells.rows[at])
    ? cells
    : { ...cells, rows };
}
/** The texts for a block of cells: its rows may lie apart, as those that a filter leaves. */
export const changesOf = (
  rows: readonly number[],
  left: number,
  texts: readonly (readonly string[])[],
): Changes =>
  new Map(
    texts.flatMap((line, i) => {
      const row = rows[i];
      return row === undefined ? [] : [[row, new Map(line.map((text, j) => [left + j, text]))]];
    }),
  );

/** Without the empty rows at the end, as it goes into a file. */
export function trimmed(rows: Cells['rows']): Cells['rows'] {
  const last = rows.findLastIndex((row) => !isBlank(row));
  return last === rows.length - 1 ? rows : rows.slice(0, last + 1);
}

/** The widths of the columns after some came or went. */
function movedWidths(cells: Cells, to: (column: number) => number | undefined): Cells['widths'] {
  if (cells.widths === undefined) return undefined;
  const moved = Object.entries(cells.widths).flatMap(([name, width]) => {
    const at = to(Number(name));
    return at === undefined ? [] : [[String(at), width] as const];
  });
  return moved.length === 0 ? undefined : Object.fromEntries(moved);
}
/** Empty rows or columns from that place on. What sums say of others is moved by `formula.ts`. */
export function withLines(cells: Cells, axis: CellAxis, at: number, count: number): Cells {
  if (axis === 'row') {
    if (at >= cells.rows.length) return cells;
    const fresh = Array.from({ length: count }, (): Row => []);
    return { ...cells, rows: cells.rows.toSpliced(at, 0, ...fresh) };
  }
  const fresh = Array.from({ length: count }, () => '');
  return {
    ...cells,
    rows: cells.rows.map((row) => (row.length <= at ? row : row.toSpliced(at, 0, ...fresh))),
    widths: movedWidths(cells, (column) => (column < at ? column : column + count)),
  };
}
export function withoutLines(cells: Cells, axis: CellAxis, lines: ReadonlySet<number>): Cells {
  if (axis === 'row') return { ...cells, rows: cells.rows.filter((_, at) => !lines.has(at)) };
  const gone = [...lines];
  const first = Math.min(...gone);
  return {
    ...cells,
    rows: cells.rows.map((row) =>
      row.length <= first ? row : row.filter((_, at) => !lines.has(at)),
    ),
    widths: movedWidths(cells, (column) =>
      lines.has(column) ? undefined : column - gone.filter((one) => one < column).length,
    ),
  };
}
