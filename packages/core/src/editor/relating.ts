/** What a line between two tables stands for: which column refers to which table, and what follows from it. */
import { withDatum } from '../about';
import { NO_THING, type ThingId } from '../brands';
import { ON_DELETE } from '../database/row';
import { mainKeyOf, type Column, type Database, type DataTable } from '../database/tables';
import { typeToRefer } from '../database/types';
import type { Line, Page } from '../model';
import { withKey, written } from './dataRows';
import type { TableChosen } from './dataTables';
import type { Editor } from './editor';
import { inserted, patched, removed } from './edits';

type RelatingOptions = {
  readonly database: () => Database;
  /** The column that is chosen, or that the chosen line stands for. */
  readonly chosen: () => TableChosen | undefined;
  readonly edit: (
    id: string,
    change: (page: Page) => Page,
    options?: Parameters<Editor['edit']>[1],
  ) => void;
  readonly wide: (page: Page, id: string) => Page;
  readonly lineTo: (page: Page, parent: DataTable, child: DataTable, column: Column) => Line;
};
export type Relation = {
  /** The table with the column, and the one that it refers to. */
  readonly child: DataTable;
  readonly parent: DataTable;
  /** Missing where several columns refer together, or none can be told. */
  readonly column: Column | undefined;
  readonly onDelete: string;
};

export function relating(
  editor: Editor,
  { database, chosen, edit, wide, lineTo }: RelatingOptions,
) {
  const isLine = (id: ThingId | undefined): boolean => editor.scene().lines.has(id ?? NO_THING);
  const linesOf = (id: ThingId): ThingId[] =>
    database()
      .references.filter(({ columns }) => columns.includes(id))
      .map((one) => one.id);
  /** The page in which that column refers to the table, instead of all that `gone` stands for; and its line. */
  const joinedTo = (
    page: Page,
    { child, parent, onDelete }: Omit<Relation, 'column'>,
    { column, gone }: { column: Column; gone: readonly ThingId[] },
  ): { page: Page; line: Line } => {
    const [target, ...more] = mainKeyOf(parent);
    // Both sides have to be of one type
    const type = target === undefined || more.length > 0 ? column.type : typeToRefer(target.type);
    const next = withKey({ ...column, type }, 'FK', true);
    const changed = wide(written(removed(page, gone), column.id, next), child.id);
    const others = child.columns.map((one) => (one.id === column.id ? next : one));
    const line = lineTo(changed, parent, { ...child, columns: others }, next);
    const kept = withDatum(line, ON_DELETE, onDelete === '' ? undefined : onDelete);
    return { page: inserted(changed, [kept]), line };
  };
  /** Without the lines of the column, and without its key. */
  const parted = (page: Page, table: string, column: Column): Page =>
    wide(
      written(removed(page, linesOf(column.id)), column.id, withKey(column, 'FK', false)),
      table,
    );
  /** What was chosen by its line has another one now. */
  const editTo = (table: string, change: (page: Page) => { page: Page; line: Line }): void => {
    const made = change(editor.page());
    const isByLine = isLine(editor.selection()[0]);
    edit(table, () => made.page, isByLine ? { select: [made.line.id] } : undefined);
  };
  /** What the chosen line stands for. */
  const relation = (): Relation | undefined => {
    const [id, ...others] = editor.selection();
    const { tables, references } = database();
    const found = others.length > 0 ? undefined : references.find((one) => one.id === id);
    const [child, parent] = [found?.from, found?.to].map((of) =>
      tables.find((table) => table.id === of),
    );
    if (found === undefined || child === undefined || parent === undefined) return undefined;
    const [only] = found.columns;
    const column =
      found.columns.length === 1 ? child.columns.find((one) => one.id === only) : undefined;
    return { child, parent, column, onDelete: found.onDelete ?? '' };
  };
  return {
    relation,
    /** Takes the chosen line away, and with it the key of what referred by it. `false` when it stands for nothing. */
    endRelation(): boolean {
      const now = relation();
      if (now?.column === undefined || editor.state().fixed) return false;
      const { child, column } = now;
      edit(child.id, (page) => parted(page, child.id, column), { select: [] });
      return true;
    },
    /** Lets the chosen column refer to a table, with a line from the key there; or to none. */
    referTo(id: string | undefined): void {
      const now = chosen();
      if (now?.column === undefined || now.refersTo === id) return;
      const { table, column, tables, onDelete } = now;
      const parent = tables.find((one) => one.id === id);
      if (parent === undefined) {
        edit(table.id, (page) => parted(page, table.id, column));
        return;
      }
      const all = { child: table, parent, onDelete };
      editTo(table.id, (page) => joinedTo(page, all, { column, gone: linesOf(column.id) }));
    },
    /** Lets another column of the same table refer to what the chosen line leads to. */
    referBy(id: ThingId): void {
      const [line = NO_THING] = editor.selection();
      const now = relation();
      const column = now?.child.columns.find((one) => one.id === id);
      if (now === undefined || column === undefined || now.column?.id === id) return;
      const gone = [line, ...linesOf(id)];
      editTo(now.child.id, (page) =>
        joinedTo(now.column === undefined ? page : parted(page, now.child.id, now.column), now, {
          column,
          gone,
        }),
      );
    },
    /** What becomes of the rows that refer to one that is deleted: `CASCADE`. Empty for what the database does by itself. */
    setOnDelete(what: string): void {
      const now = chosen();
      if (now?.column === undefined) return;
      const lines = linesOf(now.column.id);
      edit(now.table.id, (page) =>
        patched(page, lines, (thing) =>
          withDatum(thing, ON_DELETE, what === '' ? undefined : what),
        ),
      );
    },
  };
}
