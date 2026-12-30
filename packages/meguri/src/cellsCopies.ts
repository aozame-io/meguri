/** Cells that go somewhere else: to the clipboard and back, and on into the cells below or beside them. */
import { MOST, type Cells } from '@meguri-dev/core';
import { cellTextsOf } from '@meguri-dev/core/internal';
import {
  amountIn,
  carriedIn,
  changesOf,
  copiedTo,
  harmless,
  isFormula,
  lookAt,
  seenIn,
  seriesOf,
  textAt,
  withLooks,
  withTexts,
  worthsOf,
  type CellLook,
  type Span,
} from '@meguri-dev/core/later';

import { isOne, listed, type Place } from './cellsPlaces';
import type { Seen } from './useCells';

/** What an action on the table needs. */
export type Hands = {
  readonly fresh: () => Seen;
  readonly live: () => Cells;
  readonly put: (next: Cells) => void;
  readonly choose: (at: Place, to?: Place) => void;
  /** Says that it is too much. */
  readonly fail: () => void;
};

/** What was typed, as it is kept: the signs of a Japanese keyboard count as those that sums and numbers are written with. */
export function entered(text: string): string {
  const plain = text.normalize('NFKC');
  return text.startsWith('＝') || (plain !== text && amountIn(text) !== undefined) ? plain : text;
}
const quoted = (text: string): string =>
  /["\t\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;

export const copiesOn = ({ fresh, live, put, choose, fail }: Hands) => ({
  /** The cells as other programs take them, and as we do. */
  copied(): { text: string; own: string } {
    const { used, rowsOf, cells } = fresh();
    const worths = worthsOf(cells);
    const rows = rowsOf(used);
    const columns = listed(used.left, used.right);
    const text = rows
      .map((row) =>
        columns.map((column) => quoted(harmless(seenIn(cells, worths, row, column)))).join('\t'),
      )
      .join('\n');
    const texts = rows.map((row) => columns.map((column) => textAt(cells, row, column)));
    const looks = cells.looks && {
      looks: rows.map((row) => columns.map((column) => lookAt(cells, row, column) ?? null)),
    };
    return { text, own: JSON.stringify({ row: rows[0] ?? 0, column: used.left, texts, ...looks }) };
  },
  paste(text: string, kept: string): void {
    const { used, rowAt } = fresh();
    const own = carriedIn(kept);
    const plain = text.replaceAll(/\r\n?/gu, '\n').replace(/\n$/u, '');
    const texts = own?.texts ?? cellTextsOf(plain).map((row) => row.map(entered));
    const [high, wide] = [texts.length, Math.max(0, ...texts.map(({ length }) => length))];
    if (high === 0 || wide === 0) return;
    const [tall, broad] = [used.bottom - used.top + 1, used.right - used.left + 1];
    // Chosen cells that it fits into several times are all filled
    const times = isOne(used) || tall % high !== 0 || broad % wide !== 0;
    const [down, across] = times ? [high, wide] : [tall, broad];
    if (down * across > MOST.cells || used.left + across > MOST.columns) {
      fail();
      return;
    }
    const rows = listed(used.top, used.top + down - 1).map(rowAt);
    const filled = rows.map((row, i) =>
      listed(0, across - 1).map((j) => {
        const one = texts[i % high]?.[j % wide] ?? '';
        if (own === undefined) return one;
        const from = own.row + (i % high);
        return copiedTo(one, row - from, used.left + j - own.column - (j % wide));
      }),
    );
    const next = withTexts(live(), changesOf(rows, used.left, filled));
    const columns = listed(used.left, used.left + across - 1);
    const looks = own?.looks;
    put(
      looks === undefined
        ? next
        : withLooks(next, rows, columns, (_, i, j) => looks[i % high]?.[j % wide] ?? undefined),
    );
    choose(
      { line: used.top, column: used.left },
      { line: used.top + down - 1, column: used.left + across - 1 },
    );
  },
  /** The first of the chosen rows goes into those below, moved on as it is copied. */
  fill(): void {
    const { used, rowsOf } = fresh();
    const rows = rowsOf(used);
    const [first = 0] = rows;
    const columns = listed(used.left, used.right);
    const texts = rows.map((row) =>
      columns.map((column) => copiedTo(textAt(live(), first, column), row - first, 0)),
    );
    const before = live();
    const next = withTexts(before, changesOf(rows, used.left, texts));
    put(withLooks(next, rows, columns, (_, _i, j) => lookAt(before, first, used.left + j)));
  },
  /** What is chosen goes on to there, down or to the right: numbers and days count on, and sums move along. */
  pullOn(to: Pick<Span, 'bottom' | 'right'>): void {
    const { used, rowsOf } = fresh();
    const isDown = to.bottom > used.bottom;
    const over = isDown ? { ...used, bottom: to.bottom } : { ...used, right: to.right };
    if (!isDown && to.right <= used.right) return;
    const rows = rowsOf(over);
    const columns = listed(over.left, over.right);
    if (rows.length * columns.length > MOST.cells) {
      fail();
      return;
    }
    const before = live();
    const size = isDown ? used.bottom - used.top + 1 : used.right - used.left + 1;
    const [along, beside] = isDown ? [rows, columns] : [columns, rows];
    const at = (one: number, other: number): [number, number] =>
      isDown ? [one, other] : [other, one];
    const lines = beside.map((other) => {
      const texts = along.slice(0, size).map((one) => textAt(before, ...at(one, other)));
      const next = seriesOf(texts);
      return along.map((one, i) => {
        const from = along[i % size] ?? one;
        const text = i < size ? (texts[i] ?? '') : next(i);
        return isFormula(text) ? copiedTo(text, ...at(one - from, 0)) : text;
      });
    });
    const texts = isDown ? rows.map((_, i) => lines.map((line) => line[i] ?? '')) : lines;
    const lookOf = (i: number, j: number): CellLook | undefined =>
      lookAt(before, rows[isDown ? i % size : i] ?? 0, columns[isDown ? j : j % size] ?? 0);
    const next = withTexts(before, changesOf(rows, over.left, texts));
    put(withLooks(next, rows, columns, (_, i, j) => lookOf(i, j)));
    choose({ line: over.top, column: over.left }, { line: over.bottom, column: over.right });
  },
  /** As far down as the column beside it has something. */
  pullDown(): void {
    const { used, rowAt, lines, cells } = fresh();
    const lastBeside = (column: number): number => {
      if (column < 0) return used.bottom;
      const below = listed(used.bottom + 1, lines - 1);
      const free = below.find((line) => textAt(cells, rowAt(line), column) === '');
      return (free ?? lines) - 1;
    };
    const bottom = Math.max(lastBeside(used.left - 1), lastBeside(used.right + 1));
    if (bottom > used.bottom) this.pullOn({ bottom, right: used.right });
  },
});
