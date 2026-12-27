/** A change of the tables on a copy of the rows: what would come out, and what does not work. The DB itself stays as it is. */
import type { Diagram } from 'meguri/preact';

import { newlyWrong } from './check';
import { namedIn, plainRows, readRows } from './codeRows';
import { filledIn, planFor } from './migrate';
import { run, type Ran } from './sandbox';
import type { Organization, Row, Rows, Values } from './store';
import { library, tablesOf, valueOf, type Field } from './tables';
import { say } from './words';

export type Cell = {
  readonly row: string;
  readonly id: string;
  readonly field: string;
  readonly was: string;
  readonly is: string;
};
export type Outcome = {
  readonly id: string;
  readonly title: string;
  readonly cells: readonly Cell[];
  /** How many rows are new, and how many are gone. */
  readonly added: number;
  readonly gone: number;
};
export type Trial = {
  readonly rows: Rows;
  /** Why it cannot be applied. Nothing, if it can. */
  readonly wrong: readonly string[];
  readonly outcomes: readonly Outcome[];
};
type Way = {
  readonly database: Diagram;
  readonly rows: Rows;
  readonly organization: Organization;
  readonly next: Diagram;
  /** What somebody said for the values that do not fit, by the ids of the fields. */
  readonly said: Values;
  /** The function in the code, if there is some. */
  readonly code?: { readonly name: string; readonly text: string } | undefined;
  readonly by?: string | undefined;
};

function saysOf(ran: Exclude<Ran, { value: unknown }>, code: string): string {
  if ('isTooLong' in ran)
    return say(
      'The code did not come to an end, and was stopped.',
      'コードが終わらないので、止めました。',
    );
  const text = ran.text.includes('TypeError: async')
    ? say('The function must not be async.', 'async の関数は使えません。')
    : ran.text;
  if (ran.line === undefined || ran.line === 0) return text;
  // Where a bracket is missing, it is noticed only behind the code
  const lines = code.trimEnd().split('\n');
  const at = Math.min(ran.line, lines.length);
  const own = lines[at - 1]?.trim() ?? '';
  return say(`Line ${String(at)} (${own}): ${text}`, `${String(at)} 行目（${own}）：${text}`);
}

/** The highest number of a table that a row has or had, as far as others still name it. */
const highestIn =
  ({ database, rows }: Way) =>
  (table: string): number => {
    const own = (rows[table] ?? []).map(({ id }) => Number(id));
    const said = tablesOf(database).flatMap((one) =>
      one.fields
        .filter(({ refers }) => refers?.table === table)
        .flatMap((field) => (rows[one.id] ?? []).map((row) => Number(valueOf(row, field)))),
    );
    return [...own, ...said].reduce((most, one) => (one > most ? one : most), 0);
  };

function outcomesOf({ database, rows, organization, next }: Way, after: Rows): Outcome[] {
  const [olds, nows] = [tablesOf(database), tablesOf(next)];
  const [was, is] = [library(olds, rows, organization), library(nows, after, organization)];
  return nows.flatMap((now): Outcome[] => {
    const old = olds.find(({ id }) => id === now.id);
    const before = new Map((rows[now.id] ?? []).map((row) => [row.id, row]));
    const own = after[now.id] ?? [];
    const left = new Set(own.map(({ id }) => id));
    const fields = [
      ...now.fields,
      ...(old?.fields.filter(({ id }) => !now.fields.some((one) => one.id === id)) ?? []),
    ].filter(({ isNumbered }) => !isNumbered);
    const cellOf = (row: Row, field: Field): Cell[] => {
      const [oldField, nowField] = [old, now].map((table) =>
        table?.fields.find(({ id }) => id === field.id),
      );
      const oldRow = before.get(row.id);
      const cell = {
        row: row.id,
        id: field.id,
        field: field.title,
        was: oldField && oldRow ? was.says(oldField, valueOf(oldRow, oldField)) : '—',
        is: nowField ? is.says(nowField, valueOf(row, nowField)) : '—',
      };
      return cell.was === cell.is ? [] : [cell];
    };
    const cells = own.flatMap((row) => fields.flatMap((field) => cellOf(row, field)));
    const added = own.filter(({ id }) => !before.has(id)).length;
    const gone = [...before.keys()].filter((id) => !left.has(id)).length;
    return cells.length + added + gone === 0
      ? []
      : [{ id: now.id, title: now.title, cells, added, gone }];
  });
}

export async function tried(way: Way): Promise<Trial> {
  const { database, rows, next, said, code, by } = way;
  const before = { tables: tablesOf(database), rows };
  const moved = filledIn(planFor(way, next), said);
  const done = (all: Rows, wrong: readonly string[]): Trial => ({
    rows: all,
    wrong: [...wrong, ...newlyWrong(before, { tables: tablesOf(next), rows: all })],
    outcomes: outcomesOf(way, all),
  });
  if (code === undefined) return done(moved, []);
  const [olds, nows] = [namedIn(database), namedIn(next)];
  const input = [plainRows(nows, moved), plainRows(olds, rows)];
  const ran = await run(code.text, { name: code.name, input });
  if (!('value' in ran)) return { rows, wrong: [saysOf(ran, code.text)], outcomes: [] };
  const read = readRows(nows, ran.value, { rows: moved, highest: highestIn(way), by });
  return done(read.rows, read.wrong);
}
