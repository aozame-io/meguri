/** The rows of before in the tables of after, and what somebody has to say for it. */
import type { Diagram } from 'meguri/preact';

import { converted } from './convert';
import { kindOf } from './design';
import type { Organization, Row, Rows, Values } from './store';
import { askedOf, library, tablesOf, type Field, type Table } from './tables';
import { say } from './words';

/** A field for which some rows have nothing that it can take. */
export type Need = {
  readonly table: Table;
  readonly field: Field;
  /** The rows without a value where one is required, and those whose value is of no use there. */
  readonly empty: readonly string[];
  readonly unfit: readonly string[];
  /** One of those values. */
  readonly example: string;
};
export type Plan = {
  /** The rows of all tables, of those that are gone too: they have none. */
  readonly rows: Rows;
  readonly needs: readonly Need[];
  /** What the rows get in other words, or do not get by themselves. */
  readonly notes: readonly string[];
};
const isOther = (was: Field, is: Field): boolean =>
  kindOf(was) !== kindOf(is) || (is.isWhole && !was.isWhole && is.asks === 'number');

type Sides = {
  readonly old: Table;
  readonly now: Table;
  readonly turn: (value: string, was: Field, is: Field) => string | undefined;
};
/** One field of all rows of its table. */
function carried(rows: readonly Row[], field: Field, { old, now, turn }: Sides) {
  const was = old.fields.find(({ id }) => id === field.id);
  const values = rows.map(({ id, values: { [field.id]: value = '' } }) => {
    // A new field begins with what it has by itself, as in any database
    if (was === undefined) return { id, value, next: field.first };
    return { id, value, next: isOther(was, field) ? turn(value, was, field) : value };
  });
  const unfit = values.filter(({ next }) => next === undefined);
  const need: Need = {
    table: now,
    field,
    empty: field.isRequired ? values.flatMap(({ id, next }) => (next === '' ? [id] : [])) : [],
    unfit: unfit.map(({ id }) => id),
    example: unfit[0]?.value ?? '',
  };
  const changed = values.filter(({ value, next }) => next !== undefined && next !== value);
  const told = values.map(({ next = '' }) => next).filter((next) => next !== '');
  const twice = field.isUnique && was?.isUnique !== true ? told.length - new Set(told).size : 0;
  const name = say(`${now.title}: ${field.title}`, `「${now.title}」の「${field.title}」`);
  const notes = [
    was !== undefined && changed.length > 0
      ? say(
          `${name}: ${String(changed.length)} values are written in the new kind.`,
          `${name}の ${String(changed.length)} 件は、新しい種類に合わせて直します。`,
        )
      : '',
    twice > 0
      ? say(
          `${name}: ${String(twice)} rows have the value of another one. Say with JavaScript what they should be, or change them before.`,
          `${name}に、ほかと同じ値が ${String(twice)} 件あります。JavaScript で直すか、先にデータを直してください。`,
        )
      : '',
  ].filter((note) => note !== '');
  return { field: field.id, next: values.map(({ next = '' }) => next), need, notes };
}

/** What becomes of all rows when the database changes. A field that is only called otherwise keeps them: it goes by its id. */
export function planFor(
  { database, rows, organization }: { database: Diagram; rows: Rows; organization: Organization },
  next: Diagram,
): Plan {
  const [olds, nows] = [tablesOf(database), tablesOf(next)];
  const [before, after] = [olds, nows].map((tables) => library(tables, rows, organization));
  const turn: Sides['turn'] = (value, was, is) =>
    before && after ? converted(value, { was, is, before, after }) : undefined;
  const all = nows.map((now) => {
    const own = rows[now.id] ?? [];
    const old = olds.find(({ id }) => id === now.id);
    if (old === undefined) return { id: now.id, rows: own, needs: [], notes: [] };
    const fields = askedOf(now).map((field) => carried(own, field, { old, now, turn }));
    const valuesAt = (i: number): Values =>
      Object.fromEntries(fields.map(({ field, next: values }) => [field, values[i] ?? '']));
    const movedTo = (row: Row, i: number): Row => ({ ...row, values: valuesAt(i) });
    const moved = own.map(movedTo);
    return {
      id: now.id,
      rows: moved,
      needs: fields
        .map(({ need }) => need)
        .filter(({ empty, unfit }) => empty.length + unfit.length > 0),
      notes: fields.flatMap(({ notes }) => notes),
    };
  });
  return {
    rows: Object.fromEntries([
      ...olds.map(({ id }) => [id, []] as const),
      ...all.map((one) => [one.id, one.rows] as const),
    ]),
    needs: all.flatMap(({ needs }) => needs),
    notes: all.flatMap(({ notes }) => notes),
  };
}

/** The same with what somebody said for the fields, by their ids. What they left out is empty. */
export function filledIn({ rows, needs }: Plan, said: Values): Rows {
  const fillFor = (table: string) => {
    const own = needs.filter((need) => need.table.id === table);
    return (row: Row): Row => {
      const lacking = own.filter(({ empty, unfit }) => [...empty, ...unfit].includes(row.id));
      const filled = lacking.map(({ field: { id } }) => [id, said[id] ?? ''] as const);
      return { ...row, values: { ...row.values, ...Object.fromEntries(filled) } };
    };
  };
  return Object.fromEntries(
    Object.entries(rows).map(([table, own]) => [table, own.map(fillFor(table))]),
  );
}
