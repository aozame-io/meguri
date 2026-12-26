/** The lines between the cells of a table and around them, and rows and columns that are as large as each other. */
import type { Page, Shape } from '../model';
import { hasLine, INHERIT, OPPOSITE, type Side } from '../shapes/tableEdges';
import { CELL_LINES, cellAt, coveredIn, ownSize, spanOf, type Grid } from '../shapes/tables';
import { byIds, type Part, type TableAxis } from './tableEdits';

const SIDES = ['top', 'right', 'bottom', 'left'] as const satisfies readonly Side[];
/** Which lines of the chosen cells: a side of all of them together, or those between and around them. */
export const CELL_LINE_KINDS = ['all', 'inner', 'outer', 'none', ...SIDES] as const;
export type CellLines = (typeof CELL_LINE_KINDS)[number];

type Placed = { readonly cell: Shape; readonly row: number; readonly column: number };
const visible = (grid: Grid): Placed[] =>
  grid.cells.flatMap((cells, row) =>
    cells.flatMap((cell, column) => (cell.hidden ? [] : [{ cell, row, column }])),
  );
const upTo = (count: number): number[] => Array.from({ length: count }, (_, i) => i);

/** All cells that touch another one on a side. */
function touching(grid: Grid, { cell, row, column }: Placed, side: Side): Shape[] {
  const span = spanOf(cell);
  const places = {
    top: () => upTo(span.columns).map((i) => [row - 1, column + i] as const),
    bottom: () => upTo(span.columns).map((i) => [row + span.rows, column + i] as const),
    left: () => upTo(span.rows).map((i) => [row + i, column - 1] as const),
    right: () => upTo(span.rows).map((i) => [row + i, column + span.columns] as const),
  }[side]();
  const found = places.flatMap(([r, c]) => {
    const at = cellAt(grid, r, c);
    const owner = at === undefined ? undefined : coveredIn(grid).get(at);
    return (owner === undefined ? at : cellAt(grid, ...owner)) ?? [];
  });
  return [...new Set(found)];
}

/** Whether a side of a cell is one of the part, and not between two cells of it. */
function isOuter({ row, column }: Part, one: Placed, side: Side): boolean {
  const span = spanOf(one.cell);
  if (side === 'top') return one.row <= row[0];
  if (side === 'left') return one.column <= column[0];
  return side === 'bottom'
    ? one.row + span.rows - 1 >= row[1]
    : one.column + span.columns - 1 >= column[1];
}
const chosenIn = ({ grid, row, column }: Part): Placed[] =>
  visible(grid).filter(
    (one) =>
      one.row >= row[0] && one.row <= row[1] && one.column >= column[0] && one.column <= column[1],
  );

/** Whether the part has a line all along one of its sides. */
export const isLined = (part: Part, side: Side): boolean =>
  chosenIn(part)
    .filter((one) => isOuter(part, one, side))
    .every(({ cell, row, column }) => hasLine({ grid: part.grid, row, column }, cell, side));

/** The lines of all cells as they are seen: the sides that have none. */
function missing(grid: Grid): Map<string, Set<Side>> {
  const all = visible(grid);
  const placeOf = new Map(all.map((one) => [one.cell.id, one]));
  const isDrawn = (one: Placed, side: Side): boolean =>
    hasLine({ grid, row: one.row, column: one.column }, one.cell, side);
  return new Map(
    all.map((one) => [
      one.cell.id,
      new Set(
        SIDES.filter(
          (side) =>
            // A merged cell has several others beside it, and there may be a line only at some of them
            !isDrawn(one, side) &&
            !touching(grid, one, side).some((next) => {
              const place = placeOf.get(next.id);
              return place !== undefined && isDrawn(place, OPPOSITE[side]);
            }),
        ),
      ),
    ]),
  );
}

const WHICH: Readonly<Record<'all' | 'inner' | 'outer' | 'none', (isEdge: boolean) => boolean>> = {
  all: () => true,
  none: () => true,
  inner: (isEdge) => !isEdge,
  outer: (isEdge) => isEdge,
};
/** What the table draws itself is from now on said by its cells, as they looked. */
function byCell(cell: Shape, table: Shape, off: ReadonlySet<Side>): Shape {
  const { look, params } = cell;
  const { top: _, right: __, bottom: ___, left: ____, ...others } = params;
  const isDone = table.params[CELL_LINES] === 1;
  const isOwn = look.stroke !== INHERIT && look.stroke !== '#000000';
  const { strokeWidth, dash } = table.look;
  return {
    ...cell,
    look: isDone || isOwn ? look : { ...look, stroke: INHERIT, strokeWidth, dash },
    params: { ...others, ...Object.fromEntries(Array.from(off, (side) => [side, 0])) },
  };
}

/** The page with those lines of the part drawn or not. A side that has its line all along loses it. */
export function withCellLines(page: Page, part: Part, lines: CellLines): Page {
  const { grid } = part;
  const off = missing(grid);
  const isSide = lines !== 'all' && lines !== 'inner' && lines !== 'outer' && lines !== 'none';
  const isOn = isSide ? !isLined(part, lines) : lines !== 'none';
  const isMeant = (one: Placed, side: Side): boolean => {
    const isEdge = isOuter(part, one, side);
    return isSide ? side === lines && isEdge : WHICH[lines](isEdge);
  };
  chosenIn(part).forEach((one) => {
    SIDES.filter((side) => isMeant(one, side)).forEach((side) => {
      // One that says no is enough for no line, but for a line both have to say yes
      if (isOn) {
        off.get(one.cell.id)?.delete(side);
        touching(grid, one, side).forEach((next) => {
          off.get(next.id)?.delete(OPPOSITE[side]);
        });
      } else off.get(one.cell.id)?.add(side);
    });
  });
  const { table } = grid;
  const { rowLines: _, columnLines: __, ...params } = table.params;
  return byIds(page, [
    { ...table, params: { ...params, [CELL_LINES]: 1 } },
    ...visible(grid).map(({ cell }) => byCell(cell, table, off.get(cell.id) ?? new Set())),
  ]);
}

const withSize = (shape: Shape, size: { width: number } | { height: number }): Shape => ({
  ...shape,
  box: { ...shape.box, ...size },
});

/** The chosen rows as high as each other, or the columns as wide, in the room that they have. */
export function withEvenLines(page: Page, { grid, ...part }: Part, axis: TableAxis): Page {
  const [from, to] = part[axis];
  const count = to - from + 1;
  if (axis === 'row') {
    const rows = grid.rows.slice(from, to + 1);
    const height = rows.reduce((sum, { box }) => sum + box.height, 0) / count;
    return byIds(
      page,
      rows.map((row) => withSize(row, { height })),
    );
  }
  const first = (grid.cells[0] ?? []).slice(from, to + 1);
  const width = first.reduce((sum, cell) => sum + ownSize(cell).width, 0) / count;
  // The others in a column follow the one that is changed
  const changed = visible(grid).filter(
    ({ cell, column }) => column >= from && column <= to && spanOf(cell).columns === 1,
  );
  return byIds(
    page,
    changed.map(({ cell }) => withSize(cell, { width })),
  );
}
