/** How the chosen cells look: what their numbers are of, their colors and their lines. */
import type { Cells } from '@meguri-dev/core';
import type { Color } from '@meguri-dev/core/internal';
import {
  amountIn,
  digitsIn,
  isFormula,
  lookAt,
  MOST_DIGITS,
  seenIn,
  textAt,
  withLinesDrawn,
  withLooks,
  worthsOf,
  type LineWay,
  type NumberMark,
} from '@meguri-dev/core/later';

import type { Hands } from './cellsCopies';
import { listed } from './cellsPlaces';

const isBare = (text: string): boolean => /^[-+\d.,]+$/u.test(text) && amountIn(text) !== undefined;
/** In a cell for percents, `50` is half and not fifty times as much. */
export const asShare = (cells: Cells, row: number, column: number, text: string): string =>
  isBare(text) && lookAt(cells, row, column)?.number === '%' ? `${text}%` : text;
/** A number that is typed below others looks as they do. */
export function withLooksOn(
  cells: Cells,
  rows: readonly number[],
  columns: readonly number[],
): Cells {
  if (cells.looks === undefined) return cells;
  const first = cells.headless === true ? 0 : 1;
  return withLooks(cells, rows, columns, (look, i, j) => {
    const [row, column] = [rows[i] ?? 0, columns[j] ?? 0];
    const text = textAt(cells, row, column);
    const above = row > first ? lookAt(cells, row - 1, column) : undefined;
    const isPlain = look.number === undefined && look.digits === undefined;
    if (!isPlain || above === undefined || !(isBare(text) || isFormula(text))) return look;
    // `50` would be half a percent there
    if (above.number === '%' && isBare(text)) return look;
    return { ...look, number: above.number, digits: above.digits };
  });
}

export const looksOn = ({ fresh, live, put }: Hands) => {
  const chosen = () => {
    const { used, rowsOf } = fresh();
    return { rows: rowsOf(used), columns: listed(used.left, used.right) };
  };
  return {
    /** What the numbers are of. Nothing: they are as they were typed. */
    numbersAs(number: NumberMark | undefined): void {
      const { rows, columns } = chosen();
      put(withLooks(live(), rows, columns, (look) => ({ ...look, number, digits: undefined })));
    },
    /** One digit more or less behind the point. */
    round(by: 1 | -1): void {
      const { rows, columns } = chosen();
      const cells = live();
      const worths = worthsOf(cells);
      // The first number says how many there are
      const seen = rows
        .values()
        .flatMap((row) => columns.map((column) => [row, column] as const))
        .find(([row, column]) => typeof worths.at(row, column) === 'number');
      if (seen === undefined) return;
      const now = lookAt(cells, ...seen)?.digits ?? digitsIn(seenIn(cells, worths, ...seen));
      const digits = Math.min(MOST_DIGITS, Math.max(0, now + by));
      put(withLooks(cells, rows, columns, (look) => ({ ...look, digits })));
    },
    paint(fill: Color | undefined): void {
      const { rows, columns } = chosen();
      put(withLooks(live(), rows, columns, (look) => ({ ...look, fill })));
    },
    line(way: LineWay): void {
      const { rows, columns } = chosen();
      put(withLinesDrawn(live(), rows, columns, way));
    },
  };
};
