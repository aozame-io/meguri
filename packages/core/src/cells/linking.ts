/** Charts of a table: made from a part of it, and changed with it. */
import type { PageId, ThingId } from '../brands';
import {
  CHART,
  withCells as chartWith,
  type Chart,
  type ChartKind,
  type ChartSource,
} from '../chart';
import { layerOf } from '../editor/layers';
import { freshShape } from '../editor/newShapes';
import { newPage, type Diagram, type Page, type Thing } from '../model';
import { amountText } from './amount';
import { bodyOf } from './arranging';
import { spotName, widthOf, type Cells, type Span } from './cells';
import { movedRange, rangeIn, type Range } from './formula';
import { seenIn } from './looks';
import { trimmed } from './rows';
import { worthsOf } from './worth';

/** The part of the table that a chart is of: what is chosen, or all of it for a single cell. Empty lines around it do not count. */
function spanFor(cells: Cells, span: Span): Span {
  const [height, width] = [trimmed(cells.rows).length, widthOf(cells)];
  const isOne = span.top === span.bottom && span.left === span.right;
  if (isOne)
    return {
      top: 0,
      left: 0,
      bottom: Math.max(0, bodyOf(cells).to - 1),
      right: Math.max(0, width - 1),
    };
  return {
    ...span,
    bottom: Math.max(span.top, Math.min(span.bottom, height - 1)),
    right: Math.max(span.left, Math.min(span.right, width - 1)),
  };
}
const nameOf = ({ top, left, bottom, right }: Span): string =>
  `${spotName({ row: top, column: left })}:${spotName({ row: bottom, column: right })}`;
const spanOf = ({ from, to }: Range): Span => ({
  top: from.row,
  left: from.column,
  bottom: to.row,
  right: to.column,
});

/** The numbers in that part, with the names above and beside them. */
function numbersIn(cells: Cells, { top, left, bottom, right }: Span): string[][] {
  const worths = worthsOf(cells);
  const last = Math.min(bottom, cells.rows.length - 1);
  const rows = Array.from({ length: Math.max(0, last - top + 1) }, (_, i) => top + i);
  const columns = Array.from({ length: right - left + 1 }, (_, i) => left + i);
  const isNumber = (row: number, column: number): boolean =>
    typeof worths.at(row, column) === 'number';
  const hasHead = cells.headless !== true && top === 0;
  const body = hasHead ? rows.slice(1) : rows;
  // The first column says what the rows are, unless there is nothing but numbers. Then the first one of the table does
  const isNamed = columns.length > 1 && !body.every((row) => isNumber(row, left));
  const names = isNamed ? left : left > 0 && !body.every((row) => isNumber(row, 0)) ? 0 : undefined;
  const counted = (isNamed ? columns.slice(1) : columns).filter(
    // A column of words has no bars
    (column) => body.some((row) => isNumber(row, column)),
  );
  const cell = (row: number, column: number): string => {
    const worth = worths.at(row, column);
    return typeof worth === 'number' ? amountText(worth) : '';
  };
  const head = counted.map((column) =>
    cells.headless === true ? '' : seenIn(cells, worths, 0, column),
  );
  const lineOf = (row: number): string[] => {
    const name = names === undefined ? String(row + 1) : seenIn(cells, worths, row, names);
    return [name, ...counted.map((column) => cell(row, column))];
  };
  return [['', ...head], ...body.map(lineOf)];
}
const filledFrom = (chart: Chart, cells: Cells, source: ChartSource): Chart => {
  const range = rangeIn(source.range);
  return range === undefined
    ? chart
    : { ...chartWith(chart, numbersIn(cells, spanOf(range))), from: source };
};
/** Whether there is a number in that part that could be drawn. */
export function hasNumbers(cells: Cells, span: Span): boolean {
  const worths = worthsOf(cells);
  const { top, left, bottom, right } = spanFor(cells, span);
  return cells.rows
    .slice(top, bottom + 1)
    .some((row, i) =>
      row.slice(left, right + 1).some((_, j) => typeof worths.at(top + i, left + j) === 'number'),
    );
}

const [ROOM, GAP] = [{ width: 560, height: 340 }, 40];
export type ChartAsked = {
  readonly page: PageId;
  readonly span: Span;
  readonly as: ChartKind;
  /** What a new page for charts is called. */
  readonly name: string;
};
/** A new chart on a page beside the table: on the one that has charts of it already, or on a new one. */
export function withChart(
  diagram: Diagram,
  { page: id, span, as, name }: ChartAsked,
): { diagram: Diagram; page: PageId; chart: ThingId } | undefined {
  const at = diagram.pages.findIndex((page) => page.id === id);
  const cells = diagram.pages[at]?.cells;
  if (cells === undefined) return undefined;
  const isOfIt = (thing: Thing): boolean =>
    thing.kind === 'shape' && thing.chart?.from?.page === id;
  const beside = diagram.pages.find(({ things }) => things.some(isOfIt));
  const page = beside ?? newPage(name);
  const below = page.things.reduce(
    (low, thing) =>
      thing.kind === 'shape' ? Math.max(low, thing.box.y + thing.box.height + GAP) : low,
    0,
  );
  const shape = freshShape(CHART, layerOf(page), { x: 0, y: below, ...ROOM });
  const chart = filledFrom({ as, series: [], rows: [] }, cells, {
    page: id,
    range: nameOf(spanFor(cells, span)),
  });
  const next: Page = { ...page, things: [...page.things, { ...shape, chart }] };
  const pages =
    beside === undefined
      ? diagram.pages.toSpliced(at + 1, 0, next)
      : diagram.pages.map((one) => (one === beside ? next : one));
  return { diagram: { ...diagram, pages }, page: next.id, chart: shape.id };
}

/** Where the places of a table went, when lines of it came or went. */
type Moved = Parameters<typeof movedRange>[1];
/** The drawing with another state of a table, and of the charts that show it. */
export function withTable(diagram: Diagram, id: PageId, cells: Cells, moved?: Moved): Diagram {
  const follow = (thing: Thing): Thing => {
    if (thing.kind !== 'shape' || thing.chart?.from?.page !== id) return thing;
    const { chart } = thing;
    const { range } = thing.chart.from;
    const now = moved === undefined ? range : movedRange(range, moved);
    if (now !== undefined)
      return { ...thing, chart: filledFrom(chart, cells, { page: id, range: now }) };
    // What it was of is gone: it keeps its last numbers
    const { from: _, ...own } = chart;
    return { ...thing, chart: own };
  };
  const pages = diagram.pages.map((page) => {
    if (page.id === id) return { ...page, cells };
    const things = page.things.map(follow);
    return things.every((thing, i) => thing === page.things[i]) ? page : { ...page, things };
  });
  return { ...diagram, pages };
}
