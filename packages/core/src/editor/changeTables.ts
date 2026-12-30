/** Changes the tables of a drawing without an editor on the page, such as from a list that an app has of them. */
import { NO_THING, type ThingId } from '../brands';
import type { ColumnKey, ColumnText } from '../database/row';
import { databaseOf, type Database } from '../database/tables';
import { lettersHere } from '../draw/text';
import type { Diagram } from '../model';
import { createCommands } from './commands';
import { createEditor } from './editor';

/** What can be done to the tables of a drawing. Tables and columns are named by the ids that `databaseOf` gives. */
export type TableChanges = {
  /** The tables as they are by now. */
  readonly now: () => Database;
  /** A new table on a free place, with a key and a name as its columns. Returns its id. */
  readonly addTable: () => ThingId;
  readonly changeTable: (
    id: ThingId,
    change: { readonly name?: string; readonly note?: string },
  ) => void;
  /** Takes a table away, and the lines at it. */
  readonly removeTable: (id: ThingId) => void;
  /** A new column at the end of a table. Returns its id. */
  readonly addColumn: (table: ThingId) => ThingId;
  readonly changeColumn: (id: ThingId, change: Partial<Omit<ColumnText, 'keys'>>) => void;
  /** Gives a column a key or takes it away: `NN` for one that has to be filled in. */
  readonly setKey: (id: ThingId, key: ColumnKey, on: boolean) => void;
  /** Lets a column refer to a table, or to none. It gets the type of the key there. */
  readonly setReference: (id: ThingId, table: ThingId | undefined) => void;
  /** One further up, or down. */
  readonly moveColumn: (id: ThingId, by: 1 | -1) => void;
  /** Takes a column away. The last one of a table stays. */
  readonly removeColumn: (id: ThingId) => void;
};

/** The drawing with other tables on its first page. The one that is given stays as it is. */
export function changeTables(diagram: Diagram, change: (tables: TableChanges) => void): Diagram {
  const editor = createEditor(diagram, {
    measure: lettersHere(),
    onChange: () => undefined,
    onDraw: () => undefined,
    only: () => 'database',
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => '',
    visit: () => undefined,
    only: () => 'database',
  });
  const [first] = diagram.pages;
  if (first !== undefined) editor.showPage(first.id);
  commands.fit();
  const now = (): Database => databaseOf(editor.diagram());
  const chosen = (): ThingId => editor.selection()[0] ?? NO_THING;
  const choose = (id: ThingId): void => {
    const { tables } = now();
    const isThere = tables.some(
      (table) => table.id === id || table.columns.some((column) => column.id === id),
    );
    if (!isThere) throw new RangeError(`the drawing has no table or column ${id}`);
    editor.select([id]);
  };
  change({
    now,
    addTable() {
      commands.addTable();
      return chosen();
    },
    changeTable(id, to) {
      choose(id);
      commands.nameTable(to);
    },
    removeTable(id) {
      choose(id);
      commands.remove();
    },
    addColumn(table) {
      choose(table);
      commands.addColumn();
      return chosen();
    },
    changeColumn(id, to) {
      choose(id);
      commands.changeColumn(to);
    },
    setKey(id, key, on) {
      choose(id);
      commands.keyColumn(key, on);
    },
    setReference(id, table) {
      choose(id);
      commands.referTo(table);
    },
    moveColumn(id, by) {
      choose(id);
      commands.moveColumn(by);
    },
    removeColumn(id) {
      choose(id);
      commands.removeColumn();
    },
  });
  return editor.diagram();
}
