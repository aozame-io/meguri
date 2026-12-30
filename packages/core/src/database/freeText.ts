/** Reads what somebody wrote into a box as a table: a title, and below it a column in each line. */
import { columnOf, COUNTS_UP, rowOfColumn, type ColumnKey, type ColumnText } from './row';
import { singular } from './tables';
import { typeWord } from './types';

const TYPES = new Set(
  (
    'int bigint smallint tinyint mediumint decimal float double real money char varchar text mediumtext longtext ' +
    'uuid boolean date time datetime timestamp timestamptz year json jsonb blob bytea enum'
  ).split(' '),
);
/** What stands before an entry of a list. */
const BULLET = /^(?:[・•●○▪]\s*|[-*+]\s+|\d+[.)]\s+)/u;
const KEYS = /^(?:PK|FK|UK|NN)(?:\s*,\s*(?:PK|FK|UK|NN))*$/iu;
const keysIn = (text: string): ColumnKey[] => [
  ...columnOf(`${text.toUpperCase().replaceAll(/\s/gu, '')} x`).keys,
];

/** `id bigint`, `- name`, and `mail (UK)` are columns, as well as what the rows of a table have. */
function columnFrom(line: string): ColumnText {
  const own = columnOf(line.trim().replace(BULLET, ''));
  const { note = '', ...rest } = own;
  const noted = KEYS.test(note) ? { ...rest, keys: [...own.keys, ...keysIn(note)] } : own;
  const last = /^(?<name>.*\S)\s+(?<key>PK|FK|UK|NN)$/iu.exec(noted.name)?.groups;
  const keyed =
    last === undefined
      ? noted
      : {
          ...noted,
          name: last['name'] ?? '',
          keys: [...noted.keys, ...keysIn(last['key'] ?? '')],
        };
  const typed = /^(?<name>\S+)\s+(?<type>\S.*)$/u.exec(keyed.name)?.groups;
  const type = typed?.['type'] ?? '';
  return keyed.type === '' && TYPES.has(typeWord(type))
    ? { ...keyed, name: typed?.['name'] ?? '', type }
    : keyed;
}

const folded = (name: string): string => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '');
/** The rows for such lines. What is called the `id` of the table is its key, and a table without columns gets one. */
export function rowsFrom(title: string, lines: readonly string[]): string[] {
  const columns = lines.map(columnFrom);
  if (columns.length === 0)
    return [rowOfColumn({ keys: ['PK'], name: 'id', type: 'bigint', standard: COUNTS_UP })];
  const names = new Set(['id', `${singular(title)}id`, `${title}id`].map(folded));
  const main = columns.some(({ keys }) => keys.includes('PK'))
    ? undefined
    : columns.find(({ name, keys }) => names.has(folded(name)) && !keys.includes('FK'));
  return columns.map((column) =>
    rowOfColumn(column === main ? { ...column, keys: ['PK', ...column.keys] } : column),
  );
}
