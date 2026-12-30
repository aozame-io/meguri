/** The numbers, colors and lines of the cells of a table: found by their places, changed, and moved with the rows and columns. */
import { Color, sure } from '../brands';
import { linear, partsOf } from '../draw/dark';
import { MOST } from '../outside';
import { amountText } from './amount';
import { columnAt, spotName, type CellAxis, type Cells } from './cells';
import type { CellLook, LookPart, NumberMark } from './look';
import type { Worths } from './worth';

type LookRow = readonly (CellLook | undefined)[];
/** By row and column. Rows and cells that are as usual may be missing. */
type Grid = readonly (LookRow | undefined)[];

const placeIn = (name: string): { row: number; column: number } => {
  const { letters = '', digits = '' } =
    /^(?<letters>[A-Z]+)(?<digits>\d+)$/u.exec(name)?.groups ?? {};
  return { row: Number(digits) - 1, column: columnAt(letters) };
};
/** The same look is the same object, so that a hundred thousand cells of a column need no more room than one. */
const same = new Map<string, CellLook>();
const keyOf = ({ number, digits, fill, lines }: CellLook): string =>
  JSON.stringify([number, digits, fill, lines]);
/** The look without what says nothing; nothing when nothing is left. */
export function lookOf(look: CellLook): CellLook | undefined {
  const { number, digits, fill, lines } = look;
  const clean = {
    ...(number !== undefined && { number }),
    ...(digits !== undefined && { digits }),
    ...(fill !== undefined && fill !== 'none' && { fill }),
    ...(lines !== undefined && lines !== '' && { lines }),
  };
  if (Object.keys(clean).length === 0) return undefined;
  const key = keyOf(clean);
  const known = same.get(key);
  if (known !== undefined) return known;
  if (same.size > 10_000) same.clear();
  same.set(key, clean);
  return clean;
}

const grids = new WeakMap<readonly LookPart[], Grid>();
function gridOf({ looks }: Cells): Grid {
  if (looks === undefined) return [];
  const known = grids.get(looks);
  if (known !== undefined) return known;
  const grid: (CellLook | undefined)[][] = [];
  // Somebody may have written a part of millions of cells: those far behind are not looked at
  let left: number = MOST.cells;
  looks.forEach(({ cells, ...look }) => {
    const [from = '', to = from] = cells.split(':');
    const [a, b] = [placeIn(from), placeIn(to)];
    const [first, last] = [Math.min(a.column, b.column), Math.max(a.column, b.column)];
    const wide = Math.min(last, MOST.columns - 1) - first + 1;
    const top = Math.min(a.row, b.row);
    const tall = Math.min(Math.max(a.row, b.row), MOST.rows - 1) - top + 1;
    const rows = Math.max(0, Math.min(tall, Math.floor(left / Math.max(1, wide))));
    left -= rows * Math.max(0, wide);
    Array.from({ length: rows }, (_, i) => top + i).forEach((row) => {
      const line = grid[row] ?? [];
      grid[row] = line;
      Array.from({ length: Math.max(0, wide) }, (_, j) => first + j).forEach((column) => {
        const before = line[column];
        line[column] = lookOf(before === undefined ? look : { ...before, ...look });
      });
    });
  });
  grids.set(looks, grid);
  return grid;
}
export const lookAt = (cells: Cells, row: number, column: number): CellLook | undefined =>
  cells.looks === undefined ? undefined : gridOf(cells)[row]?.[column];

type Block = { top: number; bottom: number; left: number; right: number; look: CellLook };
/** As few parts as say the same: cells side by side that are alike, and those below them. */
function partsFor(grid: Grid): readonly LookPart[] {
  const done: Block[] = [];
  let open = new Map<string, Block>();
  [...grid].forEach((row, at) => {
    const next = new Map<string, Block>();
    let run: Block | undefined;
    const close = (): void => {
      if (run === undefined) return;
      const key = `${String(run.left)}-${String(run.right)}-${keyOf(run.look)}`;
      const above = open.get(key);
      if (above === undefined) {
        done.push(run);
      } else {
        above.bottom = at;
      }
      next.set(key, above ?? run);
      run = undefined;
    };
    [...(row ?? [])].forEach((look, column) => {
      if (run !== undefined && look === run.look && run.right === column - 1) run.right = column;
      else {
        close();
        if (look !== undefined) run = { top: at, bottom: at, left: column, right: column, look };
      }
    });
    close();
    open = next;
  });
  // oxlint-disable-next-line oxc/no-map-spread -- the look is shared by all cells that look so
  return done.map(({ top, bottom, left, right, look }): LookPart => {
    const [from, to] = [
      spotName({ row: top, column: left }),
      spotName({ row: bottom, column: right }),
    ];
    return { cells: from === to ? from : `${from}:${to}`, ...look };
  });
}
export function withGrid(cells: Cells, grid: Grid): Cells {
  const looks = partsFor(grid);
  const { looks: _, ...rest } = cells;
  if (looks.length === 0) return rest;
  grids.set(looks, grid);
  return { ...rest, looks };
}

