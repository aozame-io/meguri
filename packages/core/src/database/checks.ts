import { NO_THING, type ThingId } from '../brands';
import { has, mainKeyOf, type Database } from './tables';
/** What is not yet right in the tables of a database. */
import { typeWord } from './types';

export type DatabaseProblem = {
  readonly kind:
    | 'sameTable'
    | 'sameColumn'
    | 'noName'
    | 'noKey'
    | 'noType'
    | 'noReference'
    | 'noColumns'
    | 'otherType'
    | 'crowd';
  /** The table, the column or the line that it is about. */
  readonly id: ThingId;
  /** Its names: that of the table, and that of the column when it is about one. */
  readonly names: readonly string[];
};

/** All but the first of those that have the same name. */
function again<T extends { readonly name: string }>(all: readonly T[]): T[] {
  const seen = new Set<string>();
  return all.filter(({ name }) => {
    const key = name.toLowerCase();
    if (key === '' || !seen.has(key)) {
      seen.add(key);
      return false;
    }
    return true;
  });
}

export function problemsIn({ tables, references, crowds }: Database): DatabaseProblem[] {
  const columns = new Map(tables.flatMap((table) => table.columns.map((one) => [one.id, one])));
  const nameOf = new Map(tables.map(({ id, name }) => [id, name]));
  const joined = new Set(references.flatMap((one) => one.columns));
  const inTables = tables.flatMap((table): DatabaseProblem[] => {
    const told = (kind: DatabaseProblem['kind'], own = table.columns): DatabaseProblem[] =>
      own.map(({ id, name }) => ({ kind, id, names: [table.name, name] }));
    const whole = (kind: DatabaseProblem['kind'], is: boolean): DatabaseProblem[] =>
      is ? [{ kind, id: table.id, names: [table.name] }] : [];
    return [
      ...whole('noName', table.name === ''),
      ...whole('noKey', mainKeyOf(table).length === 0),
      ...told(
        'noName',
        table.columns.filter(({ name }) => name === ''),
      ),
      ...told('sameColumn', again(table.columns)),
      ...told(
        'noType',
        table.columns.filter(({ type }) => type === ''),
      ),
      ...told(
        'noReference',
        table.columns.filter((one) => has(one, 'FK') && !joined.has(one.id)),
      ),
    ];
  });
  const inLines = references.flatMap((one): DatabaseProblem[] => {
    const names = [nameOf.get(one.from) ?? '', nameOf.get(one.to) ?? ''];
    if (one.columns.length === 0) return [{ kind: 'noColumns', id: one.id, names }];
    return one.columns.flatMap((id, i) => {
      const [own, target] = [columns.get(id), columns.get(one.targets[i] ?? NO_THING)];
      if (own === undefined || target === undefined || own.type === '' || target.type === '')
        return [];
      return typeWord(own.type) === typeWord(target.type)
        ? []
        : [{ kind: 'otherType' as const, id, names: [names[0] ?? '', own.name] }];
    });
  });
  return [
    ...again(tables).map(({ id, name }) => ({ kind: 'sameTable' as const, id, names: [name] })),
    ...inTables,
    ...inLines,
    ...crowds.map((id) => ({ kind: 'crowd' as const, id, names: [] })),
  ];
}
