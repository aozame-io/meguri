/** Changes of the tables that are made in lists and on boards, without their drawing. */
import { changeTables, type Diagram, type TableChanges } from 'meguri/preact';

import type { Asks, Field, Table } from './tables';
import { say } from './words';

/** What a field can ask for, and the column that keeps it. That of another table is by its id. */
const KINDS = [
  { asks: 'text', title: say('Short text', '1 行の文字'), type: 'varchar(255)' },
  { asks: 'long', title: say('Long text', '複数行の文字'), type: 'text' },
  { asks: 'number', title: say('Number', '数字'), type: 'decimal(10, 2)' },
  { asks: 'date', title: say('Date', '日付'), type: 'date' },
  { asks: 'time', title: say('Date and time', '日時'), type: 'timestamp' },
  { asks: 'yesNo', title: say('Checkbox', 'チェックボックス'), type: 'boolean' },
] as const satisfies readonly { asks: Asks; title: string; type: string }[];
const REFERS = 'table:';

export type KindOf = { readonly id: string; readonly title: string };
/** A value that is filled in, … */
export const KINDS_TO_FILL: readonly KindOf[] = KINDS.map(({ asks, title }) => ({
  id: asks,
  title,
}));
/** … or a row of one of the tables. */
export const choicesFor = (tables: readonly Table[]): KindOf[] =>
  tables.map(({ id, title }) => ({
    id: `${REFERS}${id}`,
    title: say(`Choose from “${title}”`, `「${title}」から選ぶ`),
  }));
/** All that can be asked for. */
export const kindsFor = (tables: readonly Table[]): KindOf[] => [
  ...KINDS_TO_FILL,
  ...choicesFor(tables),
];
export const kindOf = ({ asks, refers }: Pick<Field, 'asks' | 'refers'>): string => {
  if (refers !== undefined) return `${REFERS}${refers.table}`;
  // A database knows no organization: it keeps the name
  return asks === 'name' ? 'text' : asks;
};

/** A title that none of them has: with a number behind it, if need be. */
export function freeTitle(
  title: string,
  others: readonly ({ readonly title: string } | { readonly name: string })[],
): string {
  const taken = new Set(others.map((one) => ('title' in one ? one.title : one.name)));
  const numbered = [title, ...others.map((_, i) => `${title} ${String(i + 2)}`)];
  return numbered.find((one) => !taken.has(one)) ?? title;
}

function setKind(changes: TableChanges, id: string, kind: string): void {
  // The table that was to be chosen from may be gone, or not said yet
  if (kind.startsWith(REFERS)) {
    const table = kind.slice(REFERS.length);
    if (!changes.now().tables.some((one) => one.id === table)) return;
    changes.setReference(id, table);
    return;
  }
  const type = KINDS.find(({ asks }) => asks === kind)?.type;
  if (type === undefined) return;
  changes.setReference(id, undefined);
  // What stood there by itself was for the kind of before
  changes.changeColumn(id, { type, standard: '' });
}
/** Titles are the descriptions in the drawing: a name there has to do for a database. */
const addTo = (changes: TableChanges, table: string, title: string, kind: string): string => {
  const id = changes.addColumn(table);
  changes.changeColumn(id, { note: title });
  setKind(changes, id, kind);
  return id;
};

type Made = { readonly database: Diagram; readonly id: string };
const made = (database: Diagram, change: (changes: TableChanges) => string): Made => {
  let id = '';
  const next = changeTables(database, (changes) => {
    id = change(changes);
  });
  return { database: next, id };
};
/** A new table: a number for each row, and a name. */
function begun(changes: TableChanges, title: string): { table: string; name: string } {
  const table = changes.addTable();
  changes.changeTable(table, { note: title });
  const { columns = [] } = changes.now().tables.find(({ id }) => id === table) ?? {};
  const [id = '', name = ''] = columns.map((column) => column.id);
  changes.changeColumn(id, { note: say('No.', '番号') });
  changes.changeColumn(name, { note: say('Name', '名前') });
  return { table, name };
}
export const withField = (
  database: Diagram,
  { table, kind, title }: { table: string; kind: string; title: string },
): Made => made(database, (changes) => addTo(changes, table, title, kind));

/** A new table with a column for each of the fields, or with one for a name. */
export const withTableFor = (
  database: Diagram,
  title: string,
  fields: readonly Pick<Field, 'title' | 'asks' | 'refers'>[],
): Made =>
  made(database, (changes) => {
    const { table, name } = begun(changes, title);
    fields.forEach((field) => {
      addTo(changes, table, field.title, kindOf(field));
    });
    if (fields.length > 0) changes.removeColumn(name);
    return table;
  });

type FieldChange = { title?: string; kind?: string; isRequired?: boolean };
export const withChange = (
  database: Diagram,
  id: string,
  { title, kind, isRequired }: FieldChange,
): Diagram =>
  changeTables(database, (changes) => {
    if (title !== undefined) changes.changeColumn(id, { note: title });
    if (kind !== undefined) setKind(changes, id, kind);
    if (isRequired !== undefined) changes.setKey(id, 'NN', isRequired);
  });
export const withTitle = (database: Diagram, table: string, title: string): Diagram =>
  changeTables(database, (changes) => changes.changeTable(table, { note: title }));
export const withoutField = (database: Diagram, id: string): Diagram =>
  changeTables(database, (changes) => changes.removeColumn(id));
export const withoutTable = (database: Diagram, table: string): Diagram =>
  changeTables(database, (changes) => changes.removeTable(table));
