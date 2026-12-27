/** A change of the tables on a copy of the rows: what would come out, and what does not work. The DB itself stays as it is. */
import type { Diagram } from 'meguri/preact';

import { newlyWrong } from './check';
import { namedIn, plainRows, readRows } from './codeRows';
import { changesIn } from './draft';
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
  /** The way back from there, tried too. */
  readonly back?: Back;
};
type Back =
  /** Nobody wrote it, and it does not go by itself. */
  | 'none'
  | {
      readonly wrong: readonly string[];
      /** How many values are not as before after both ways. */
      readonly others: number;
    };
/** The functions in the code: there, and back again. */
export const [UP, DOWN] = ['up', 'down'] as const;
export type Way = typeof UP | typeof DOWN;
export const hasDown = (code = ''): boolean => /\bdown\b/u.test(code);
type Move = {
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
  const missing = /ReferenceError: no (?<name>\w+)$/u.exec(ran.text)?.groups?.['name'];
  if (missing !== undefined)
    return say(`There is no function ${missing}.`, `${missing} という関数がありません。`);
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
  ({ database, rows }: Move) =>
  (table: string): number => {
    const own = (rows[table] ?? []).map(({ id }) => Number(id));
    const said = tablesOf(database).flatMap((one) =>
      one.fields
        .filter(({ refers }) => refers?.table === table)
        .flatMap((field) => (rows[one.id] ?? []).map((row) => Number(valueOf(row, field)))),
    );
    return [...own, ...said].reduce((most, one) => (one > most ? one : most), 0);
  };

function outcomesOf({ database, rows, organization, next }: Move, after: Rows): Outcome[] {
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
      // A row that is only called otherwise is still the same one to refer to
      const isSame =
        oldField?.asks === nowField?.asks &&
        oldRow !== undefined &&
        oldField !== undefined &&
        valueOf(oldRow, oldField) === valueOf(row, field);
      return isSame || cell.was === cell.is ? [] : [cell];
    };
    const cells = own.flatMap((row) => fields.flatMap((field) => cellOf(row, field)));
    const added = own.filter(({ id }) => !before.has(id)).length;
    const gone = [...before.keys()].filter((id) => !left.has(id)).length;
    return cells.length + added + gone === 0
      ? []
      : [{ id: now.id, title: now.title, cells, added, gone }];
  });
}

export async function tried(way: Move): Promise<Trial> {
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

async function triedBack(move: Move, rows: Rows, code?: string): Promise<Back> {
  const { database, next } = move;
  const isGone = changesIn(database, next).some(({ kind }) => kind === 'gone');
  if (!hasDown(code) && (code !== undefined || isGone)) return 'none';
  const { wrong, rows: again } = await tried({
    ...move,
    database: next,
    rows,
    next: database,
    said: {},
    code: code === undefined ? undefined : { name: DOWN, text: code },
  });
  // Without code, somebody says on the way what does not fit
  if (wrong.length > 0) return { wrong: code === undefined ? [] : wrong, others: 0 };
  const others = outcomesOf({ ...move, next: database }, again).map(
    ({ cells, added, gone }) => cells.length + added + gone,
  );
  return { wrong, others: others.reduce((sum, one) => sum + one, 0) };
}
/** With the way back from there, if this is the way there. */
export async function triedBoth(
  move: Omit<Move, 'code'>,
  name: Way,
  text?: string,
): Promise<Trial> {
  const there = await tried({ ...move, code: text === undefined ? undefined : { name, text } });
  if (name === DOWN || there.wrong.length > 0) return there;
  return { ...there, back: await triedBack(move, there.rows, text) };
}
