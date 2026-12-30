/** The builder of Drizzle for a type of SQL: `varchar({ length: 255 })` for `varchar(255)`. */
import type { Dialect } from '../database/types';

export type Builder = {
  /** The function to call. Left out where Drizzle has none for this type: then the schema makes one of its own. */
  readonly name?: string | undefined;
  /** What it is called with after the name of the column, as it is written. */
  readonly settings?: string | undefined;
  /** What a value of it is in TypeScript, as far as one is written into the schema. */
  readonly holds: 'text' | 'number' | 'boolean' | 'other';
  /** Whether it is one of those that know `defaultNow()`, or `defaultRandom()`. */
  readonly knows?: 'now' | 'random' | undefined;
};
type Parts = { readonly first: string | undefined; readonly second: string | undefined };
type Form = Omit<Builder, 'settings'> & {
  readonly settings?: (parts: Parts) => readonly (string | undefined)[];
};

const setting = (name: string, value: string | undefined): string | undefined =>
  value === undefined ? undefined : `${name}: ${value}`;
const sized = ({ first }: Parts): (string | undefined)[] => [setting('length', first)];
const exact = ({ first, second }: Parts): (string | undefined)[] => [
  setting('precision', first),
  setting('scale', second),
];
const counted = ({ first }: Parts): (string | undefined)[] => [setting('dimensions', first)];
const timed = ({ first }: Parts): (string | undefined)[] => [setting('precision', first)];
const zoned = (parts: Parts): (string | undefined)[] => ['withTimezone: true', ...timed(parts)];
const fine = ({ first }: Parts): (string | undefined)[] => [setting('fsp', first)];
/** As far as JavaScript counts whole numbers: that is what most want of an id. */
const large = (): string[] => ["mode: 'number'"];

const number = (name: string, settings?: Form['settings']): Form => ({
  name,
  holds: 'number',
  ...(settings === undefined ? {} : { settings }),
});
const text = (name: string, settings?: Form['settings']): Form => ({
  ...number(name, settings),
  holds: 'text',
});
const other = (name: string, settings?: Form['settings']): Form => ({
  ...number(name, settings),
  holds: 'other',
});

const POSTGRES: Readonly<Record<string, Form>> = {
  int: number('integer'),
  integer: number('integer'),
  int4: number('integer'),
  smallint: number('smallint'),
  int2: number('smallint'),
  bigint: number('bigint', large),
  int8: number('bigint', large),
  serial: number('serial'),
  serial4: number('serial'),
  smallserial: number('smallserial'),
  serial2: number('smallserial'),
  bigserial: number('bigserial', large),
  serial8: number('bigserial', large),
  real: number('real'),
  float4: number('real'),
  float: number('doublePrecision'),
  float8: number('doublePrecision'),
  'double precision': number('doublePrecision'),
  numeric: other('numeric', exact),
  decimal: other('numeric', exact),
  boolean: { name: 'boolean', holds: 'boolean' },
  bool: { name: 'boolean', holds: 'boolean' },
  text: text('text'),
  varchar: text('varchar', sized),
  'character varying': text('varchar', sized),
  char: text('char', sized),
  character: text('char', sized),
  uuid: { name: 'uuid', holds: 'other', knows: 'random' },
  json: other('json'),
  jsonb: other('jsonb'),
  date: { name: 'date', holds: 'other', knows: 'now' },
  time: { name: 'time', holds: 'other', knows: 'now', settings: timed },
  'time without time zone': { name: 'time', holds: 'other', knows: 'now', settings: timed },
  timetz: { name: 'time', holds: 'other', knows: 'now', settings: zoned },
  'time with time zone': { name: 'time', holds: 'other', knows: 'now', settings: zoned },
  timestamp: { name: 'timestamp', holds: 'other', knows: 'now', settings: timed },
  'timestamp without time zone': {
    name: 'timestamp',
    holds: 'other',
    knows: 'now',
    settings: timed,
  },
  timestamptz: { name: 'timestamp', holds: 'other', knows: 'now', settings: zoned },
  'timestamp with time zone': { name: 'timestamp', holds: 'other', knows: 'now', settings: zoned },
  interval: other('interval', timed),
  inet: other('inet'),
  cidr: other('cidr'),
  macaddr: other('macaddr'),
  macaddr8: other('macaddr8'),
  point: other('point'),
  line: other('line'),
};
const MYSQL: Readonly<Record<string, Form>> = {
  tinyint: number('tinyint'),
  smallint: number('smallint'),
  mediumint: number('mediumint'),
  int: number('int'),
  integer: number('int'),
  bigint: number('bigint', large),
  float: number('float', exact),
  double: number('double', exact),
  real: number('real', exact),
  decimal: other('decimal', exact),
  numeric: other('decimal', exact),
  boolean: { name: 'boolean', holds: 'boolean' },
  bool: { name: 'boolean', holds: 'boolean' },
  varchar: text('varchar', sized),
  char: text('char', sized),
  text: other('text'),
  tinytext: other('tinytext'),
  mediumtext: other('mediumtext'),
  longtext: other('longtext'),
  binary: other('binary', sized),
  varbinary: other('varbinary', sized),
  json: other('json'),
  date: other('date'),
  datetime: other('datetime', fine),
  timestamp: { name: 'timestamp', holds: 'other', knows: 'now', settings: fine },
  time: other('time', fine),
  year: other('year'),
};
/** SQLite keeps five kinds of values, whatever a type is called, and Drizzle has those five. */
const SQLITE: readonly (readonly [RegExp, Form])[] = [
  [/^bool/u, { name: 'integer', holds: 'boolean', settings: () => ["mode: 'boolean'"] }],
  [/int|serial/u, number('integer')],
  [/real|floa|doub/u, number('real')],
  [/^(?:decimal|numeric)/u, other('numeric')],
  [/blob|bytea|binary/u, other('blob')],
  [/^/u, text('text')],
];

