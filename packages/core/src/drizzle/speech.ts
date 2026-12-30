/** How columns are said in a schema of Drizzle, and which functions and types of its own the file needs for that. */
import { COUNTS_UP, type ColumnText } from '../database/row';
import { typeIn, valueIn, type Dialect } from '../database/types';
import { builderFor, enumValues, type Builder } from './builders';
import { camelCased } from './names';
import { quoted } from './spelling';

/** What the package for a database is called, and its functions. */
export const CORES: Readonly<Record<Dialect, string>> = {
  postgres: 'pg',
  mysql: 'mysql',
  sqlite: 'sqlite',
};
export const ANY_COLUMN: Readonly<Record<Dialect, string>> = {
  postgres: 'AnyPgColumn',
  mysql: 'AnyMySqlColumn',
  sqlite: 'AnySQLiteColumn',
};

/** A type or a schema that the file makes itself. */
export type OwnType = { readonly name: string; readonly isEnum: boolean };
/** What a file has already. */
export type Known = {
  readonly types: ReadonlyMap<string, OwnType>;
  /** Lists of values by `listKey`. */
  readonly enums: ReadonlyMap<string, string>;
  readonly schemas: ReadonlyMap<string, string>;
  /** What stands before the functions of Drizzle: `pg.` */
  readonly before: string;
};
const NOTHING: Known = { types: new Map(), enums: new Map(), schemas: new Map(), before: '' };
export const listKey = (values: readonly string[]): string => JSON.stringify(values);

type Made = Pick<Builder, 'knows' | 'holds' | 'settings'> & {
  readonly callee: string;
  /** Whether it is a function of Drizzle, which the third part of `(t) => ({ … })` has as well. */
  readonly isBuilder: boolean;
  /** What follows the call: `.array()`. */
  readonly more: string;
};
export type SaidColumn = Made & {
  /** `.default(…)` or what it counts up with, and `.primaryKey()`. Each can be empty. */
  readonly value: string;
  readonly main: string;
};

const flat = (text: string): string => text.replaceAll(/\s+/gu, ' ').trim();

