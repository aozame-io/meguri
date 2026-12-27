/** The tables of a database: their columns, and the lines between those that refer to each other. */
import { withDatum } from '../about';
import { problemsIn, type DatabaseProblem } from '../database/checks';
import { ON_DELETE, rowOfColumn, withNote, type ColumnKey, type ColumnText } from '../database/row';
import {
  databaseIn,
  has,
  mainKeyOf,
  namesFor,
  type Column,
  type Database,
  type DataTable,
} from '../database/tables';
import { typeToRefer } from '../database/types';
import { newLine, routeFor } from '../file/fresh';
import { newId } from '../id';
import { endAt, richOf, type Line, type Page } from '../model';
import { familyOf } from '../shapes/place';
import { BETWEEN_ROWS } from '../written/things';
import {
  freeName,
  newRow,
  signOf,
  widened,
  withKey,
  withRows,
  withSign,
  written,
} from './dataRows';
import type { Editor } from './editor';
import { inserted, patched, removed } from './edits';
import { isGroup, refitted } from './groups';

export type TableChosen = {
  readonly table: DataTable;
  /** The column that is chosen, when it is one. */
  readonly column: Column | undefined;
  /** The table that it refers to, and what becomes of its rows when those there are deleted. */
  readonly refersTo: string | undefined;
  readonly onDelete: string;
  /** All tables on the page, which a column can refer to. */
  readonly tables: readonly DataTable[];
};

