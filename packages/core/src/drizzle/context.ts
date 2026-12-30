/** What a schema of Drizzle has, next to what its drawing wants of it. */
import type { ColumnText } from '../database/row';
import type { Dialect } from '../database/types';
import type { Wanted, WantedColumn, WantedTable } from '../written/sqlWanted';
import { ownTypeIn, readColumn } from './columns';
import { beforeIn } from './imports';
import { camelCased, RESERVED } from './names';
import { itemsOf, resultOf, stepsOf, type Entry, type Node } from './nodes';
import type { Parsed, ReadTable } from './read';
import { namesIn } from './script';
import { CORES, listKey, speaking, type Known, type OwnType, type SaidColumn } from './speech';
import { FUNCTIONS, naming } from './spelling';
import { tokensIn } from './tokens';
import { entriesOf, textOf, valueOf } from './values';

/** A table of the file that the drawing has as well. */
export type Place = {
  readonly read: ReadTable;
  readonly want: WantedTable;
  /** What its columns are called now, by their names in the file. Nothing for those that are gone. */
  readonly nowOf: (column: string) => string | undefined;
  /** The names that the file has for the columns, new ones too, by what they are called now. */
  readonly keys: ReadonlyMap<string, string>;
  /** The names in the file of the columns that are gone. */
  readonly lost: ReadonlySet<string>;
  /** `t.` where the table gets the functions for its columns by itself. */
  readonly prefix: string | undefined;
  /** What the third part of the table calls it. */
  readonly self: string;
};
/** Which table of the drawing one of the file is, by what the file calls it. */
export type Match = {
  readonly want: WantedTable;
  readonly renames: ReadonlyMap<string, string>;
  readonly gone: readonly string[];
};

/** What a file makes itself: types, lists of values and schemas. */
function knownIn({ entries, names, text }: Parsed, dialect: Dialect): Known {
  const types = new Map<string, OwnType>();
  const enums = new Map<string, string>();
  const schemas = new Map<string, string>();
  entries.forEach(({ key, value }) => {
    const step = stepsOf(value).at(-1);
    const type = ownTypeIn(names, key);
    if (type !== undefined) {
      const isEnum = step?.name !== 'customType';
      types.set(type.toLowerCase(), { name: key, isEnum });
      const values = itemsOf(valueOf(names, step?.args?.[1])).map((one) => textOf(one));
      if (isEnum && values.every((one) => one !== undefined)) enums.set(listKey(values), key);
    }
    const schema = textOf(step?.args?.[0]);
    if (step?.name === `${CORES[dialect]}Schema` && schema !== undefined) schemas.set(schema, key);
  });
  return { types, enums, schemas, before: beforeIn(text, `drizzle-orm/${CORES[dialect]}-core`) };
}