const partsOf = (type: string) => {
  const [, inside] = /\((?<inside>[^)]*)\)/u.exec(type) ?? [];
  const word = type
    .toLowerCase()
    .replaceAll(/\([^)]*\)/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim();
  const numbers = (inside ?? '').split(',').map((one) => one.trim());
  const [first, second] = numbers.map((one) => (/^\d+$/u.test(one) ? one : undefined));
  const isUnsigned = word.endsWith(' unsigned');
  return {
    word: isUnsigned ? word.slice(0, -' unsigned'.length) : word,
    isUnsigned,
    inside: inside?.trim(),
    parts: { first, second },
    /** Whether all in the brackets is numbers, as many as there are places for. */
    isPlain:
      inside === undefined || (numbers.length < 3 && !numbers.some((one) => !/^\d+$/u.test(one))),
  };
};
/** Those that count dimensions, which come with an extension of PostgreSQL. */
const VECTORS = new Set(['vector', 'halfvec', 'sparsevec', 'bit']);

/** `type` is one in the words of the database, as `typeIn` gives it. */
export function builderFor(dialect: Dialect, type: string): Builder {
  const { word, isUnsigned, isPlain, parts } = partsOf(type);
  const formed = ({ settings, ...form }: Form): Builder => {
    const all = [...(settings?.(parts) ?? []), isUnsigned ? 'unsigned: true' : undefined];
    const said = all.filter((one) => one !== undefined);
    return { ...form, ...(said.length === 0 ? {} : { settings: `{ ${said.join(', ')} }` }) };
  };
  if (dialect === 'sqlite') {
    const [, form] = SQLITE.find(([sign]) => sign.test(word)) ?? [];
    return form === undefined ? { holds: 'other' } : formed(isUnsigned ? { ...form } : form);
  }
  if (dialect === 'mysql' && word === 'tinyint' && parts.first === '1' && !isUnsigned)
    return { name: 'boolean', holds: 'boolean' };
  if (dialect === 'postgres' && VECTORS.has(word) && isPlain && parts.first !== undefined)
    return formed(other(word, counted));
  const form = (dialect === 'mysql' ? MYSQL : POSTGRES)[word];
  return form === undefined || !isPlain ? { holds: 'other' } : formed(form);
}

/** The values of `enum('new', 'paid')`. */
export function enumValues(type: string): string[] | undefined {
  const inside = /^enum\s*\((?<inside>[\s\S]*)\)$/iu.exec(type.trim())?.groups?.['inside'];
  return inside === undefined
    ? undefined
    : Array.from(inside.matchAll(/'(?<value>(?:[^']|'')*)'/gu), ({ groups }) =>
        (groups?.['value'] ?? '').replaceAll("''", "'"),
      );
}
