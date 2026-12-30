/** How one table comes to refer to another: the column, its line, and new tables that begin with both. */
import { middle, type Box, type Point } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { databaseIn, mainKeyOf, type Database, type DataTable } from '../database/tables';
import { routeFor } from '../file/fresh';
import { plain, richOf, type Page, type Thing } from '../model';
import type { AddingOptions } from './adding';
import { freeName } from './dataRows';
import type { Editor } from './editor';
import type { Side } from './edits';
import { freeFrom } from './growing';
import { joiningOf } from './joining';
import { WAYS } from './sideWays';
import { dataTable } from './templates';

/** How far from a table the next one stands. */
const BESIDE = 100;
/** How far a new table stays from the others at least. */
const ROOM = 20;
const withRoom = ({ x, y, width, height }: Box): Box => ({
  x: x - ROOM,
  y: y - ROOM,
  width: width + 2 * ROOM,
  height: height + 2 * ROOM,
});
/** What a line is drawn from and to, by their ids. */
type Ends = { readonly from: string | undefined; readonly to: string | undefined };
type ReferringOptions = Pick<AddingOptions, 'withNew' | 'put' | 'show' | 'sight'> & {
  readonly database: (page?: Page) => Database;
  /** An edit of the table with this id. */
  readonly edit: (
    id: string,
    change: (page: Page) => Page,
    options?: Parameters<Editor['edit']>[1],
  ) => void;
};
export function referring(
  editor: Editor,
  { show, withNew, put, sight, database, edit }: ReferringOptions,
) {
  const { lineTo, waiting, withReference } = joiningOf({
    database,
    measure: editor.measure,
    layer: () => editor.layer(),
    route: () => routeFor(editor.diagram()),
  });
  /** The table that a thing is, or is a column of. */
  const tableWith = (id: string | undefined): DataTable | undefined =>
    id === undefined
      ? undefined
      : database().tables.find(
          (table) => table.id === id || table.columns.some((column) => column.id === id),
        );
  const fits = (child: DataTable, parent: DataTable): boolean =>
    waiting(editor.page(), child, parent) !== undefined;
  const newTable = (): Thing[] => {
    const [table, ...rows] = dataTable();
    if (table === undefined) return [];
    const name = freeName(plain(table.text), database().tables);
    return [{ ...table, text: richOf(name) }, ...rows];
  };
  const tableBoxes = (): Box[] =>
    [...editor.scene().placed.values()].flatMap(({ shape, box }) => (shape.container ? [box] : []));
  /** Its name is what a new table needs first. */
  const nameNext = (id: string | undefined): void => {
    if (id === undefined) return;
    show();
    editor.set({ typing: id });
  };
  /** A new table that refers to one, with its middle where `placeFor` says for its size. */
  const addReferring = (parent: DataTable, placeFor: (size: Size) => Point): void => {
    const things = newTable();
    const [first] = things;
    if (first?.kind !== 'shape' || mainKeyOf(parent).length === 0) return;
    const { page, ids } = withNew(things, placeFor(first.box), undefined);
    const child = databaseIn(page).tables.find(({ id }) => ids.includes(id));
    const made = child && withReference(page, child, parent);
    if (child === undefined || made === undefined) return;
    editor.edit(() => made.page, { select: [child.id] });
    nameNext(child.id);
  };
  return {
    lineTo,
    withReference,
    waiting,
    /** A new table there, or in the middle of what is seen, whose name is typed next. */
    addTable(point?: Point): void {
      if (editor.state().fixed) return;
      const things = newTable();
      const [first] = things;
      if (first?.kind !== 'shape') return;
      const { width, height } = first.box;
      const { x, y } = middle(sight());
      const start = { x: x - width / 2, y: y - height / 2, width, height };
      // On top of another one it could not be read, even where there is no more room in sight
      const at = point ?? middle(freeFrom(start, tableBoxes().map(withRoom), false));
      put(withNew(things, at, undefined));
      nameNext(editor.selection()[0]);
    },
    /** Whether a line drawn from one thing to another can stand for a reference. To nothing, a new table comes there. */
    canRefer({ from, to }: Ends): boolean {
      const [first, second] = [tableWith(from), tableWith(to)];
      if (first === undefined || (to !== undefined && second === undefined)) return false;
      return mainKeyOf(first).length > 0 || (second !== undefined && fits(first, second));
    },
    /** Lets one table refer to another, as a line from the one to the other says: many there belong to one here. */
    refer({ from, to }: Ends, point?: Point): void {
      const [first, second] = [tableWith(from), tableWith(to)];
      if (first === undefined || editor.state().fixed) return;
      if (second === undefined) {
        if (point !== undefined) addReferring(first, () => point);
        return;
      }
      // Where the first one has the column for it already, it was drawn from there
      const isTurned = first.id !== second.id && !fits(second, first) && fits(first, second);
      const [parent, child] = isTurned ? [second, first] : [first, second];
      const made = withReference(editor.page(), child, parent);
      if (made === undefined) return;
      edit(child.id, () => made.page, { select: [made.column] });
      show();
    },
    /** A new table on that side of one, which refers to it. `false` when it is no table. */
    referOnSide(id: string, side: Side): boolean {
      const table = tableWith(id);
      const box = table && editor.scene().placed.get(table.id)?.box;
      if (table === undefined || box === undefined || editor.state().fixed) return false;
      const way = WAYS[side];
      addReferring(table, ({ width, height }) => {
        const start = {
          x: box.x + (box.width - width) / 2 + way.x * ((box.width + width) / 2 + BESIDE),
          y: box.y + (box.height - height) / 2 + way.y * ((box.height + height) / 2 + BESIDE),
          width,
          height,
        };
        return middle(freeFrom(start, tableBoxes(), way.x === 0));
      });
      return true;
    },
  };
}