export function dataTableCommands(editor: Editor, show: () => void) {
  let known: { things: Page['things']; found: Database } | undefined;
  const database = (page: Page = editor.page()): Database => {
    if (known?.things !== page.things) known = { things: page.things, found: databaseIn(page) };
    return known.found;
  };
  const chosen = (): TableChosen | undefined => {
    const [id, ...others] = editor.selection();
    if (id === undefined || others.length > 0) return undefined;
    const { tables, references } = database();
    const isIn = (one: DataTable): boolean =>
      one.id === id || editor.scene().family.byId.get(id)?.parent === one.id;
    const table = tables.find(isIn);
    if (table === undefined) return undefined;
    const column = table.columns.find((one) => one.id === id);
    const reference = column && references.find(({ columns }) => columns.includes(column.id));
    return {
      table,
      column,
      refersTo: reference?.to,
      onDelete: reference?.onDelete ?? '',
      tables,
    };
  };
  /** What a table with another size lies in goes along when it is a group. */
  const edit = (
    id: string,
    change: (page: Page) => Page,
    options?: Parameters<Editor['edit']>[1],
  ) => {
    const { byId } = editor.scene().family;
    const group = byId.get(byId.get(id)?.parent ?? '');
    editor.edit((page) => {
      const next = change(page);
      return isGroup(group) ? refitted(next, group.id) : next;
    }, options);
  };
  const wide = (page: Page, id: string): Page => widened(page, id, editor.measure);

  /** A line for a column that refers to a table: from the key there, or from the table where that has several or none. */
  const lineTo = (page: Page, parent: DataTable, child: DataTable, column: Column | undefined) => {
    const main = mainKeyOf(parent);
    const [only] = main;
    const isWhole = main.length !== 1 || only === undefined;
    const layer = familyOf(page.things).byId.get(child.id)?.parent ?? editor.layer();
    const isNeeded = column === undefined || has(column, 'NN') || has(column, 'PK');
    const isAlone =
      column !== undefined &&
      (has(column, 'UK') || (has(column, 'PK') && mainKeyOf(child).length === 1));
    const line = newLine(
      layer,
      endAt(isWhole ? parent.id : only.id),
      endAt(column?.id ?? child.id),
      routeFor(editor.diagram()),
    );
    return {
      ...line,
      ...BETWEEN_ROWS,
      start: signOf(isNeeded ? 'ERmandOne' : 'ERzeroToOne'),
      end: signOf(isAlone ? 'ERzeroToOne' : 'ERzeroToMany'),
    } satisfies Line;
  };
  return {
    /** The table that is chosen, or that the chosen column is in. */
    dataTable: chosen,
    /** Whether there are tables of a database on the page. */
    hasDataTables: (): boolean => database().tables.length > 0,
    /** What is not yet right in the tables of the page. */
    databaseProblems: (): readonly DatabaseProblem[] => problemsIn(database()),
    nameTable(change: { readonly name?: string; readonly note?: string }): void {
      const now = chosen();
      if (now === undefined) return;
      const { id, name, note } = now.table;
      const next = { name, note, ...change };
      edit(
        id,
        (page) =>
          wide(
            patched(page, [id], (thing) => ({
              ...thing,
              text: richOf(withNote(next.name.trim(), next.note)),
            })),
            id,
          ),
        { group: `${id} table ${Object.keys(change).join(' ')}` },
      );
    },
    /** Changes the chosen column. */
    changeColumn(change: Partial<Omit<ColumnText, 'keys'>>): void {
      const now = chosen();
      if (now?.column === undefined) return;
      const { table, column } = now;
      edit(table.id, (page) => wide(written(page, column.id, { ...column, ...change }), table.id), {
        group: `${column.id} column ${Object.keys(change).join(' ')}`,
      });
    },
    /** Gives the chosen column a key, or takes it away. Without its foreign key it refers to nothing. */
    keyColumn(key: ColumnKey, on: boolean): void {
      const now = chosen();
      if (now?.column === undefined) return;
      const { table, column } = now;
      const next = withKey(column, key, on);
      const all = database();
      edit(table.id, (page) => {
        const changed = wide(written(page, column.id, next), table.id);
        if (key !== 'FK' || on) return withSign(changed, all, next);
        const lines = all.references.filter(({ columns }) => columns.includes(column.id));
        return removed(
          changed,
          lines.map(({ id }) => id),
        );
      });
    },
    /** A new column below the chosen one, or below all. */
    addColumn(): void {
      const now = chosen();
      if (now === undefined || editor.state().fixed) return;
      const { table, column } = now;
      const width = editor.scene().placed.get(table.id)?.shape.box.width ?? 0;
      const text = rowOfColumn({ keys: [], name: freeName('column', table.columns), type: 'text' });
      const row = newRow(table.id, text, width);
      edit(
        table.id,
        (page) =>
          withRows(page, table.id, (rows) => {
            const at = rows.findIndex(({ id }) => id === column?.id);
            return at === -1 ? [...rows, row] : rows.toSpliced(at + 1, 0, row);
          }),
        { select: [row.id] },
      );
      show();
    },
    /** Takes the chosen column away. The last one stays: without any it is no table. */
    removeColumn(): void {
      const now = chosen();
      if (now?.column === undefined || now.table.columns.length < 2) return;
      const { table, column } = now;
      edit(
        table.id,
        (page) => withRows(page, table.id, (rows) => rows.filter(({ id }) => id !== column.id)),
        { select: [table.id] },
      );
    },
    canMoveColumn(by: 1 | -1): boolean {
      const now = chosen();
      const at = now?.table.columns.findIndex(({ id }) => id === now.column?.id) ?? -1;
      return at !== -1 && now?.table.columns[at + by] !== undefined;
    },
    moveColumn(by: 1 | -1): void {
      const now = chosen();
      if (now?.column === undefined) return;
      const { table, column } = now;
      edit(table.id, (page) =>
        withRows(page, table.id, (rows) => {
          const at = rows.findIndex(({ id }) => id === column.id);
          const row = rows[at];
          const to = at + by;
          return row === undefined || to < 0 || to >= rows.length
            ? rows
            : rows.toSpliced(at, 1).toSpliced(to, 0, row);
        }),
      );
    },
    /** Lets the chosen column refer to a table, with a line from the key there; or to none. */
    referTo(id: string | undefined): void {
      const now = chosen();
      if (now?.column === undefined || now.refersTo === id) return;
      const { table, column, tables } = now;
      const parent = tables.find((one) => one.id === id);
      const lines = database().references.filter(({ columns }) => columns.includes(column.id));
      const [target, ...more] = parent === undefined ? [] : mainKeyOf(parent);
      // Both sides have to be of one type
      const type = target === undefined || more.length > 0 ? column.type : typeToRefer(target.type);
      const next = withKey({ ...column, type }, 'FK', parent !== undefined);
      edit(table.id, (page) => {
        const bare = removed(
          page,
          lines.map((one) => one.id),
        );
        const changed = wide(written(bare, column.id, next), table.id);
        return parent === undefined
          ? changed
          : inserted(changed, [lineTo(changed, parent, table, next)]);
      });
    },
    /** What becomes of the rows that refer to one that is deleted: `CASCADE`. Empty for what the database does by itself. */
    setOnDelete(what: string): void {
      const now = chosen();
      if (now?.column === undefined) return;
      const { table, column } = now;
      const lines = database().references.filter(({ columns }) => columns.includes(column.id));
      edit(table.id, (page) =>
        patched(
          page,
          lines.map(({ id }) => id),
          (thing) => withDatum(thing, ON_DELETE, what === '' ? undefined : what),
        ),
      );
    },
    /** New columns in the chosen table that hold the key of another one, with the line between the two. */
    addReference(id: string): void {
      const now = chosen();
      const parent = now?.tables.find((one) => one.id === id);
      if (now === undefined || parent === undefined || editor.state().fixed) return;
      const { table } = now;
      const width = editor.scene().placed.get(table.id)?.shape.box.width ?? 0;
      const isOwn = table.id === id;
      const columns: Column[] = [];
      mainKeyOf(parent).forEach((target) => {
        // A table that refers to itself does not have its own key twice, and the first row of a tree has no parent
        const [name = target.name] = isOwn ? [`parent_${target.name}`] : namesFor(parent, target);
        columns.push({
          id: newId(),
          keys: isOwn ? ['FK'] : ['FK', 'NN'],
          name: freeName(name, [...table.columns, ...columns]),
          type: typeToRefer(target.type),
        });
      });
      const [first] = columns;
      if (first === undefined) return;
      const rows = columns.map((one) => ({
        ...newRow(table.id, rowOfColumn(one), width),
        id: one.id,
      }));
      edit(
        table.id,
        (page) => {
          const longer = wide(
            withRows(page, table.id, (old) => [...old, ...rows]),
            table.id,
          );
          const line = lineTo(longer, parent, table, columns.length === 1 ? first : undefined);
          return inserted(longer, [line]);
        },
        { select: [first.id] },
      );
      show();
    },
  };
}
