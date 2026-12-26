/** The types of columns, which each database calls by other names. */
import { COUNTS_UP, type ColumnText } from './row';

export const DIALECTS = ['postgres', 'mysql', 'sqlite'] as const;
export type Dialect = (typeof DIALECTS)[number];

/** The name of a type, and what stands in brackets behind it. */
function partsOf(type: string): { readonly word: string; readonly rest: string } {
  const found = /^(?<word>[^(]*)(?<rest>.*)$/su.exec(type.trim().toLowerCase())?.groups;
  return { word: found?.['word']?.trim() ?? '', rest: found?.['rest'] ?? '' };
}
/** Types that count up by themselves, and what a column holds that refers to one. */
const SERIALS: Readonly<Record<string, string>> = {
  serial: 'int',
  serial4: 'int',
  bigserial: 'bigint',
  serial8: 'bigint',
  smallserial: 'smallint',
  serial2: 'smallint',
};
const ALIKE: Readonly<Record<string, string>> = {
  ...SERIALS,
  integer: 'int',
  int4: 'int',
  int8: 'bigint',
  int2: 'smallint',
  'character varying': 'varchar',
  string: 'varchar',
  bool: 'boolean',
  numeric: 'decimal',
};
/** One word for all names of the same type. */
export function typeWord(type: string): string {
  const { word } = partsOf(type);
  return ALIKE[word] ?? word;
}
/** The type for a column that refers to one of this type. */
export const typeToRefer = (type: string): string => SERIALS[partsOf(type).word] ?? type;

/** What the others call a type that one of the databases does not have. All else stays as it is written. */
const NAMES: Readonly<Record<Dialect, Readonly<Record<string, string>>>> = {
  postgres: {
    string: 'varchar',
    datetime: 'timestamp',
    double: 'double precision',
    tinyint: 'smallint',
    mediumint: 'integer',
    mediumtext: 'text',
    longtext: 'text',
    blob: 'bytea',
  },
  mysql: {
    string: 'varchar(255)',
    varchar: 'varchar(255)',
    uuid: 'char(36)',
    jsonb: 'json',
    bytea: 'blob',
    timestamptz: 'timestamp',
    'timestamp with time zone': 'timestamp',
    'timestamp without time zone': 'datetime',
    'double precision': 'double',
    'character varying': 'varchar(255)',
  },
  sqlite: { string: 'text' },
};
/** Without their length, which MySQL writes after whole numbers and the others do not take. */
const WHOLE = new Set(['int', 'integer', 'bigint', 'smallint', 'tinyint', 'mediumint']);

export type SqlType = { readonly type: string; readonly countsUp: boolean };
/** The type of a column in the words of one of the databases. */
export function typeIn(dialect: Dialect, { type, standard, keys }: ColumnText): SqlType {
  const { word, rest } = partsOf(type);
  const countsUp = standard?.toUpperCase() === COUNTS_UP;
  const serial = SERIALS[word];
  // Only a whole number that is the key counts up in SQLite, and only under this name
  if (dialect === 'sqlite' && keys.includes('PK') && (countsUp || serial !== undefined))
    return { type: 'INTEGER', countsUp: true };
  if (serial !== undefined)
    return dialect === 'postgres'
      ? { type, countsUp: false }
      : { type: serial, countsUp: dialect === 'mysql' };
  if (dialect === 'postgres' && word === 'tinyint' && rest === '(1)')
    return { type: 'boolean', countsUp };
  // MySQL has no keys over texts of any length
  if (dialect === 'mysql' && word === 'text' && keys.some((key) => /^(?:PK|FK|UK)/u.test(key)))
    return { type: 'varchar(255)', countsUp };
  const name = NAMES[dialect][word];
  if (word === '') return { type: dialect === 'mysql' ? 'varchar(255)' : 'text', countsUp };
  if (dialect !== 'mysql' && WHOLE.has(word))
    return { type: rest === '' && name === undefined ? type : (name ?? word), countsUp };
  if (name === undefined) return { type, countsUp };
  return {
    type: name.includes('(') && rest !== '' ? name.replace(/\(.*$/u, rest) : `${name}${rest}`,
    countsUp,
  };
}

/** Types that MySQL only takes a value for when it stands in brackets. */
const LONG = /^(?:tiny|medium|long)?(?:text|blob)|^json/u;
/** The value of a column in the words of one of the databases. */
export function valueIn(dialect: Dialect, standard: string, type: string): string {
  if (dialect === 'postgres') return standard;
  // Only PostgreSQL says the type of a value: `'new'::text`
  const bare = standard.replace(/::[\w ]+(?:\(\d+\))?$/u, '');
  if (dialect === 'mysql') {
    if (/^gen_random_uuid\(\)$/iu.test(bare)) return '(uuid())';
    // Of what is worked out, only the time of now stands there without brackets
    const isWorkedOut = /^(?!now\b|current_|localtime)\w+\(/iu.test(bare);
    const needs = isWorkedOut || LONG.test(type.toLowerCase());
    return needs && !bare.startsWith('(') ? `(${bare})` : bare;
  }
  if (/^now\(\)$/iu.test(bare)) return 'CURRENT_TIMESTAMP';
  return /^\w+\(/u.test(bare) ? `(${bare})` : bare;
}