/** Gives cells another look. `to` is asked for each of them, with the look that it has. */
export function withLooks(
  cells: Cells,
  rows: readonly number[],
  columns: readonly number[],
  to: (look: CellLook, i: number, j: number) => CellLook | undefined,
): Cells {
  const grid = [...gridOf(cells)];
  const changed: number[] = [];
  rows.forEach((row, i) => {
    const line = [...(grid[row] ?? [])];
    columns.forEach((column, j) => {
      const next = to(line[column] ?? {}, i, j);
      const look = next && lookOf(next);
      if (look === line[column]) return;
      line[column] = look;
      changed.push(row);
    });
    grid[row] = line;
  });
  return changed.length > 0 ? withGrid(cells, grid) : cells;
}

/** The looks after lines came or went, or changed their places. `change` gets the lines of before, and gives those of now. */
export function withMovedLooks(
  before: Cells,
  after: Cells,
  axis: CellAxis,
  change: <T>(lines: readonly (T | undefined)[]) => readonly (T | undefined)[],
): Cells {
  if (before.looks === undefined) return after;
  const grid = gridOf(before);
  const taken = <T>(all: readonly (T | undefined)[]) => change([...all]);
  return withGrid(
    after,
    axis === 'row' ? taken(grid) : Array.from(grid, (row) => row && taken(row)),
  );
}

const SIDES = ['t', 'r', 'b', 'l'] as const;
type Side = (typeof SIDES)[number];
const linesWith = (look: CellLook, side: Side, isOn: boolean): CellLook => ({
  ...look,
  lines: SIDES.filter((one) => (one === side ? isOn : look.lines?.includes(one) === true)).join(''),
});
/** Lines around each cell, around all of them together, below them, or none. */
export const LINE_WAYS = ['all', 'around', 'below', 'none'] as const;
export type LineWay = (typeof LINE_WAYS)[number];
export function withLinesDrawn(
  cells: Cells,
  rows: readonly number[],
  columns: readonly number[],
  way: LineWay,
): Cells {
  const [low, far] = [rows.length - 1, columns.length - 1];
  const next = withLooks(cells, rows, columns, (look, i, j) => {
    if (way === 'all') return { ...look, lines: 'trbl' };
    if (way === 'none') return { ...look, lines: '' };
    if (way === 'below') return i === low ? linesWith(look, 'b', true) : look;
    const edges: [Side, boolean][] = [
      ['t', i === 0],
      ['r', j === far],
      ['b', i === low],
      ['l', j === 0],
    ];
    return edges.reduce((now, [side, isOn]) => (isOn ? linesWith(now, side, true) : now), look);
  });
  if (way !== 'none') return next;
  // A line between two cells may be of the one beside
  const [top = 0, left = 0] = [rows[0], columns[0]];
  const [bottom, right] = [rows.at(-1) ?? 0, columns.at(-1) ?? 0];
  const beside = [
    { rows: [top - 1], columns, side: 'b' },
    { rows: [bottom + 1], columns, side: 't' },
    { rows, columns: [left - 1], side: 'r' },
    { rows, columns: [right + 1], side: 'l' },
  ] as const;
  return beside.reduce(
    (now, one) =>
      one.rows.some((row) => row < 0) || one.columns.some((column) => column < 0)
        ? now
        : withLooks(now, one.rows, one.columns, (look) => linesWith(look, one.side, false)),
    next,
  );
}

/** A cent more or less is seen, and money without cents has none. */
const COINS: ReadonlySet<NumberMark | undefined> = new Set(['$', '€', '£']);
const formats = new Map<string, Intl.NumberFormat>();
function formatOf(least: number, most: number, isGrouped: boolean): Intl.NumberFormat {
  const key = `${String(least)}-${String(most)}-${String(isGrouped)}`;
  const known = formats.get(key);
  if (known !== undefined) return known;
  const made = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: least,
    maximumFractionDigits: most,
    useGrouping: isGrouped,
  });
  formats.set(key, made);
  return made;
}
/** The number as it is seen with that look. */
export function numberSeen(value: number, { number, digits }: CellLook): string {
  if (number === undefined && digits === undefined) return amountText(value);
  const isShare = number === '%';
  // The digits after the twelfth are of the machine
  const plain = Number((isShare ? value * 100 : value).toPrecision(12));
  const least = digits ?? (COINS.has(number) && !Number.isInteger(plain) ? 2 : 0);
  const most = digits ?? (isShare ? 1 : number === ',' ? 10 : number === undefined ? 0 : 2);
  const said = formatOf(least, most, number !== undefined && !isShare).format(Math.abs(plain));
  const sign = plain < 0 && /[1-9]/u.test(said) ? '-' : '';
  return isShare
    ? `${sign}${said}%`
    : `${sign}${number === undefined || number === ',' ? '' : number}${said}`;
}
/** What is seen in a cell: a number that has a look, or what it says. */
export function seenIn(cells: Cells, worths: Worths, row: number, column: number): string {
  const look = lookAt(cells, row, column);
  if (look?.number === undefined && look?.digits === undefined) return worths.shown(row, column);
  const worth = worths.at(row, column);
  return typeof worth === 'number' ? numberSeen(worth, look) : worths.shown(row, column);
}
/** How many digits are seen behind the point. */
export const digitsIn = (seen: string): number =>
  /\.(?<part>\d+)\D*$/u.exec(seen)?.groups?.['part']?.length ?? 0;

/** Black or white, whichever is read better on that color. */
export function inkOn(fill: string): Color | undefined {
  const [r, g, b] = partsOf(fill)?.rgb.map(linear) ?? [];
  if (r === undefined || g === undefined || b === undefined) return undefined;
  return sure(Color, 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff');
}
