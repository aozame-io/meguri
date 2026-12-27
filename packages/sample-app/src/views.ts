/**
 * Tables that are put together out of others, to look at. A view begins at one table and goes on to those that it refers to, so each row
 * of the first stays one row: nothing is counted twice, and where nothing is referred to its fields are empty (a left join).
 */
import type { Row, Rows, Values, View } from './store';
import { valueOf, type Field, type Table } from './tables';
import { say } from './words';

type Views = Readonly<Record<string, View>>;
/** How far a view goes from its table. */
const FAR = 3;
/** Names a field by the ids on the way to it: those of the columns that refer, and at last its own. */
const keyOf = (way: readonly string[]): string => way.join('/');

/** The fields of one table that a view can have. */
export type Group = {
  readonly key: string;
  /** How many tables lie before it. */
  readonly depth: number;
  /** Which column leads there, and from which table on. */
  readonly title: string;
  /** What the titles of the fields begin with. */
  readonly prefix: string;
  readonly fields: readonly Field[];
};
function groupsFrom(
  tables: readonly Table[],
  table: Table,
  { way, names }: { way: readonly string[]; names: readonly string[] },
): Group[] {
  const prefix = names.map((name) => say(`${name}: `, `${name}：`)).join('');
  const asSeen = (field: Field): Field => ({
    ...field,
    id: keyOf([...way, field.id]),
    title: `${prefix}${field.title}`,
    isRequired: false,
    isUnique: false,
    isKey: false,
  });
  // The number of a row of another table says nothing here
  const fields = table.fields
    .filter(({ isNumbered }) => way.length === 0 || !isNumbered)
    .map(asSeen);
  const others = table.fields.flatMap(({ id, title, refers }) => {
    const next = tables.find((one) => one.id === refers?.table);
    return next === undefined || way.length >= FAR
      ? []
      : groupsFrom(tables, next, { way: [...way, id], names: [...names, title] });
  });
  const title =
    names.length === 0
      ? table.title
      : say(`${names.join(', ')} (${table.title})`, `${names.join('：')}（${table.title}）`);
  return [{ key: keyOf([table.id, ...way]), depth: way.length, title, prefix, fields }, ...others];
}
/** All that a view of this table can have: its own fields, and those of the tables that it refers to. */
export const groupsAt = (tables: readonly Table[], id: string): Group[] => {
  const table = tables.find((one) => one.id === id);
  return table === undefined ? [] : groupsFrom(tables, table, { way: [], names: [] });
};
const chosenIn = ({ fields }: View, groups: readonly Group[]): Field[] =>
  groups.flatMap((group) => group.fields).filter(({ id }) => fields.includes(id));

/** What a new view begins with: all of its table, and what that refers to. What a row there is called is seen in the first already. */
export const firstFields = (tables: readonly Table[], id: string): string[] =>
  groupsAt(tables, id)
    .filter(({ depth }) => depth <= 1)
    .flatMap(({ fields }, i) => {
      const name =
        i === 0 ? undefined : fields.find(({ asks }) => asks === 'text' || asks === 'long');
      return fields.filter((field) => field !== name).map((field) => field.id);
    });

export type Seen = { readonly table: Table; readonly rows: readonly Row[] };
/** The views as tables with rows. One whose table is gone is missing. */
export function viewsAs(views: Views, tables: readonly Table[], rows: Rows): Seen[] {
  /** The rows of a table by what stands in one of its fields. */
  const found = new Map<string, Map<string, Row>>();
  const rowWith = (table: Table, field: Field, value: string): Row | undefined => {
    const key = keyOf([table.id, field.id]);
    const known =
      found.get(key) ??
      new Map((rows[table.id] ?? []).map((row) => [valueOf(row, field), row] as const));
    found.set(key, known);
    return known.get(value);
  };
  const follow = (table: Table, row: Row, [id, ...way]: readonly string[]): string => {
    const field = table.fields.find((one) => one.id === id);
    if (field === undefined) return '';
    const value = valueOf(row, field);
    if (way.length === 0 || value === '') return way.length === 0 ? value : '';
    const next = tables.find((one) => one.id === field.refers?.table);
    const target = next?.fields.find((one) => one.id === field.refers?.field);
    if (next === undefined || target === undefined) return '';
    const other = rowWith(next, target, value);
    return other === undefined ? '' : follow(next, other, way);
  };
  return Object.entries(views).flatMap(([id, view]): Seen[] => {
    const base = tables.find((one) => one.id === view.table);
    if (base === undefined) return [];
    const fields = chosenIn(view, groupsAt(tables, base.id));
    const valuesOf = (row: Row): Values =>
      Object.fromEntries(fields.map((field) => [field.id, follow(base, row, field.id.split('/'))]));
    const own = (rows[base.id] ?? []).map((row): Row => ({
      id: row.id,
      by: row.by,
      values: valuesOf(row),
    }));
    return [{ table: { id, title: view.name, fields }, rows: own }];
  });
}

/** The names of the views that go by a table, also on their way to another one. */
export const viewsOf = (views: Views, tables: readonly Table[], id: string): string[] => {
  const own = new Set(tables.find((table) => table.id === id)?.fields.map((field) => field.id));
  return Object.values(views)
    .filter(
      ({ table, fields }) =>
        table === id || fields.some((key) => own.has(key.split('/').at(-1) ?? '')),
    )
    .map(({ name }) => name);
};
/** What the views lose when the tables change. */
export const lostIn = (views: Views, before: readonly Table[], after: readonly Table[]): string[] =>
  Object.values(views).flatMap((view) => {
    const old = chosenIn(view, groupsAt(before, view.table));
    const left = new Set(chosenIn(view, groupsAt(after, view.table)).map(({ id }) => id));
    if (old.length > 0 && !after.some(({ id }) => id === view.table))
      return [
        say(
          `The view “${view.name}” has no table any more.`,
          `ビュー「${view.name}」は、元のテーブルがなくなり、見られなくなります。`,
        ),
      ];
    const gone = old.filter(({ id }) => !left.has(id)).map(({ title }) => title);
    return gone.length === 0
      ? []
      : [
          say(
            `The view “${view.name}” loses: ${gone.join(', ')}.`,
            `ビュー「${view.name}」から「${gone.join('」「')}」が外れます。`,
          ),
        ];
  });
