/** Whether SQL that was written anew says what the drawing does. */
import { ThingId, sure } from '../brands';
import { columnOf, rowOfColumn } from '../database/row';
import type { Dialect } from '../database/types';
import { groupsIn } from '../database/writeSql';
import { keysSaid } from './sql';
import { readBack, typeSaid, valueSaid } from './sqlClauses';
import { mainOf } from './sqlLinks';
import { readAll, type SqlRead } from './sqlRead';
import type { Wanted, WantedColumn, WantedReference, WantedTable } from './sqlWanted';

const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a).toLowerCase() === JSON.stringify(b).toLowerCase();
const sorted = (all: readonly (readonly string[])[]): string[] =>
  all.map((one) => JSON.stringify(one).toLowerCase()).toSorted();
/** One column can be said to be unique more than once. */
const listed = (all: readonly (readonly string[])[]): string[] => {
  const lists = sorted(all);
  return lists.filter((one, i) => one.includes(',') || lists.indexOf(one) === i);
};
const pairs = (columns: readonly string[], targets: readonly string[]): string[] =>
  columns.map((name, i) => `${name} > ${targets[i] ?? ''}`).toSorted();
const shown = (one: Omit<WantedReference, 'from' | 'to'>, from: string, to: string): string[] => [
  from,
  to,
  ...pairs(one.columns, one.targets),
  one.onDelete ?? '',
  one.onUpdate ?? '',
];

/** How a language says types, values and notes, so that both sides can be compared. */
export type Words = {
  readonly read: (text: string) => SqlRead;
  /** The type and the value of a column. `isTold` for one that comes from the text. */
  readonly words: (
    column: Pick<WantedColumn, 'name' | 'type' | 'standard'>,
    table: WantedTable,
    isTold: boolean,
  ) => readonly [string, string];
  /** Nothing where notes cannot be read again. */
  readonly noteOf: ((note: string) => string) | undefined;
};
export const SQL_WORDS = (dialect: Dialect): Words => ({
  read: readAll,
  words: ({ type, standard }, _, isTold) =>
    isTold
      ? [type, standard]
      : [
          type === '' ? '' : readBack(typeSaid(type)),
          standard === '' ? '' : readBack(valueSaid(standard)),
        ],
  noteOf: dialect === 'sqlite' ? undefined : (note) => note,
});

export function saysAll(
  text: string,
  { tables, references }: Wanted,
  { read, words, noteOf }: Words,
): boolean {
  if (tables.length === 0) return false;
  const { tables: told, references: links, find } = read(text);
  const wantedLinks = sorted(references.map((one) => shown(one, one.from, one.to)));
  const toldLinks = links.flatMap((one) => {
    const [from, to] = [find(one.from), find(one.to)];
    if (from === undefined || to === undefined) return [];
    const targets = one.targets.length === 0 ? mainOf(to) : one.targets;
    const link = shown({ ...one, targets }, from.name, to.name);
    // What a relation says can be more than there are lines for
    const isExtra = one.isLoose === true && !wantedLinks.includes(sorted([link])[0] ?? '');
    return isExtra ? [] : [link];
  });
  return (
    told.length === tables.length &&
    same(sorted(toldLinks), wantedLinks) &&
    tables.every((table) => {
      const own = told.find(({ name }) => name === table.name);
      if (own === undefined) return false;
      const columns = own.columns.map((column) => {
        const now = columnOf(rowOfColumn({ ...column, keys: keysSaid(column) }));
        return { ...now, id: sure(ThingId, column.name) };
      });
      const groups = (kind: 'UK' | 'IX'): string[] =>
        listed(groupsIn(columns, kind).map(({ ids }) => ids));
      return (
        same(
          columns.map(({ name, type, standard = '', note = '', keys }) => [
            name,
            words({ name, type, standard }, table, true),
            noteOf === undefined ? '' : note,
            keys.includes('NN'),
          ]),
          table.columns.map(({ name, type, standard, note, isNeeded }) => [
            name,
            words({ name, type, standard }, table, false),
            noteOf?.(note) ?? '',
            isNeeded,
          ]),
        ) &&
        same(mainOf(own), table.main) &&
        same(groups('UK'), listed(table.unique)) &&
        same(groups('IX'), listed(table.indexes)) &&
        (noteOf === undefined ||
          same(columnOf(`x  (${own.note ?? ''})`).note ?? '', noteOf(table.note)))
      );
    })
  );
}
