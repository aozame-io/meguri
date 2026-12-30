import { NO_THING, type ThingId } from './brands';
import { rowOfColumn, withNote } from './database/row';
/** What is not the same about the tables of a database in two states of a page: told by columns and references, not by shapes. */
import {
  databaseIn,
  type Column,
  type Database,
  type DataTable,
  type Reference,
} from './database/tables';
import type { Page, Thing } from './model';

/** One line about the name of a table, a column, or what a line refers to. */
export type RowChange = {
  readonly id: ThingId;
  readonly kind: 'new' | 'gone' | 'changed';
  /** As it is written in the table: `FK, NN user_id: int`. Of a line: `orders.user_id → users.id`. */
  readonly was?: string;
  readonly now?: string;
};
export type TablesApart = {
  /** The table that a column stands in. The shapes of these are not told of by themselves. */
  readonly tableOf: ReadonlyMap<ThingId, ThingId>;
  /** By the id of a table or a line. */
  readonly rows: ReadonlyMap<ThingId, readonly RowChange[]>;
  /** Tables with the same columns in another order. */
  readonly turned: ReadonlySet<ThingId>;
};

const tidy = (text: string): string => text.replaceAll(/\s+/gu, ' ').trim();
const columnSaid = (column: Column): string => tidy(rowOfColumn(column));
const titleSaid = ({ name, note }: DataTable): string => tidy(withNote(name, note));
const idsOf = (all: readonly { readonly id: ThingId }[]): Set<ThingId> =>
  new Set(all.map(({ id }) => id));

type Named = { readonly id: ThingId; readonly name: string };
/** Those that have another id now, as in a file that was written anew, by the name that only one has on each side. */
function sameByName(was: readonly Named[], now: readonly Named[]): [ThingId, ThingId][] {
  const [before, after] = [idsOf(was), idsOf(now)];
  const [lost, come] = [
    was.filter(({ id }) => !after.has(id)),
    now.filter(({ id }) => !before.has(id)),
  ];
  return lost.flatMap((one): [ThingId, ThingId][] => {
    const [found, second] = come.filter(({ name }) => name === one.name);
    const isOnly = lost.filter(({ name }) => name === one.name).length === 1;
    return found === undefined || second !== undefined || !isOnly || one.name === ''
      ? []
      : [[one.id, found.id]];
  });
}
const joins = ({ from, to, columns, targets }: Reference, idOf: (id: ThingId) => string): string =>
  JSON.stringify([from, to, ...columns, NO_THING, ...targets].map(idOf));

function withId(thing: Thing, idOf: (id: ThingId) => ThingId): Thing {
  const own = { ...thing, id: idOf(thing.id) };
  if (own.kind === 'layer') return own;
  const placed = own.parent === undefined ? own : { ...own, parent: idOf(own.parent) };
  if (placed.kind !== 'line') return placed;
  const { from, to } = placed;
  return {
    ...placed,
    from: from.thing === undefined ? from : { ...from, thing: idOf(from.thing) },
    to: to.thing === undefined ? to : { ...to, thing: idOf(to.thing) },
  };
}
const asNamed = (all: readonly Reference[], idOf: (id: ThingId) => ThingId): Named[] =>
  all.map((one) => ({ id: one.id, name: joins(one, idOf) }));
/** The earlier page, in which a table, a column or a reference has the id that it has now. */
export function sameNamed(was: Page, now: Page): Page {
  const [before, after] = [databaseIn(was), databaseIn(now)];
  const known = new Map(sameByName(before.tables, after.tables));
  const taken = idsOf(was.things);
  const idOf = (id: ThingId): ThingId => known.get(id) ?? id;
  before.tables
    .flatMap((table) => {
      const next = after.tables.find(({ id }) => id === idOf(table.id));
      return next === undefined ? [] : sameByName(table.columns, next.columns);
    })
    .forEach(([from, to]) => {
      known.set(from, to);
    });
  sameByName(
    asNamed(before.references, idOf),
    asNamed(after.references, (id) => id),
  ).forEach(([from, to]) => {
    known.set(from, to);
  });
  known.forEach((to, from) => {
    if (taken.has(to)) known.delete(from);
  });
  return known.size === 0 ? was : { ...was, things: was.things.map((one) => withId(one, idOf)) };
}

