/** Puts the rows of a table in order, finds those that a filter leaves, and adds sums below or beside numbers. */
import { isFormula, spotName, textAt, widthOf, type Cells, type Span, type Spot } from './cells';
import { compared, testOf } from './comparing';
import { rangeIn, sortedTo } from './formula';
import { partsOf } from './functions';
import { withMovedLooks } from './looks';
import { trimmed } from './rows';
import { isWrong, type Worth } from './values';
import { worthsOf } from './worth';

/** Whether it sums up rows above it, as the last line of a table does. */
function isTotal(cells: Cells, at: number): boolean {
  return (cells.rows[at] ?? []).some((text) =>
    (isFormula(text) ? (partsOf(text) ?? []) : []).some(({ groups }) => {
      const range = groups?.['ref'] === undefined ? undefined : rangeIn(groups['ref']);
      return range !== undefined && range.from.row < range.to.row && range.to.row < at;
    }),
  );
}
/** The rows between the names of the columns and the totals below: from the first one up to the one after the last. */
export function bodyOf(cells: Cells): { readonly from: number; readonly to: number } {
  const from = cells.headless === true ? 0 : 1;
  const all = trimmed(cells.rows).length;
  const last = Array.from({ length: Math.max(0, all - from) }, (_, i) => all - 1 - i).find(
    (at) => !isTotal(cells, at),
  );
  return { from, to: last === undefined ? from : last + 1 };
}

/** The table with those rows in the order of what they have in the column. Empty cells come last either way. */
export function sorted(
  cells: Cells,
  column: number,
  { down = false, from, to }: { down?: boolean; from: number; to: number },
): Cells {
  const worths = worthsOf(cells);
  const rows = cells.rows.slice(from, to).map((row, i) => {
    const worth = worths.at(from + i, column);
    return { row, at: from + i, worth: isWrong(worth) ? undefined : worth };
  });
  const sign = down ? -1 : 1;
  const order = rows.toSorted((a, b) => {
    if (a.worth === undefined || b.worth === undefined)
      return Number(a.worth === undefined) - Number(b.worth === undefined);
    return sign * compared(a.worth, b.worth);
  });
  if (order.every(({ at }, i) => at === from + i)) return cells;
  const next = order.map(({ row, at }, i) =>
    row.some(isFormula) ? row.map((text) => sortedTo(text, at, from + i)) : row,
  );
  const rowsNow = cells.rows.toSpliced(from, next.length, ...next);
  return withMovedLooks(cells, { ...cells, rows: rowsNow }, 'row', (lines) => [
    ...Array.from({ length: from }, (_, at) => lines[at]),
    ...order.map(({ at }) => lines[at]),
    ...lines.slice(from + order.length),
  ]);
}

/** What is typed above the columns, by the place of the column. */
export type Filters = ReadonlyMap<number, string>;
/** The rows that are left, by their places; nothing while nothing is asked for. The names of the columns and the totals stay. */
export function leftBy(cells: Cells, filters: Filters): readonly number[] | undefined {
  const tests = [...filters]
    .filter(([, text]) => text.trim() !== '')
    .map(([column, text]) => [column, testOf(text, true)] as const);
  if (tests.length === 0) return undefined;
  const worths = worthsOf(cells);
  const { from, to } = bodyOf(cells);
  return cells.rows.flatMap((_, at) =>
    at < from || at >= to || tests.every(([column, test]) => test(worths.at(at, column)))
      ? [at]
      : [],
  );
}

export const TOTALS = ['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN'] as const;
export type Total = (typeof TOTALS)[number];
/** The cell as far away from this one as there are numbers in between. */
function numbersBefore(cells: Cells, spot: Spot, axis: 'row' | 'column'): Span | undefined {
  const worths = worthsOf(cells);
  const isNumber = (at: number): boolean =>
    typeof (axis === 'row' ? worths.at(at, spot.column) : worths.at(spot.row, at)) === 'number';
  const before = Array.from({ length: spot[axis] }, (_, i) => spot[axis] - 1 - i);
  const other = before.findIndex((at) => !isNumber(at));
  const count = other === -1 ? before.length : other;
  if (count === 0) return undefined;
  const { row, column } = spot;
  return axis === 'row'
    ? { top: row - count, bottom: row - 1, left: column, right: column }
    : { top: row, bottom: row, left: column - count, right: column - 1 };
}
const sumOver = (total: Total, { top, left, bottom, right }: Span): string =>
  `=${total}(${spotName({ row: top, column: left })}:${spotName({ row: bottom, column: right })})`;

/** Where sums go, and what they say: below each column of what is chosen, or in the cell itself for what is above or beside it. */
export function totalsFor(
  cells: Cells,
  span: Span,
  total: Total,
): ReadonlyMap<number, ReadonlyMap<number, string>> {
  const isOne = span.top === span.bottom && span.left === span.right;
  if (isOne && textAt(cells, span.top, span.left) === '') {
    const spot = { row: span.top, column: span.left };
    const over = numbersBefore(cells, spot, 'row') ?? numbersBefore(cells, spot, 'column');
    return over === undefined
      ? new Map()
      : new Map([[spot.row, new Map([[spot.column, sumOver(total, over)]])]]);
  }
  const { from } = bodyOf(cells);
  const last = trimmed(cells.rows).length - 1;
  const bottom = Math.min(span.bottom, last);
  const top = isOne ? from : Math.max(span.top, span.top === 0 ? from : 0);
  const worths = worthsOf(cells);
  const columns = Array.from(
    { length: Math.min(span.right, widthOf(cells) - 1) - span.left + 1 },
    (_, i) => span.left + i,
  );
  // One cell in a column stands for all of the column
  const end = isOne ? bodyOf(cells).to - 1 : bottom;
  const sums = columns.flatMap((column): [number, string][] => {
    const has = Array.from({ length: Math.max(0, end - top + 1) }, (_, i) => top + i).some(
      (row) => typeof worths.at(row, column) === 'number',
    );
    return has ? [[column, sumOver(total, { top, bottom: end, left: column, right: column })]] : [];
  });
  if (sums.length === 0) return new Map();
  // Below what is there, and not over it
  const isFree = (row: number): boolean =>
    sums.every(([column]) => textAt(cells, row, column) === '');
  const under = Array.from({ length: Math.max(1, last - end + 1) }, (_, i) => end + 1 + i);
  return new Map([[under.find(isFree) ?? last + 1, new Map(sums)]]);
}

/** What the numbers in a part of the table come to. */
export type Summed = { readonly filled: number; readonly numbers: number; readonly sum: number };
export function summed(worths: Iterable<Worth>): Summed {
  const all = { filled: 0, numbers: 0, sum: 0 };
  Iterator.from(worths).forEach((worth) => {
    if (worth === undefined) return;
    all.filled += 1;
    if (typeof worth !== 'number') return;
    all.numbers += 1;
    all.sum += worth;
  });
  return all;
}
