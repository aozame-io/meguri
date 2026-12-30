/** Whether SQL that was written anew says what the drawing does. */
import { ThingId, sure } from '../brands';
import { columnOf, rowOfColumn } from '../database/row';
import { groupsIn } from '../database/writeSql';
import { keysSaid } from './sql';
import { readBack, typeSaid, valueSaid } from './sqlClauses';
import { mainOf } from './sqlLinks';
import { readAll } from './sqlRead';
import type { Wanted, WantedReference } from './sqlWanted';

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

export function saysAll(text: string, { tables, references, dialect }: Wanted): boolean {
  if (tables.length === 0) return false;
  const { tables: told, references: links, find } = readAll(text);
  const toldLinks = links.flatMap((one) => {
    const [from, to] = [find(one.from), find(one.to)];
    if (from === undefined || to === undefined) return [];
    const targets = one.targets.length === 0 ? mainOf(to) : one.targets;
    return [shown({ ...one, targets }, from.name, to.name)];
  });
  return (
    told.length === tables.length &&
    same(sorted(toldLinks), sorted(references.map((one) => shown(one, one.from, one.to)))) &&
    tables.every((table) => {
      const own = told.find(({ name }) => name === table.name);
      if (own === undefined) return false;
      const columns = own.columns.map((column) => {
        const now = columnOf(rowOfColumn({ ...column, keys: keysSaid(column) }));
        return { ...now, id: sure(ThingId, column.name) };
      });
      const groups = (kind: 'UK' | 'IX'): string[] =>
        listed(groupsIn(columns, kind).map(({ ids }) => ids));
      const hasNotes = dialect !== 'sqlite';
      return (
        same(
          columns.map(({ name, type, standard = '', note = '', keys }) => [
            name,
            type,
            standard,
            hasNotes ? note : '',
            keys.includes('NN'),
          ]),
          table.columns.map(({ name, type, standard, note, isNeeded }) => [
            name,
            type === '' ? '' : readBack(typeSaid(type)),
            standard === '' ? '' : readBack(valueSaid(standard)),
            hasNotes ? note : '',
            isNeeded,
          ]),
        ) &&
        same(mainOf(own), table.main) &&
        same(groups('UK'), listed(table.unique)) &&
        same(groups('IX'), listed(table.indexes)) &&
        (!hasNotes || same(columnOf(`x  (${own.note ?? ''})`).note ?? '', table.note))
      );
    })
  );
}