export function speaking(
  dialect: Dialect,
  nameFree: (...wanted: readonly string[]) => string,
  known: Known = NOTHING,
) {
  const taken = new Set<string>();
  /** The same of what all databases have. */
  const ofRoot = new Set<string>();
  /** A function of Drizzle that the schema takes. */
  const take = (name: string): string => {
    taken.add(name);
    return known.before + name;
  };
  const sql = (text: string): string => {
    ofRoot.add('sql');
    return `sql\`${text.replaceAll(/[\\`]|\$(?=\{)/gu, String.raw`\$&`)}\``;
  };
  type Statement = { readonly name: string; readonly text: string };
  /** Types that Drizzle has no builder for, and lists of values: they stand before the tables. */
  const own = new Map<string, Statement>();
  const schemas = new Map<string, Statement>();
  const schemaFor = (schema: string): string => {
    const found = known.schemas.get(schema) ?? schemas.get(schema)?.name;
    if (found !== undefined) return found;
    const name = nameFree(`${camelCased(schema)}Schema`);
    const text = `export const ${name} = ${take(`${CORES[dialect]}Schema`)}(${quoted(schema)});`;
    schemas.set(schema, { name, text });
    return name;
  };
  const ownType = (type: string): string => {
    const found = own.get(type);
    if (found !== undefined) return found.name;
    const word = camelCased(type.replaceAll(/[^\p{ID_Continue}]+/gu, '_'));
    const name = nameFree(word, `${word}Type`);
    const text = `const ${name} = ${take('customType')}<{ data: string }>({ dataType: () => ${quoted(type)} });`;
    own.set(type, { name, text });
    return name;
  };
  const ownEnum = (table: string, column: string, values: readonly string[]): string => {
    const found = known.enums.get(listKey(values));
    if (found !== undefined) return found;
    const word = `${table}_${column}`;
    const name = nameFree(`${camelCased(word)}Enum`);
    const text = `export const ${name} = ${take('pgEnum')}(${quoted(word)}, [${values.map(quoted).join(', ')}]);`;
    own.set(`${name} enum`, { name, text });
    return name;
  };

  const typed = (table: string, column: ColumnText, type: string): Made => {
    const values = enumValues(type);
    if (values !== undefined && values.length > 0) {
      const settings = `[${values.map(quoted).join(', ')}]`;
      const made = { holds: 'text', isBuilder: true, more: '' } as const;
      if (dialect === 'mysql') return { ...made, callee: 'mysqlEnum', settings };
      return dialect === 'sqlite'
        ? { ...made, callee: 'text', settings: `{ enum: ${settings} }` }
        : { ...made, callee: ownEnum(table, column.name, values), isBuilder: false };
    }
    const isList = dialect === 'postgres' && /^[^[\]]+\[\]$/u.test(type);
    const single = isList ? type.slice(0, -'[]'.length) : type;
    const more = isList ? '.array()' : '';
    const ready = known.types.get(single.toLowerCase());
    if (ready !== undefined) {
      const holds = ready.isEnum && !isList ? 'text' : 'other';
      return { callee: ready.name, isBuilder: false, holds, more };
    }
    const { name, settings, holds, knows } = builderFor(dialect, single);
    if (name === undefined)
      return { callee: ownType(type), isBuilder: false, holds: 'other', more: '' };
    return isList
      ? { callee: name, isBuilder: true, settings, holds: 'other', more }
      : { callee: name, isBuilder: true, settings, holds, knows, more };
  };
  /** `.default(…)`: a value of TypeScript where it is one there, or else SQL. */
  const standardOf = (said: string, { holds, knows }: Made): string => {
    if (knows === 'now' && /^now\(\)$/iu.test(said)) return '.defaultNow()';
    if (knows === 'random' && /^gen_random_uuid\(\)$/iu.test(said)) return '.defaultRandom()';
    const bare = said.replace(/^(?<text>'(?:[^']|'')*')::[\w ]+(?:\(\d+\))?$/u, '$<text>');
    const text = /^'(?<text>(?:[^']|'')*)'$/u.exec(bare)?.groups?.['text']?.replaceAll("''", "'");
    if (holds === 'text' && text !== undefined) return `.default(${quoted(text)})`;
    if (holds === 'number' && /^-?(?:0|[1-9]\d{0,14})(?:\.\d+)?$/u.test(said))
      return `.default(${said})`;
    if (holds === 'boolean' && /^(?:true|1)$/iu.test(said)) return '.default(true)';
    if (holds === 'boolean' && /^(?:false|0)$/iu.test(said)) return '.default(false)';
    return `.default(${sql(said)})`;
  };
  /** `prefix` stands before the functions of Drizzle where a table gets them by itself: `t.`. */
  const columnOf = (table: string, column: ColumnText, prefix?: string): SaidColumn => {
    const { type, countsUp } = typeIn(dialect, column);
    const said = flat(type);
    const made = typed(table, column, said);
    const standard = flat(column.standard ?? '');
    const isCounting = countsUp || standard.toUpperCase() === COUNTS_UP;
    const callee = made.isBuilder
      ? prefix === undefined
        ? take(made.callee)
        : prefix + made.callee
      : made.callee;
    const counting = {
      postgres: countsUp ? '.generatedByDefaultAsIdentity()' : '',
      mysql: countsUp ? '.autoincrement()' : '',
      sqlite: '',
    }[dialect];
    const value =
      standard === '' && !isCounting
        ? ''
        : isCounting
          ? counting
          : standardOf(valueIn(dialect, standard, said), made);
    const inside = countsUp && dialect === 'sqlite' ? '{ autoIncrement: true }' : '';
    return { ...made, callee, value, main: `.primaryKey(${inside})` };
  };
  return { take, taken, ofRoot, sql, own, schemas, schemaFor, columnOf };
}
