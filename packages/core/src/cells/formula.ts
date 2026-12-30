/** Reads a sum in a cell, `=SUM(B2:B9) * 1.1`, and moves the cells that it names. Nothing in it is ever run as code. */
import {
  columnAt,
  isFormula,
  withLines,
  withoutLines,
  type CellAxis,
  type Cells,
  type Spot,
} from './cells';
import { FUNCTIONS, partsOf, type FunctionName } from './functions';
import { withMovedLooks } from './looks';
import { columnName } from './rows';

/** Of whole columns, `B:C`, the rows go on without an end. */
export type Range = { readonly from: Spot; readonly to: Spot };
export type Tree =
  | { readonly value: number | string | boolean }
  /** It named a cell that is not there any more. */
  | { readonly gone: true }
  | { readonly spot: Spot }
  | { readonly range: Range }
  | { readonly call: FunctionName; readonly given: readonly (Tree | undefined)[] }
  | { readonly sign: string; readonly left: Tree; readonly right: Tree }
  | { readonly minus: Tree }
  | { readonly percent: Tree };

/** From what binds least to what binds most. */
const LEVELS = [['=', '<>', '<', '<=', '>', '>='], ['&'], ['+', '-'], ['*', '/'], ['^']];
/** Deeper than what anybody writes, and less than what a browser breaks at. */
const DEEPEST = 60;

const SPOT = /^(?<still>\$)?(?<name>[A-Z]+)(?<fixed>\$)?(?<row>\d+)?$/iu;
type Named = Spot & { readonly isStill: boolean; readonly isFixed: boolean };
/** Of a whole column, the row is missing: it has no number. */
function namedIn(ref: string): Named {
  const { still, name = '', fixed, row } = SPOT.exec(ref)?.groups ?? {};
  return {
    column: columnAt(name),
    row: row === undefined ? Number.NaN : Number(row) - 1,
    isStill: still !== undefined,
    isFixed: fixed !== undefined,
  };
}
function rangeOf(ref: string): Range | Spot {
  const [first = '', last] = ref.split(':');
  const from = namedIn(first);
  if (last === undefined) return { row: from.row, column: from.column };
  const to = namedIn(last);
  const isWhole = Number.isNaN(from.row);
  return {
    from: {
      row: isWhole ? 0 : Math.min(from.row, to.row),
      column: Math.min(from.column, to.column),
    },
    to: {
      row: isWhole ? Number.POSITIVE_INFINITY : Math.max(from.row, to.row),
      column: Math.max(from.column, to.column),
    },
  };
}

const read = new Map<string, Tree | undefined>();
/** Ten thousand rows often have the same few sums, moved on by a row: more than these are not kept. */
const KEPT = 50_000;
/** The sum that a cell has; nothing when it is none that we can work out. */
export function treeOf(text: string): Tree | undefined {
  if (read.has(text)) return read.get(text);
  if (read.size > KEPT) read.clear();
  const tree = treeIn(text);
  read.set(text, tree);
  return tree;
}
function treeIn(text: string): Tree | undefined {
  const parts = isFormula(text) ? partsOf(text) : undefined;
  if (parts === undefined) return undefined;
  let at = 0;
  let deep = 0;
  const takes = (signs: readonly string[]): string | undefined => {
    const sign = parts[at]?.groups?.['sign'];
    if (sign === undefined || !signs.includes(sign)) return undefined;
    at += 1;
    return sign;
  };
  const given = (): (Tree | undefined)[] | undefined => {
    if (takes(['(']) === undefined) return undefined;
    if (takes([')']) !== undefined) return [];
    const all: (Tree | undefined)[] = [];
    // oxlint-disable-next-line no-restricted-syntax -- how many of them follow is only known while they are read
    while (at < parts.length) {
      const sign = parts[at]?.groups?.['sign'];
      const isLeft = sign === ',' || sign === ')';
      const one = isLeft ? undefined : level(0);
      if (one === undefined && !isLeft) return undefined;
      all.push(one);
      const next = takes([',', ')']);
      if (next === ')') return all;
      if (next === undefined) return undefined;
    }
    return undefined;
  };
  const single = (): Tree | undefined => {
    if (takes(['(']) !== undefined) {
      const inner = level(0);
      return takes([')']) === undefined ? undefined : inner;
    }
    const { number, text: words, name, word, ref, gone } = parts[at]?.groups ?? {};
    at += 1;
    if (number !== undefined) return { value: Number(number) };
    if (words !== undefined) return { value: words.replaceAll('""', '"') };
    if (word !== undefined) return { value: word.toUpperCase() === 'TRUE' };
    if (gone !== undefined) return { gone: true };
    if (ref !== undefined) {
      const named = rangeOf(ref);
      return 'from' in named ? { range: named } : { spot: named };
    }
    const call = FUNCTIONS.find((one) => one === name?.toUpperCase());
    const inside = call === undefined ? undefined : given();
    return call === undefined || inside === undefined ? undefined : { call, given: inside };
  };
  const signed = (): Tree | undefined => {
    const sign = takes(['-', '+']);
    if (sign !== undefined) {
      const of = deeper(signed);
      return sign === '-' ? of && { minus: of } : of;
    }
    let one = single();
    // oxlint-disable-next-line no-restricted-syntax -- `50%%` is allowed, and how many follow is only known here
    while (one !== undefined && takes(['%']) !== undefined) one = { percent: one };
    return one;
  };
  const deeper = (by: () => Tree | undefined): Tree | undefined => {
    if (deep >= DEEPEST) return undefined;
    deep += 1;
    const tree = by();
    deep -= 1;
    return tree;
  };
  const level = (depth: number): Tree | undefined => {
    const signs = LEVELS[depth];
    if (signs === undefined) return signed();
    if (depth === 0 && deep >= DEEPEST) return undefined;
    deep += depth === 0 ? 1 : 0;
    let left = level(depth + 1);
    let sign = takes(signs);
    let count = 0;
    // oxlint-disable-next-line no-restricted-syntax -- how many of them follow is only known while they are read
    while (left !== undefined && sign !== undefined) {
      count += 1;
      const right = count > MOST_SIGNS ? undefined : level(depth + 1);
      left = right && { sign, left, right };
      sign = takes(signs);
    }
    deep -= depth === 0 ? 1 : 0;
    return left;
  };
  const tree = level(0);
  return at === parts.length ? tree : undefined;
}
/** `1+1+1…` makes a tree that is as deep as it is long. */
const MOST_SIGNS = 500;

