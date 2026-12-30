/** Shapes of the list that are made of several things. */
import { NO_THING, type ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { newShape } from '../file/fresh';
import { richOf, type Shape, type Thing } from '../model';
import { INHERIT } from '../shapes/tableEdges';
import { CELL, ROW, TABLE } from '../shapes/tables';
import { newRow } from './dataRows';
import { freshShape, isScreen, NAMED_SCREEN, ROW_STACK, SECTION, sizeOf } from './newShapes';
import type { Stamp } from './softening';

export const UML_CLASS = 'umlClass';
export const TITLED_TABLE = 'titledTable';
export const LANE_TABLE = 'laneTable';
/** A table of a database, with its columns in rows. */
export const DATA_TABLE = 'dataTable';
export const ITEM_LIST = 'itemList';

const [WIDE, HIGH, GAP] = [160, 26, 8];

const box = (y: number, height: number): Box => ({ x: 0, y, width: WIDE, height });
function umlClass(title: string): Thing[] {
  const lane = newShape('swimlane', NO_THING, box(0, 3 * HIGH + GAP));
  const row = (y: number, text: string): Shape => {
    const shape = newShape('text', lane.id, box(y, HIGH));
    return {
      ...shape,
      text: richOf(text),
      textLook: {
        ...shape.textLook,
        align: 'left',
        valign: 'top',
        inset: { ...shape.textLook.inset, left: 6 },
      },
    };
  };
  const rule = newShape('line', lane.id, box(2 * HIGH, GAP));
  return [
    { ...lane, text: richOf(title), params: { ...lane.params, startSize: HIGH } },
    row(HIGH, '+ field: type'),
    { ...rule, look: { ...rule.look, strokeWidth: 1 } },
    row(2 * HIGH + GAP, '+ method(): type'),
  ];
}

/** A title over lines of text, one below the other. It gets longer with each that is put into it. */
function itemList(title: string): Thing[] {
  const list = newShape('swimlane', NO_THING, box(0, 4 * HIGH));
  const row = (i: number): Shape => {
    const shape = newShape('text', list.id, box(i * HIGH, HIGH));
    const inset = { ...shape.textLook.inset, left: 6 };
    return {
      ...shape,
      text: richOf(`${title} ${String(i)}`),
      textLook: { ...shape.textLook, align: 'left', inset },
      sizing: { width: 'fill' },
    };
  };
  return [
    {
      ...list,
      text: richOf(title),
      params: { ...list.params, startSize: HIGH },
      stack: ROW_STACK,
      sizing: { height: 'content' },
    },
    row(1),
    row(2),
    row(3),
  ];
}

export function dataTable(): Thing[] {
  const texts = ['PK  id: bigint = AUTO_INCREMENT', 'NN  name: varchar(255)'];
  const table = newShape('swimlane', NO_THING, {
    x: 0,
    y: 0,
    width: 240,
    height: (texts.length + 1) * HIGH,
  });
  // A name that a database takes as it is, whatever language the editor has
  const named: Shape = {
    ...table,
    text: richOf('table_name'),
    params: { ...table.params, startSize: HIGH },
    stack: ROW_STACK,
    sizing: { height: 'content' },
  };
  return [
    named,
    ...texts.map((text, i) => newRow(table.id, text, table.box.width, (i + 1) * HIGH)),
  ];
}

type TableForm = {
  rows: number;
  columns: number;
  cell: {
    width: number;
    height: number /** What a cell says. */;
    readonly says?: (row: number, column: number) => string;
  };
  /** How high the titles are; 0 for none. */
  head: number;
  /** With titles on the left of the rows and at the top of the columns, and cells that others are put into. */
  lanes?: boolean;
  /** What a cell says. */
  says?: (row: number, column: number) => string;
};
const CELL_SIZE = { width: 60, height: 40 };
const TABLES: Readonly<Record<string, TableForm>> = {
  [TABLE]: { rows: 3, columns: 3, cell: CELL_SIZE, head: 0 },
  [TITLED_TABLE]: { rows: 3, columns: 3, cell: CELL_SIZE, head: 30 },
  [LANE_TABLE]: { rows: 2, columns: 2, cell: { width: 120, height: 100 }, head: 40, lanes: true },
};

const titled = (shape: Shape, startSize: number): Shape => ({
  ...shape,
  params: { ...shape.params, startSize },
});
function laneCell(row: ThingId, at: Box, title: number): Shape {
  const lane = titled(newShape('swimlane', row, at), title);
  return {
    ...lane,
    foldable: false,
    look: { ...lane.look, fill: undefined, stroke: INHERIT },
    textLook: { ...lane.textLook, bold: false },
  };
}
/** A table with rows of cells, all empty. */
export function tableOf(
  title: string,
  { rows, columns, cell, head, lanes = false, says = () => '' }: TableForm,
): Thing[] {
  const left = lanes ? head : 0;
  const width = left + columns * cell.width;
  const table = newShape(TABLE, NO_THING, { x: 0, y: 0, width, height: head + rows * cell.height });
  const parts = Array.from({ length: rows }, (_, i): Shape[] => {
    const at = { x: 0, y: head + i * cell.height, width, height: cell.height };
    const row = titled(newShape(ROW, table.id, at), left);
    const cells = Array.from({ length: columns }, (__, j): Shape => {
      const place = { ...cell, x: left + j * cell.width, y: 0 };
      return lanes
        ? laneCell(row.id, place, i === 0 ? head : 0)
        : { ...newShape(CELL, row.id, place), text: richOf(says(i, j)) };
    });
    return [row, ...cells];
  });
  return [{ ...titled(table, head), text: richOf(head === 0 ? '' : title) }, ...parts.flat()];
}

/** What a shape of the list puts on the page: itself, or the things it is made of. */
export function stampOf(shape: string, name: string): Stamp {
  const table = TABLES[shape];
  if (table !== undefined) return tableOf(name, table);
  if (isScreen(shape)) {
    const fresh = freshShape(shape, NO_THING, { x: 0, y: 0, ...sizeOf(shape) });
    return [
      shape === SECTION || shape === NAMED_SCREEN
        ? { ...fresh, text: richOf(name) }
        : { ...fresh, name },
    ];
  }
  if (shape === DATA_TABLE) return dataTable();
  if (shape === ITEM_LIST) return itemList(name);
  return shape === UML_CLASS ? umlClass(name) : shape;
}
