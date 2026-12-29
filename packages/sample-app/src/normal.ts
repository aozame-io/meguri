/** Tables in which nothing is said twice: names that are chosen again and again have a table of their own, and so has what belongs to one row several times. */
import { changeTables, type Diagram } from 'meguri/preact';

import { STATES, TITLES, type Records } from './approvals';
import { kindOf, withField, withTableFor } from './design';
import type { Fresh, Rows } from './store';
import { nameOf, tablesOf, valueOf, type Asks, type Table } from './tables';
import { say } from './words';

export const refersTo = (table: string): string =>
  kindOf({ asks: 'row', refers: { table, field: '' } });

type Wanted = {
  /** What the table is called, and its column. */
  readonly title: string;
  readonly column: string;
  readonly names: readonly string[];
};
export const STATE_NAMES: Wanted = {
  title: TITLES.state,
  column: say('State', '状態名'),
  names: [STATES.waits, STATES.back, STATES.done],
};
export type Names = {
  readonly table: string;
  /** The numbers of the rows, by what these are called. */
  readonly ids: ReadonlyMap<string, string>;
  /** What still has to come in there. */
  readonly fresh: readonly Fresh[];
};
/** Whether nothing but a name has to be said there. */
export const isOfNames = ({ fields }: Table): boolean =>
  fields[0]?.isNumbered === true &&
  fields[1]?.asks === 'text' &&
  fields.slice(2).every(({ isRequired }) => !isRequired);
/** The database with a table for the names. One that is called so is used on, or that with the id. */
export function withNames(
  database: Diagram,
  rows: Rows,
  { title, column, names, id }: Wanted & { readonly id?: string },
): Names & { readonly database: Diagram } {
  const there = tablesOf(database).find(
    (table) => (id === undefined ? table.title === title : table.id === id) && isOfNames(table),
  );
  const made =
    there === undefined
      ? withTableFor(database, title, [{ title: column, asks: 'text', refers: undefined }])
      : { database, id: there.id };
  const table = there ?? tablesOf(made.database).find((one) => one.id === made.id);
  const [key, name] = table?.fields ?? [];
  if (table === undefined || key === undefined || name === undefined)
    throw new Error('there is no table for names');
  const ids = new Map(
    (rows[table.id] ?? []).map((row) => [nameOf(table, row), valueOf(row, key)] as const),
  );
  const missing = [...new Set(names)].filter((one) => one !== '' && !ids.has(one));
  return {
    database: made.database,
    table: table.id,
    ids,
    fresh: missing.map((one) => ({ table: table.id, values: { [name.id]: one } })),
  };
}

export const RECORDS = say('Approvals', '承認の記録');
/** The columns of what is noted down with each press: one row can be sent back and approved more than once. */
export const RECORD_TITLES = {
  by: say('Decided by', '承認した人'),
  result: say('Result', '結果'),
  comment: TITLES.comment,
  at: say('When', '日時'),
} as const;
export const recordsIn = ({ id: table, fields }: Table): Records => {
  const [number = '', of = '', by = '', result = '', comment = '', at = ''] = fields.map(
    ({ id }) => id,
  );
  return { table, number, of, by, result, comment, at };
};
const asks = (title: string, kind: Asks) => ({ title, asks: kind, refers: undefined });
const refers = (title: string, table: string) => ({
  title,
  asks: 'row' as const,
  refers: { table, field: '' },
});
/** The database with a table for that. `members` is where the people are. */
export function withRecords(
  database: Diagram,
  of: Table,
  {
    title,
    states,
    members,
  }: { readonly title: string; readonly states: string; readonly members: string | undefined },
): { readonly database: Diagram; readonly records: Records } {
  const { by, result, comment, at } = RECORD_TITLES;
  const made = withTableFor(database, title, [
    refers(of.title, of.id),
    members === undefined ? asks(by, 'text') : refers(by, members),
    refers(result, states),
    asks(comment, 'long'),
    asks(at, 'time'),
  ]);
  const table = tablesOf(made.database).find(({ id }) => id === made.id);
  if (table === undefined) throw new Error('there is no table for the records');
  const records = recordsIn(table);
  return {
    records,
    database: changeTables(made.database, (changes) => changes.setKey(records.of, 'NN', true)),
  };
}
/** The columns that say how something stands. Who asks for it and whose turn it is are chosen, where there is something to choose from. */
export function withStanding(
  database: Diagram,
  table: string,
  { states, titles, members }: { states: string; titles?: string; members?: string },
) {
  const kindFor = (one: string | undefined): string => (one === undefined ? 'text' : refersTo(one));
  const by = withField(database, { table, kind: kindFor(members), title: TITLES.by });
  const state = withField(by.database, { table, kind: refersTo(states), title: TITLES.state });
  const turn = withField(state.database, { table, kind: kindFor(titles), title: TITLES.turn });
  return { database: turn.database, by: by.id, state: state.id, turn: turn.id };
}
