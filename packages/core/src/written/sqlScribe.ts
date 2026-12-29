/** The SQL of a drawing with all that was changed on the page. */
import { columnOf, rowOfColumn, type ColumnText } from '../database/row';
import { databaseIn, has, type Column } from '../database/tables';
import type { Dialect } from '../database/types';
import { groupsIn } from '../database/writeSql';
import type { Thing } from '../model';
import type { Keyed } from './keys';
import type { Scope, Scribed } from './scribe';
import { keysSaid } from './sql';
import { saysAll } from './sqlCheck';
import { linesOn, linksIn, mainOf, rowName, type Link, type Matched } from './sqlLinks';
import { mended } from './sqlMend';
import { readAll, type SqlRead } from './sqlRead';
import type { Renamed } from './sqlRenamed';
import { scriptOf, textOf } from './sqlScript';
import { sameName } from './sqlTokens';
import type { Wanted, WantedReference, WantedTable } from './sqlWanted';

/** Which database a text is for, by words that only one of them has. */
function dialectOf(text: string): Dialect {
  if (/\bAUTOINCREMENT\b|\bPRAGMA\b|\bWITHOUT\s+ROWID\b/iu.test(text)) return 'sqlite';
  return /`|\bAUTO_INCREMENT\b|\bENGINE\s*=|\bCOMMENT\s*=?\s*'/iu.test(text) ? 'mysql' : 'postgres';
}
/** The first of each name: SQL cannot have a second one. */
function firstOfName<T extends { readonly name: string }>(all: readonly T[]): T[] {
  const names = new Set<string>();
  return all.filter(({ name }) => {
    const id = name.toLowerCase();
    if (id === '' || names.has(id)) return false;
    names.add(id);
    return true;
  });
}
/** The names that a text has for what it told, by the keys of that. */
function namesByKey({ things, names }: Keyed): {
  things: Map<string, string>;
  lines: Map<string, number>;
} {
  const found = { things: new Map<string, string>(), lines: new Map<string, number>() };
  things.forEach(({ id, told }) => {
    const [name, line] = [names.things.get(id), names.lines.get(id)];
    if (told?.key === undefined) return;
    if (name !== undefined) found.things.set(told.key, name);
    if (line !== undefined) found.lines.set(told.key, Number(line));
  });
  return found;
}

const NOTHING_READ: SqlRead = {
  tables: [],
  references: [],
  left: new Map(),
  find: () => undefined,
};
/** The text, which can be an empty one, for the tables in the scope. */
export function scribedTables(
  text: string,
  { things }: Scope,
  old: Keyed,
  read: (text: string) => Keyed | undefined,
): Scribed | undefined {
  const reading = text === '' ? NOTHING_READ : readAll(text);
  const known = namesByKey(old);
  const tableByName = new Map(reading.tables.map((table) => [table.name, table]));
  const taken = new Set<string>();
  /** What the text calls a thing on the page. A second one with the same key is a copy. */
  const nameOf = new Map(
    things.flatMap(({ id, told }): [string, string][] => {
      const name = known.things.get(told?.key ?? '');
      if (name === undefined || taken.has(name)) return [];
      taken.add(name);
      return [[id, name]];
    }),
  );
  const shown = things.map((thing): Thing => ({ ...thing, hidden: false }));
  const sure = new Set([...nameOf].flatMap(([id, name]) => (tableByName.has(name) ? [id] : [])));
  const now = databaseIn({ things: shown }, sure);
  const isKnown = ({ id }: { readonly id: string }): number => (nameOf.has(id) ? 0 : 1);
  const tables = firstOfName(now.tables.toSorted((a, b) => isKnown(a) - isKnown(b)));

  const matched = new Map<string, Matched>();
  const wantedNames = new Map<string, string>();
  const drawn = tables.map((one) => {
    const table = tableByName.get(nameOf.get(one.id) ?? '');
    const own = (table?.columns ?? []).map(({ name }) => name);
    const oldName = (id: string): string | undefined =>
      own.find((name) => table !== undefined && nameOf.get(id) === rowName(table.name, name));
    const all = firstOfName(
      one.columns.toSorted(
        (a, b) => Number(oldName(a.id) === undefined) - Number(oldName(b.id) === undefined),
      ),
    );
    const columns = one.columns.filter((column) => all.includes(column));
    const names = new Map(
      columns.flatMap(({ id }) => {
        const name = oldName(id);
        return name === undefined ? [] : [[id, name] as const];
      }),
    );
    const left = new Set(own).difference(new Set(names.values()));
    // Of an older drawing they are known by what they are called
    columns.forEach(({ id, name }) => {
      if (names.has(id) || !left.delete(name)) return;
      names.set(id, name);
    });
    matched.set(one.id, { table, columns: names });
    wantedNames.set(one.id, one.name);
    columns.forEach(({ id, name }) => {
      wantedNames.set(id, name);
    });
    return { ...one, columns, table, names, left: [...left] };
  });

  const wantedTables = drawn.map(({ name, note = '', columns, table, names }): WantedTable => {
    const called = (kind: 'UK' | 'IX'): string[][] =>
      groupsIn(columns, kind).map(({ ids }) => ids.map((id) => wantedNames.get(id) ?? ''));
    const label = table && columnOf(`x  (${table.note ?? ''})`).note;
    return {
      name,
      note,
      ...(table === undefined ? {} : { was: { note: label ?? '' } }),
      columns: columns.map((column) => {
        const before = table?.columns.find((one) => one.name === names.get(column.id));
        const was = before && columnOf(rowOfColumn({ ...before, keys: keysSaid(before) }));
        return {
          ...saidOf(column),
          isNeeded: has(column, 'NN') && !has(column, 'PK'),
          ...(was === undefined ? {} : { was: saidOf(was) }),
        };
      }),
      main: columns.filter((column) => has(column, 'PK')).map((column) => column.name),
      unique: called('UK'),
      indexes: called('IX'),
    };
  });
  const renames = drawn.flatMap(({ name, columns, table, names }): Renamed[] =>
    table === undefined
      ? []
      : [
          {
            was: table.name,
            now: name,
            columns: new Map(
              columns.flatMap(({ id, name: own }) => {
                const before = names.get(id);
                return before === undefined || before === own ? [] : [[before, own] as const];
              }),
            ),
          },
        ],
  );
  const stays = new Set(drawn.map(({ table }) => table));
  const { lines, references } = linesOn(things, now, {
    old,
    known: known.lines,
    links: linksIn(reading),
    matched,
    wantedNames,
  });
  const wanted: Wanted = {
    dialect: dialectOf(text),
    tables: wantedTables,
    references,
    renames,
    gone: reading.tables.flatMap((table) => (stays.has(table) ? [] : [table.name])),
    goneIn: new Map(
      drawn.flatMap(({ table, left }) =>
        table === undefined ? [] : [[table.name, left] as const],
      ),
    ),
  };
  const next = textOf(mended(scriptOf(text), wanted));
  // All of them were taken away. What else the text says is still there
  if (tables.length === 0) return { text: next, keys: new Map() };
  if (!saysAll(next, wanted)) return undefined;
  const told = read(next);
  return (
    told && {
      text: next,
      keys: keysFor(told, linksIn(readAll(next)), { drawn, lines, references }),
    }
  );
}
const saidOf = ({ name, type, standard = '', note = '' }: ColumnText) => ({
  name,
  type,
  standard: standard.toUpperCase() === 'NULL' ? '' : standard,
  note,
});

type Drawn = {
  readonly drawn: readonly {
    readonly id: string;
    readonly name: string;
    readonly columns: readonly Column[];
  }[];
  readonly lines: readonly string[];
  readonly references: readonly WantedReference[];
};
/** Whether two lists have the same names in them. */
const isOf = (all: readonly string[], others: readonly string[]): boolean =>
  all.length === others.length && all.every((name) => others.some((one) => sameName(one, name)));
/** The keys for what is on the page, of the things that the new text tells. */
function keysFor(
  told: Keyed,
  links: readonly Link[],
  { drawn, lines, references }: Drawn,
): Map<string, string> {
  const keyOf = new Map(told.things.map(({ id, told: own }) => [id, own?.key ?? '']));
  const byName = new Map(
    [...told.names.things].map(([id, name]) => [name.toLowerCase(), keyOf.get(id)]),
  );
  const byLine = new Map(
    [...told.names.lines].map(([id, number]) => [Number(number), keyOf.get(id)]),
  );
  const taken = new Set<number>();
  const linkOf = ({ from, to, columns, targets }: WantedReference): number =>
    links.findIndex(
      (link, i) =>
        !taken.has(i) &&
        sameName(link.from.name, from) &&
        sameName(link.to.name, to) &&
        isOf(link.columns, columns) &&
        isOf(link.targets.length === 0 ? mainOf(link.to) : link.targets, targets),
    );
  const found = [
    ...drawn.flatMap(({ id, name, columns }) => [
      [id, byName.get(name.toLowerCase())] as const,
      ...columns.map((one) => [one.id, byName.get(rowName(name, one.name).toLowerCase())] as const),
    ]),
    ...references.map((one, i) => {
      const at = linkOf(one);
      taken.add(at);
      return [lines[i] ?? '', byLine.get(at)] as const;
    }),
  ];
  return new Map(
    found.flatMap(([id, key]) => (key === undefined || key === '' ? [] : [[id, key] as const])),
  );
}
