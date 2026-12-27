/** The rows as code sees them: by the names of the tables and columns in the DB, with numbers as numbers and nothing as `null`. */
import { databaseOf, type Diagram } from 'meguri/preact';

import type { Row, Rows, Values } from './store';
import { tablesOf, type Field, type Table } from './tables';
import { say } from './words';

/** A row of a table whose rows have no number of their own is told apart by this. */
const ROW = '_row';
export type Named = {
  readonly table: Table;
  /** What the code calls it. */
  readonly name: string;
  readonly fields: readonly { readonly field: Field; readonly name: string }[];
};
/** No two of them may have the same name, and none can be without one. */
const apart = (names: readonly string[]): string[] =>
  names.map((name, i) => {
    const own = name === '' ? 'unnamed' : name;
    const before = names.slice(0, i).filter((one) => one === name).length;
    return before === 0 ? own : `${own}__${String(before + 1)}`;
  });
export function namedIn(diagram: Diagram): Named[] {
  const tables = tablesOf(diagram);
  const { tables: drawn } = databaseOf(diagram);
  const names = apart(drawn.map(({ name }) => name));
  return tables.map((table, i): Named => {
    const columns = apart((drawn[i]?.columns ?? []).map(({ name }) => name));
    return {
      table,
      name: names[i] ?? '',
      fields: table.fields.map((field, at) => ({ field, name: columns[at] ?? '' })),
    };
  });
}

type Plain = Readonly<Record<string, unknown>>;
type PlainRows = Readonly<Record<string, readonly Plain[]>>;
/** Numbers of rows are numbers there, as they are in a DB. */
function plainOf({ asks }: Field, value: string): string | number | boolean | null {
  if (value === '') return null;
  if (asks === 'yesNo') return value === 'true';
  const isNumber = (asks === 'number' || asks === 'row') && Number.isFinite(Number(value));
  return isNumber ? Number(value) : value;
}
export const plainRows = (names: readonly Named[], rows: Rows): PlainRows =>
  Object.fromEntries(
    names.map(({ table, name, fields }) => {
      const hasNumber = fields.some(({ field }) => field.isNumbered);
      const plain = ({ id, values }: Row): Plain =>
        Object.fromEntries([
          ...(hasNumber ? [] : [[ROW, Number(id)] as const]),
          ...fields.map(
            ({ field, name: column }) =>
              [
                column,
                field.isNumbered ? Number(id) : plainOf(field, values[field.id] ?? ''),
              ] as const,
          ),
        ]);
      return [name, (rows[table.id] ?? []).map(plain)] as const;
    }),
  );

const isPlain = (value: unknown): value is Plain =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date);
const shown = (value: unknown): string => {
  if (typeof value === 'object' && value !== null) return Array.isArray(value) ? '[…]' : '{…}';
  const text = String(value);
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
};
/** The value as it is kept, or nothing where it is of no use there. */
function keptOf({ asks }: Field, value: unknown): string | undefined {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return undefined;
    return value.toISOString().slice(0, asks === 'date' ? 10 : 16);
  }
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : undefined;
  if (typeof value === 'boolean') return asks === 'number' ? undefined : String(value);
  return typeof value === 'string' ? value : undefined;
}

export type Read = {
  readonly rows: Rows;
  /** What the code gave that no table can take. */
  readonly wrong: readonly string[];
};
type Before = {
  /** The rows as they would be without the code. */
  readonly rows: Rows;
  /** The highest number that a row of each table had. */
  readonly highest: (table: string) => number;
  readonly by?: string | undefined;
};
function readTable(
  { table, name, fields }: Named,
  given: readonly unknown[],
  before: Before,
): { rows: Row[]; wrong: string[] } {
  const wrong: string[] = [];
  const key = fields.find(({ field }) => field.isNumbered)?.name ?? ROW;
  const known = new Map((before.rows[table.id] ?? []).map((row) => [row.id, row]));
  const columns = new Set([ROW, ...fields.map((one) => one.name)]);
  const numbers = given.map((row) => (isPlain(row) ? Number(row[key] ?? 0) : 0));
  let next = Math.max(before.highest(table.id), ...numbers.filter(Number.isFinite));
  const taken = new Set<string>();
  const rows = given.flatMap((row, i): Row[] => {
    const where = say(`${name}, row ${String(i + 1)}`, `${name} の ${String(i + 1)} 行目`);
    if (!isPlain(row)) {
      wrong.push(
        say(
          `${where}: this is no row: ${shown(row)}`,
          `${where}：行ではありません（${shown(row)}）`,
        ),
      );
      return [];
    }
    const unknown = Object.keys(row).filter((column) => !columns.has(column));
    if (unknown.length > 0)
      wrong.push(
        say(
          `${where}: there is no column ${unknown.join(', ')}`,
          `${where}：${unknown.join('、')} という列はありません`,
        ),
      );
    const said = row[key];
    if (said === undefined || said === null) next += 1;
    const id = said === undefined || said === null ? String(next) : shown(said);
    if (!/^[1-9]\d*$/u.test(id) || taken.has(id))
      wrong.push(
        say(
          `${where}: ${key} is ${id}, which cannot be or is there twice`,
          `${where}：${key} の ${id} は、使えないか、ほかの行と同じです`,
        ),
      );
    taken.add(id);
    const values: Values = Object.fromEntries(
      fields
        .filter(({ field }) => !field.isNumbered)
        .map(({ field, name: column }) => {
          const kept = keptOf(field, row[column]);
          if (kept === undefined)
            wrong.push(
              say(
                `${where}: ${column} cannot be ${shown(row[column])}`,
                `${where}：${column} に ${shown(row[column])} は入れられません`,
              ),
            );
          return [field.id, kept ?? ''] as const;
        }),
    );
    const old = known.get(id);
    return [{ id, values, by: old === undefined ? before.by : old.by }];
  });
  return { rows, wrong };
}
/** What the code gave back, as the rows of the tables. */
export function readRows(names: readonly Named[], given: unknown, before: Before): Read {
  if (!isPlain(given))
    return {
      rows: before.rows,
      wrong: [
        say(
          'The code has to return all tables, as `db` has them.',
          'コードは、db と同じ形で全部のテーブルを返してください。',
        ),
      ],
    };
  const known = new Set(names.map(({ name }) => name));
  const unknown = Object.keys(given).filter((name) => !known.has(name));
  const all = names.map((one) => {
    const { [one.name]: rows } = given;
    const { id } = one.table;
    if (Array.isArray(rows)) return { id, ...readTable(one, rows, before) };
    const text = say(
      `${one.name} is no list of rows any more.`,
      `${one.name} が、行の並びではなくなっています。`,
    );
    return { id, rows: [], wrong: [text] };
  });
  return {
    rows: { ...before.rows, ...Object.fromEntries(all.map(({ id, rows }) => [id, rows] as const)) },
    wrong: [
      ...unknown.map((name) =>
        say(`There is no table ${name}.`, `${name} というテーブルはありません。`),
      ),
      ...all.flatMap(({ wrong }) => wrong),
    ],
  };
}
