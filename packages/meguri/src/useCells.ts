/** What is done with a page that is a table: what is chosen in it, and every change of it. */
import { MOST, type Cells, type Page, type Stage } from '@meguri-dev/core';
import { cellTextsOf } from '@meguri-dev/core/internal';
import {
  amountIn,
  bodyOf,
  carriedIn,
  changesOf,
  copiedTo,
  hasNumbers,
  harmless,
  leftBy,
  NO_CELLS,
  placeAfterAdding,
  placeAfterRemoving,
  sorted,
  totalsFor,
  widthOf,
  withChart,
  withFreshLines,
  withoutOldLines,
  withTable,
  withTexts,
  worthsOf,
  type CellAxis,
  type Changes,
  type Filters,
  type Span,
  type Total,
} from '@meguri-dev/core/later';

import { useMemo, useRef, useState } from '#jsx';

import { isOne, listed, spanOf, type Chosen, type Place } from './cellsPlaces';
import type { CellsWords } from './cellsWords';

/** What was typed, as it is kept: the signs of a Japanese keyboard count as those that sums and numbers are written with. */
function entered(text: string): string {
  const plain = text.normalize('NFKC');
  return text.startsWith('＝') || (plain !== text && amountIn(text) !== undefined) ? plain : text;
}
const quoted = (text: string): string =>
  /["\t\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;

/** The table with what is chosen in it. */
type Seen = ReturnType<typeof seenOf>;
function seenOf(cells: Cells, chosen: Chosen, left: readonly number[] | undefined) {
  const count = cells.rows.length;
  const lines = left?.length ?? count;
  /** The row of a line that is seen. Below the last one there are free ones. */
  const rowAt = (line: number): number =>
    left?.[line] ?? (left === undefined ? line : count + line - lines);
  const span = spanOf(chosen);
  const width = widthOf(cells);
  /** What is chosen of what there is: whole columns have no end. */
  const used = {
    ...span,
    bottom: Math.min(span.bottom, Math.max(span.top, lines - 1)),
    right: Math.min(span.right, Math.max(span.left, width - 1)),
  };
  return {
    cells,
    chosen,
    left,
    lines,
    width,
    span,
    used,
    rowAt,
    rowsOf: ({ top, bottom }: Span): number[] => listed(top, bottom).map(rowAt),
    spot: { row: rowAt(chosen.at.line), column: chosen.at.column },
  };
}
/** Where that is in the table itself. */
const partOf = ({ used, rowAt }: Seen): Span => ({
  ...used,
  top: rowAt(used.top),
  bottom: rowAt(used.bottom),
});
/** The body of the table, or the rows that are chosen when there are several. */
function sortedPart({ cells, used, lines, left }: Seen): { from: number; to: number } {
  const body = bodyOf(cells);
  const isPart = used.bottom > used.top && used.bottom < lines - 1 && left === undefined;
  return isPart
    ? { from: Math.max(body.from, used.top), to: Math.min(body.to, used.bottom + 1) }
    : body;
}

/** The first cell of the row that was asked for. */
function firstChosen({ rows }: Cells, row = 0): Chosen {
  const place = { line: Math.min(Math.max(0, row), Math.max(0, rows.length - 1)), column: 0 };
  return { at: place, to: place };
}

export type CellsDone = ReturnType<typeof useCells>;
/** `row`: the one that is chosen to begin with. */
type CellsLook = { readonly readOnly: boolean; readonly row?: number | undefined };
export function useCells(stage: Stage, page: Page, words: CellsWords, look: CellsLook) {
  const { readOnly, row: wanted } = look;
  const { editor } = stage;
  const table = page.cells ?? NO_CELLS;
  const [held, setHeld] = useState<Chosen>(() => firstChosen(table, wanted));
  /** The fields of the filter are there. */
  const [filters, setFilters] = useState<Filters | undefined>(undefined);
  const [failed, setFailed] = useState<string | undefined>(undefined);
  /** How often the filter was asked again: a row does not go away while it is written in. */
  const [asked, setAsked] = useState(0);
  /** How often columns came or went: the widths are looked for again. */
  const [laid, setLaid] = useState(0);
  /** The table as it is by now: what was typed may have gone in just before a button does something. */
  const live = (): Cells =>
    editor.diagram().pages.find(({ id }) => id === page.id)?.cells ?? NO_CELLS;
  const cellsRef = useRef(table);
  cellsRef.current = table;
  const count = table.rows.length;
  const left = useMemo(
    () => (filters === undefined ? undefined : leftBy(cellsRef.current, filters)),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `count` and `asked` say when it looks again
    [filters, count, asked],
  );
  const chosenRef = useRef(held);
  /** As it is by now, for the next of two keys that come faster than the table is drawn. */
  const fresh = (): Seen => seenOf(live(), chosenRef.current, left);

  const put = (next: Cells, moved?: Parameters<typeof withTable>[3], group?: string): void => {
    if (readOnly || next === live()) return;
    if (next.rows.length > MOST.rows || widthOf(next) * next.rows.length > MOST.cells) {
      setFailed(words.tooMany);
      return;
    }
    setFailed(undefined);
    editor.editAll((diagram) => withTable(diagram, page.id, next, moved), group);
  };
  const write = (changes: Changes): void => put(withTexts(live(), changes));
  const choose = (at: Place, to: Place = at, isStill = false): void => {
    setFailed(undefined);
    chosenRef.current = { at, to, isStill };
    setHeld(chosenRef.current);
  };
  return {
    ...seenOf(table, held, left),
    fresh,
    readOnly,
    filters,
    failed,
    laid,
    choose,
    setFailed,
    /** The text for the cell that is written in, or for all that are chosen. */
    enter(text: string, isForAll = false): void {
      const { used, rowsOf, spot } = fresh();
      const said = entered(text);
      const rows = isForAll ? rowsOf(used) : [spot.row];
      const columns = isForAll ? listed(used.left, used.right) : [spot.column];
      const texts = rows.map((row) =>
        columns.map((column) => copiedTo(said, row - spot.row, column - spot.column)),
      );
      write(changesOf(rows, columns[0] ?? 0, texts));
    },
    clear: (): void => {
      const { used, rowsOf } = fresh();
      const texts = rowsOf(used).map(() => listed(used.left, used.right).map(() => ''));
      write(changesOf(rowsOf(used), used.left, texts));
    },
    /** The cells as other programs take them, and as we do. */
    copied(): { text: string; own: string } {
      const { used, rowsOf, cells } = fresh();
      const worths = worthsOf(cells);
      const rows = rowsOf(used);
      const columns = listed(used.left, used.right);
      const text = rows
        .map((row) =>
          columns.map((column) => quoted(harmless(worths.shown(row, column)))).join('\t'),
        )
        .join('\n');
      const texts = rows.map((row) => columns.map((column) => cells.rows[row]?.[column] ?? ''));
      return { text, own: JSON.stringify({ row: rows[0] ?? 0, column: used.left, texts }) };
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
        setFailed(words.tooMany);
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
      write(changesOf(rows, used.left, filled));
      choose(
        { line: used.top, column: used.left },
        { line: used.top + down - 1, column: used.left + across - 1 },
      );
    },
    /** The first of the chosen rows goes into those below, moved on as it is copied. */
    fill: (): void => {
      const { used, rowsOf } = fresh();
      const rows = rowsOf(used);
      const [first = 0] = rows;
      const columns = listed(used.left, used.right);
      const texts = rows.map((row) =>
        columns.map((column) => copiedTo(live().rows[first]?.[column] ?? '', row - first, 0)),
      );
      write(changesOf(rows, used.left, texts));
    },
    /** As many empty lines as are chosen, before or after them. */
    addLines(axis: CellAxis, isBefore: boolean): void {
      const { used, span, chosen, rowAt } = fresh();
      const isRow = axis === 'row';
      const [first, last] = isRow ? [rowAt(span.top), rowAt(used.bottom)] : [span.left, used.right];
      const size = Math.min(1000, isRow ? used.bottom - span.top + 1 : used.right - span.left + 1);
      const at = isBefore ? first : last + 1;
      if (!isRow) setLaid((times) => times + 1);
      put(withFreshLines(live(), axis, at, size), placeAfterAdding(axis, at, size));
      if (isBefore) return;
      const next = isRow
        ? { line: used.bottom + 1, column: chosen.at.column }
        : { line: chosen.at.line, column: used.right + 1 };
      choose(next);
    },
    removeLines(axis: CellAxis): void {
      const { used, rowsOf, chosen } = fresh();
      const isRow = axis === 'row';
      const gone = new Set(isRow ? rowsOf(used) : listed(used.left, used.right));
      if (!isRow) setLaid((times) => times + 1);
      put(withoutOldLines(live(), axis, gone), placeAfterRemoving(axis, gone));
      choose(
        isRow
          ? { line: used.top, column: chosen.at.column }
          : { line: chosen.at.line, column: used.left },
      );
    },
    order(down: boolean): void {
      const now = fresh();
      put(sorted(now.cells, now.chosen.at.column, { down, ...sortedPart(now) }));
      setAsked((times) => times + 1);
    },
    toggleHead: (): void => {
      put({ ...live(), headless: live().headless === true ? undefined : true });
    },
    toggleFilter: (): void => {
      const { chosen } = fresh();
      setFilters(filters === undefined ? new Map() : undefined);
      choose({ line: 0, column: chosen.at.column });
    },
    leave(column: number, text: string): void {
      setFilters(new Map(filters).set(column, text));
      choose({ line: 0, column });
    },
    total(kind: Total): void {
      const at = partOf(fresh());
      const changes = totalsFor(live(), at, kind);
      const [first] = changes;
      if (first === undefined) {
        setFailed(words.noNumbers);
        return;
      }
      write(changes);
      const [row, texts] = first;
      const columns = [...texts.keys()];
      const line = left === undefined ? row : Math.max(0, left.indexOf(row));
      choose({ line, column: columns[0] ?? 0 }, { line, column: columns.at(-1) ?? 0 });
    },
    /** A chart of what is chosen, on a page beside the table. */
    chart(): void {
      const at = partOf(fresh());
      if (!hasNumbers(live(), at)) {
        setFailed(words.noNumbers);
        return;
      }
      const name = words.chartPage(page.name);
      const made = withChart(editor.diagram(), { page: page.id, span: at, as: 'column', name });
      if (made === undefined) return;
      editor.editAll(() => made.diagram);
      editor.showPage(made.page);
      editor.select([made.chart]);
      stage.commands.fit();
    },
    widen(column: number, to: number): void {
      put({ ...live(), widths: { ...live().widths, [String(column)]: to } });
    },
  };
}