function rowsApart(old: DataTable | undefined, table: DataTable): RowChange[] {
  const had = old?.columns ?? [];
  const [was, now] = [old === undefined ? undefined : titleSaid(old), titleSaid(table)];
  return [
    ...(was === undefined || was === now
      ? []
      : [{ id: table.id, kind: 'changed' as const, was, now }]),
    ...table.columns.flatMap((column): RowChange[] => {
      const { id } = column;
      const past = had.find((one) => one.id === id);
      const said = columnSaid(column);
      if (past === undefined) return [{ id, kind: 'new', now: said }];
      const before = columnSaid(past);
      return before === said ? [] : [{ id, kind: 'changed', was: before, now: said }];
    }),
    ...had.flatMap((past): RowChange[] =>
      table.columns.some(({ id }) => id === past.id)
        ? []
        : [{ id: past.id, kind: 'gone', was: columnSaid(past) }],
    ),
  ];
}
const shared = ({ columns }: DataTable, other: DataTable): string =>
  columns.flatMap(({ id }) => (other.columns.some((one) => one.id === id) ? [id] : [])).join(' ');
const isTurned = (old: DataTable, table: DataTable): boolean =>
  shared(old, table) !== shared(table, old);

/** `orders.user_id → users.id`, with what becomes of the rows. */
function referenceSaid({ tables }: Database, one: Reference): string {
  const sideOf = (id: string, columns: readonly string[]): string => {
    const table = tables.find((other) => other.id === id);
    const names = columns.flatMap(
      (column) => table?.columns.find((other) => other.id === column)?.name ?? [],
    );
    const name = table?.name ?? '';
    if (names.length === 0) return name;
    return `${name}.${names.length === 1 ? names.join('') : `(${names.join(', ')})`}`;
  };
  const rules = [
    one.onDelete === undefined ? '' : ` ON DELETE ${one.onDelete}`,
    one.onUpdate === undefined ? '' : ` ON UPDATE ${one.onUpdate}`,
  ];
  return `${sideOf(one.from, one.columns)} → ${sideOf(one.to, one.targets)}${rules.join('')}`;
}
function referencesApart(before: Database, after: Database): [ThingId, RowChange[]][] {
  const [was, now] = [before, after].map(
    ({ references }) => new Map(references.map((one) => [one.id, one])),
  );
  return [...new Set([...(was?.keys() ?? []), ...(now?.keys() ?? [])])].flatMap(
    (id): [ThingId, RowChange[]][] => {
      const [old, own] = [was?.get(id), now?.get(id)];
      // One that only follows the new name of a table is as it was
      if (JSON.stringify(old) === JSON.stringify(own)) return [];
      const kind = old === undefined ? 'new' : own === undefined ? 'gone' : 'changed';
      return [
        [
          id,
          [
            {
              id,
              kind,
              ...(old === undefined ? {} : { was: referenceSaid(before, old) }),
              ...(own === undefined ? {} : { now: referenceSaid(after, own) }),
            },
          ],
        ],
      ];
    },
  );
}

const rowsIn = (all: readonly DataTable[]): [ThingId, ThingId][] =>
  all.flatMap(({ id, columns }) => columns.map((one): [ThingId, ThingId] => [one.id, id]));
const EMPTY = { things: [] };
export function tablesApart(was: Page | undefined, now: Page | undefined): TablesApart {
  const [before, after] = [databaseIn(was ?? EMPTY), databaseIn(now ?? EMPTY)];
  const [had, here] = [idsOf(was?.things ?? []), idsOf(now?.things ?? [])];
  const isStill = ({ id }: DataTable): boolean =>
    !here.has(id) || after.tables.some((one) => one.id === id);
  const pairs = after.tables.map((table) => ({
    table,
    old: before.tables.find(({ id }) => id === table.id),
  }));
  return {
    tableOf: new Map([
      ...rowsIn(before.tables.filter(isStill)).filter(([id]) => !here.has(id)),
      ...rowsIn(after.tables),
    ]),
    rows: new Map([
      // What is new as a whole is seen on the page
      ...pairs.flatMap(({ table, old }): [ThingId, RowChange[]][] =>
        had.has(table.id) ? [[table.id, rowsApart(old, table)]] : [],
      ),
      ...referencesApart(before, after),
    ]),
    turned: new Set(
      pairs.flatMap(({ table, old }) => (old && isTurned(old, table) ? [table.id] : [])),
    ),
  };
}