/** A text for new parts in the quotation marks that the file has. */
function styling(text: string): (part: string) => string {
  const count = (sign: RegExp): number => text.match(sign)?.length ?? 0;
  if (count(/"/gu) <= count(/'/gu)) return (part) => part;
  return (part) =>
    tokensIn(part)
      .filter(({ kind }) => kind === 'text')
      .reduceRight(
        (all, { start, end, text: said }) =>
          all.slice(0, start) + JSON.stringify(said) + all.slice(end),
        part,
      );
}
/** The names that a file has anywhere. */
const wordsIn = (text: string): string[] =>
  text.match(/[\p{ID_Start}$_][\p{ID_Continue}$]*/gu) ?? [];

export type Context = ReturnType<typeof contextOf>;
export function contextOf(
  file: Parsed,
  dialect: Dialect,
  wanted: Wanted,
  matches: ReadonlyMap<string, Match>,
  goneKeys: ReadonlySet<string>,
) {
  const known = knownIn(file, dialect);
  const nameFree = naming([...FUNCTIONS, ...RESERVED, ...wordsIn(file.text)]);
  const speech = speaking(dialect, nameFree, known);
  const styled = styling(file.text);
  const places = file.tables.flatMap((read): Place[] => {
    const match = matches.get(read.key);
    if (match === undefined) return [];
    const { want, renames, gone } = match;
    const nowOf = (column: string): string | undefined =>
      gone.includes(column) ? undefined : (renames.get(column) ?? column);
    const columns = resultOf(read.plan.columns);
    const own = entriesOf(file.names, columns).map(({ key }) => key);
    const free = naming(own);
    const old = new Map(
      [...read.columns].toReversed().flatMap(([key, name]) => {
        const now = nowOf(name);
        return now === undefined ? [] : [[now, key] as const];
      }),
    );
    const keys = new Map(
      want.columns.map(({ name }) => [name, old.get(name) ?? free(camelCased(name))]),
    );
    const param = read.plan.columns?.kind === 'function' ? read.plan.columns.params[0] : undefined;
    const isPlain = param !== undefined && file.text[(read.plan.columns?.start ?? 0) + 1] !== '{';
    return [
      {
        read,
        want,
        nowOf,
        keys,
        lost: new Set(
          [...read.columns].flatMap(([key, name]) => (gone.includes(name) ? [key] : [])),
        ),
        prefix: isPlain ? `${param}.` : undefined,
        self: read.self ?? (file.tables.some(({ key }) => key === 't') ? 'table' : 't'),
      },
    ];
  });
  const refers = new Map(
    Map.groupBy(wanted.references, ({ from }) => from)
      .entries()
      .map(([from, all]) => [from, new Set(all.flatMap(({ columns }) => columns))]),
  );
  const cache = new Map<string, readonly [string, string]>();
  /** The keys of a column that change how its type is written. */
  const keyed = (table: WantedTable, { name, type, standard }: ColumnText): ColumnText => ({
    name,
    type,
    ...(standard === '' ? {} : { standard }),
    keys: [
      // In SQLite a key of several columns counts nothing up
      ...(table.main.includes(name) && (dialect !== 'sqlite' || table.main.length === 1)
        ? (['PK'] as const)
        : []),
      ...(refers.get(table.name)?.has(name) === true ? (['FK'] as const) : []),
      ...(table.unique.some((one) => one.includes(name)) ? (['UK'] as const) : []),
    ],
  });
  /** The type and the value of a column as they come back when they are written here. */
  const wordsOf = (
    table: WantedTable,
    column: Pick<WantedColumn, 'name' | 'type' | 'standard'>,
  ): readonly [string, string] => {
    const text = keyed(table, { ...column, keys: [] });
    const id = JSON.stringify(text);
    const found = cache.get(id);
    if (found !== undefined) return found;
    const trial = speaking(dialect, naming(wordsIn(file.text)), { ...known, before: '' });
    const { callee, settings = '', more, value, main } = trial.columnOf(table.name, text);
    const isMain = text.keys.includes('PK');
    const made = `${[...trial.own.values()].map((one) => one.text).join('\n')}\nconst x = { x: ${callee}(${settings})${more}${isMain ? main : ''}${value} };`;
    const back = backFrom(file, namesIn(made));
    cache.set(id, back);
    return back;
  };
  const columnOf = (table: WantedTable, column: WantedColumn, prefix?: string): SaidColumn => {
    const bare = table.name.split('.').at(-1) ?? table.name;
    const made = speech.columnOf(bare, keyed(table, { ...column, keys: [] }), prefix);
    const { settings, value, main } = made;
    return {
      ...made,
      ...(settings === undefined ? {} : { settings: styled(settings) }),
      value: styled(value),
      main,
    };
  };
  const byName = new Map(places.map((place) => [place.want.name, place]));
  const byKey = new Map(places.map((place) => [place.read.key, place]));
  return {
    file,
    dialect,
    wanted,
    speech,
    styled,
    places,
    byName,
    byKey,
    nameFree,
    wordsOf,
    columnOf,
    goneKeys,
  };
}
/** What a reader makes of the column `x`, with the types of the file and some new ones. */
function backFrom(file: Parsed, more: readonly Entry[]): readonly [string, string] {
  const names = new Map([...file.names, ...more.map(({ key, value }) => [key, value] as const)]);
  const record: Node | undefined = more.find(({ key }) => key === 'x')?.value;
  const [entry] = record?.kind === 'record' ? record.entries : [];
  const told = { table: { name: '', columns: [] }, columns: new Map<string, string>() };
  if (entry === undefined) return ['', ''];
  const reading = { references: [], left: new Map<string, number>() };
  const [column] = readColumn(names, entry, told, { reading, leading: [], isSnaked: false });
  return [column?.type ?? '', column?.standard ?? ''];
}