/** What becomes of a place that a sum names, or of the two ends of a range. Nothing where all of it is gone. */
type Move = (named: Named, ends: readonly Named[]) => Spot | undefined;
const written = (named: Named, { row, column }: Spot): string => {
  const line = Number.isNaN(named.row) ? '' : `${named.isFixed ? '$' : ''}${String(row + 1)}`;
  return `${named.isStill ? '$' : ''}${columnName(column)}${line}`;
};
/** The sum with other places in it. All else in it stays as it was typed. */
function withPlaces(text: string, move: Move): string {
  const parts = isFormula(text) ? partsOf(text) : undefined;
  if (parts === undefined || parts.every(({ groups }) => groups?.['ref'] === undefined))
    return text;
  const said = parts.map((part) => {
    const ref = part.groups?.['ref'];
    if (ref === undefined) return part[0];
    const ends = ref.split(':').map(namedIn);
    const places = ends.map((named) => {
      const to = move(named, ends);
      return to === undefined || to.column < 0 || to.row < 0 ? undefined : written(named, to);
    });
    const lead = part[0].slice(0, -ref.length);
    return lead + (places.includes(undefined) ? '#REF!' : places.join(':'));
  });
  return `=${said.join('')}`;
}

/** As it is where it was copied to: what has no `$` moves along. */
export const copiedTo = (text: string, rows: number, columns: number): string =>
  rows === 0 && columns === 0
    ? text
    : withPlaces(text, ({ row, column, isStill, isFixed }) => ({
        row: isFixed ? row : row + rows,
        column: isStill ? column : column + columns,
      }));
/** For a row that takes another place among its own: only what it says of itself goes along. */
export const sortedTo = (text: string, from: number, to: number): string =>
  from === to
    ? text
    : withPlaces(text, ({ row, column }) => ({ row: row === from ? to : row, column }));

const movedAll = (cells: Cells, move: Move): Cells => ({
  ...cells,
  rows: cells.rows.map((row) => {
    if (!row.some(isFormula)) return row;
    const next = row.map((text) => withPlaces(text, move));
    return next.every((text, at) => text === row[at]) ? row : next;
  }),
});
/** Where a place is after empty lines came in before `at`. */
export const placeAfterAdding =
  (axis: CellAxis, at: number, count: number): Move =>
  (named) => ({ ...named, [axis]: named[axis] >= at ? named[axis] + count : named[axis] });
/** The ends of a range come closer when lines of it go. */
export function placeAfterRemoving(axis: CellAxis, lines: ReadonlySet<number>): Move {
  const gone = [...lines];
  const before = (at: number): number => gone.filter((one) => one < at).length;
  return (named, ends) => {
    const all = ends.map((end) => end[axis]);
    // Of a whole column nothing is said of its rows
    if (all.some(Number.isNaN)) return named;
    const [low, high] = [Math.min(...all), Math.max(...all)];
    const [first, last] = [low - before(low), high - before(high + 1)];
    if (last < first) return undefined;
    return { ...named, [axis]: named[axis] === low ? first : last };
  };
}
/** The table with those lines, and every sum in it that names something after them. */
export const withFreshLines = (cells: Cells, axis: CellAxis, at: number, count: number): Cells =>
  withMovedLooks(
    cells,
    movedAll(withLines(cells, axis, at, count), placeAfterAdding(axis, at, count)),
    axis,
    (lines) => {
      if (at > lines.length) return lines;
      // New ones look like the one before them, but not like the names of the columns
      const isFirst = at === 0 || (axis === 'row' && at === 1 && cells.headless !== true);
      const like = lines[isFirst ? at : at - 1];
      return lines.toSpliced(at, 0, ...Array.from({ length: count }, () => like));
    },
  );
export const withoutOldLines = (cells: Cells, axis: CellAxis, lines: ReadonlySet<number>): Cells =>
  withMovedLooks(
    cells,
    movedAll(withoutLines(cells, axis, lines), placeAfterRemoving(axis, lines)),
    axis,
    (all) => all.filter((_, at) => !lines.has(at)),
  );
/** The same for the name of a range alone, such as `A1:C9`. Nothing when it is gone. */
export function movedRange(name: string, move: Move): string | undefined {
  const next = withPlaces(`=${name}`, move).slice(1);
  return next.includes('#') ? undefined : next;
}
export function rangeIn(name: string): Range | undefined {
  const tree = treeOf(`=${name}`);
  if (tree === undefined) return undefined;
  if ('spot' in tree) return { from: tree.spot, to: tree.spot };
  return 'range' in tree ? tree.range : undefined;
}
