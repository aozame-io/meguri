/** The tables of a database, from the statements that make them (`CREATE TABLE`), and the keys between them. */
import {
  COUNTS_UP,
  ON_DELETE,
  ON_UPDATE,
  rowOfColumn,
  withNote,
  type ColumnKey,
} from '../database/row';
import { DiagramError } from '../file/error';
import { drafting, type Sketch } from './sketch';
import {
  leave,
  readIndex,
  readKey,
  referenceAt,
  type Column,
  type LeftOut,
  type Reading,
  type Table,
} from './sqlKeys';
import {
  after,
  bareName,
  inBrackets,
  joined,
  nameAt,
  outside,
  sameName,
  split,
  tokensOf,
  unquoted,
  upper,
} from './sqlTokens';

/** What ends the type of a column. */
const AFTER_TYPE = new Set(
  'NOT NULL DEFAULT PRIMARY UNIQUE REFERENCES CHECK CONSTRAINT COLLATE GENERATED AS AUTO_INCREMENT AUTOINCREMENT IDENTITY ON COMMENT CHARACTER CHARSET ENCODE KEY'.split(
    ' ',
  ),
);
/** What begins an entry of a table that is no column. */
const NO_COLUMN = new Set('KEY INDEX CHECK EXCLUDE LIKE FULLTEXT SPATIAL PERIOD'.split(' '));

/** The value from there on, up to the next word that says something of the column. */
function valueAt(tokens: readonly string[], from: number): string {
  if (from < 0) return '';
  let depth = 0;
  // The first word is of the value whatever it is: `DEFAULT NULL`
  const end = tokens.findIndex((token, i) => {
    if (i < from) return false;
    if (token === '(') depth += 1;
    if (token === ')') depth -= 1;
    return i > from && depth === 0 && AFTER_TYPE.has(upper(token));
  });
  return joined(tokens.slice(from, end === -1 ? undefined : end));
}

function readColumn(tokens: readonly string[], table: Table, { references, left }: Reading): void {
  const name = bareName(tokens[0] ?? '');
  const last = tokens.findIndex((token, i) => i > 0 && AFTER_TYPE.has(upper(token)));
  const said = last === -1 ? [] : tokens.slice(last);
  const keys = new Set<ColumnKey>();
  // What a check or a value has in its brackets says nothing of the column itself
  const bare = outside(said);
  if (after(bare, 'PRIMARY', 'KEY') >= 0) keys.add('PK');
  if (after(bare, 'UNIQUE') >= 0) keys.add('UK');
  const to = after(said, 'REFERENCES');
  if (to >= 0) {
    keys.add('FK');
    references.push({ from: table.name, columns: [name], ...referenceAt(said, to) });
  } else if (after(bare, 'ON', 'UPDATE') >= 0) leave(left, 'ON UPDATE');
  if (after(bare, 'CHECK') >= 0) leave(left, 'CHECK');
  if (said[after(said, 'AS')] === '(') leave(left, 'GENERATED');
  if (after(bare, 'NOT', 'NULL') >= 0) keys.add('NN');
  const isCounting = ['AUTO_INCREMENT', 'AUTOINCREMENT', 'IDENTITY'].some(
    (word) => after(bare, word) >= 0,
  );
  const value = valueAt(said, after(said, 'DEFAULT'));
  // A dump says of each column that it is empty when nothing is given
  const isSaid = value !== '' && upper(value) !== 'NULL';
  const note = after(said, 'COMMENT');
  table.columns.push({
    name,
    type: joined(tokens.slice(1, last === -1 ? undefined : last)),
    ...(isCounting ? { standard: COUNTS_UP } : isSaid ? { standard: value } : {}),
    ...(note < 0 ? {} : { note: unquoted(said[note]) }),
    keys,
  });
}

/** `COMMENT ON COLUMN users.name IS '…'` */
function readComment(
  statement: readonly string[],
  find: (name: string) => Table | undefined,
): void {
  const kind = upper(statement[2]);
  const is = after(statement, 'IS');
  if (upper(statement[0]) !== 'COMMENT' || upper(statement[1]) !== 'ON' || is < 0) return;
  const note = unquoted(statement[is]);
  const { name } = nameAt(statement, 3);
  if (kind === 'TABLE') Object.assign(find(name) ?? {}, { note });
  if (kind !== 'COLUMN') return;
  const at = name.lastIndexOf('.');
  const column = find(name.slice(0, Math.max(0, at)))?.columns.find((one) =>
    sameName(one.name, name.slice(at + 1)),
  );
  if (column !== undefined) Object.assign(column, { note });
}

/** Where the name of a new table stands. */
const nameOfNew = (statement: readonly string[]): { name: string; end: number } => {
  const at = after(statement, 'TABLE');
  return nameAt(statement, upper(statement[at]) === 'IF' ? at + 3 : at);
};
/** Whether the columns are listed: a table can be made of another one as well. */
const isListed = (statement: readonly string[]): boolean =>
  statement[nameOfNew(statement).end] === '(';
function readTable(statement: readonly string[], reading: Reading): Table | undefined {
  if (upper(statement[0]) !== 'CREATE' || after(statement, 'TABLE') < 0) return undefined;
  const { name, end } = nameOfNew(statement);
  const table: Table = { name, columns: [] };
  if (statement[end] !== '(') return undefined;
  const keys: string[][] = [];
  const { inner, end: close } = inBrackets(statement, end);
  const note = statement.slice(close).findIndex((token) => upper(token) === 'COMMENT');
  if (note !== -1)
    table.note = unquoted(statement.slice(close + note + 1).find((token) => token !== '='));
  split(inner).forEach((entry) => {
    const isNamed = upper(entry[0]) === 'CONSTRAINT';
    const rest = isNamed ? entry.slice(2) : entry;
    const first = upper(rest[0]);
    if (rest.length === 0) return;
    // A column may be called `key` or `index` as well: then a type follows
    if (isNamed || ['PRIMARY', 'FOREIGN', 'UNIQUE'].includes(first) || NO_COLUMN.has(first))
      keys.push(rest);
    else readColumn(rest, table, reading);
  });
  keys.forEach((key) => {
    readKey(table, key, reading);
  });
  return table;
}

export const isSql = (text: string): boolean => /\bCREATE\s+(?:\w+\s+){0,3}TABLE\b/iu.test(text);

/** What else a database can hold that has no place in the drawing of its tables. */
const OTHERS = 'VIEW TYPE TRIGGER FUNCTION PROCEDURE DOMAIN POLICY RULE EVENT'.split(' ');

/** A column of a table that is there already, as a dump changes it: `ALTER COLUMN id SET DEFAULT …`. */
function readChange(table: Table, tokens: readonly string[], left: LeftOut): void {
  const at = upper(tokens[1]) === 'COLUMN' ? 2 : 1;
  const column = table.columns.find(({ name }) => sameName(name, bareName(tokens[at] ?? '')));
  const value = valueAt(tokens, after(tokens, 'SET', 'DEFAULT'));
  const isCounting = after(tokens, 'IDENTITY') >= 0 || /^nextval\(/iu.test(value);
  if (column !== undefined && (isCounting || value !== ''))
    Object.assign(column, { standard: isCounting ? COUNTS_UP : value });
  else if (column !== undefined && after(tokens, 'SET', 'NOT', 'NULL') >= 0) column.keys.add('NN');
  else leave(left, 'ALTER TABLE');
}
function readAlter(table: Table, tokens: readonly string[], reading: Reading): void {
  const [first, second] = [upper(tokens[0]), upper(tokens[1])];
  const isKey =
    ['PRIMARY', 'FOREIGN', 'UNIQUE', 'CONSTRAINT'].includes(second) || NO_COLUMN.has(second);
  if (first === 'ALTER') readChange(table, tokens, reading.left);
  else if (first === 'ADD' && isKey) readKey(table, tokens.slice(1), reading);
  else if (first === 'ADD') readColumn(tokens.slice(second === 'COLUMN' ? 2 : 1), table, reading);
  // Who may do what with it, and where it is kept, is nothing of the design
  else if (first !== 'OWNER' && first !== 'SET') leave(reading.left, 'ALTER TABLE');
}

type SqlRead = Reading & {
  readonly tables: readonly Table[];
  readonly find: (name: string) => Table | undefined;
};
function readAll(text: string): SqlRead {
  const statements: string[][] = [[]];
  tokensOf(text).forEach((token) => {
    if (token === ';' || upper(token) === 'GO') statements.push([]);
    else statements.at(-1)?.push(token);
  });
  const reading: Reading = { references: [], left: new Map() };
  const { left } = reading;
  const tables = statements.flatMap((statement) => readTable(statement, reading) ?? []);
  if (tables.length === 0) throw new DiagramError('there is no CREATE TABLE in the text');

  const find = (name: string): Table | undefined =>
    tables.find((table) => sameName(table.name, name)) ??
    // Without the name of the schema on one of the sides
    tables.find((table) =>
      sameName(table.name.split('.').at(-1) ?? '', name.split('.').at(-1) ?? ''),
    );
  statements.forEach((statement) => {
    readComment(statement, find);
    const [first, second] = [upper(statement[0]), upper(statement[1])];
    if (first === 'CREATE') {
      // Some words can stand before what is made: `CREATE OR REPLACE VIEW`
      const words = statement.slice(1, 8).map(upper);
      const made = words.find((word) => ['TABLE', 'INDEX', ...OTHERS].includes(word));
      const on = after(statement, 'ON');
      if (made === 'INDEX') {
        const table = find(nameAt(statement, on + (upper(statement[on]) === 'ONLY' ? 1 : 0)).name);
        if (table === undefined) leave(left, 'INDEX');
        else readIndex(table, statement, left);
      } else if (made !== undefined && made !== 'TABLE') leave(left, made);
      else if (made === 'TABLE' && !isListed(statement)) leave(left, 'CREATE TABLE');
    }
    if (first !== 'ALTER' || second !== 'TABLE') return;
    let at = 2;
    // oxlint-disable-next-line no-restricted-syntax -- goes past the words before the name
    while (['ONLY', 'IF', 'EXISTS'].includes(upper(statement[at]))) at += 1;
    const { name, end } = nameAt(statement, at);
    const table = find(name);
    if (table === undefined) leave(left, 'ALTER TABLE');
    else
      split(statement.slice(end)).forEach((entry) => {
        readAlter(table, entry, reading);
      });
  });
  reading.references
    .filter(({ from, to }) => find(from) === undefined || find(to) === undefined)
    .forEach(() => {
      leave(left, 'FOREIGN KEY');
    });
  return { ...reading, tables, find };
}
/** What of the text has no place in the drawing, by the words of SQL, and how often. */
export const leftOutOfSql = (text: string): LeftOut => readAll(text).left;

export function readSql(text: string): Sketch {
  const { tables, references, find } = readAll(text);
  const draft = drafting();
  draft.turn('right');
  tables.forEach(({ name, columns, note }) => {
    const rows = columns.map((one) => rowOfColumn({ ...one, keys: keysSaid(one) }));
    const label = withNote(name, note);
    draft.node(name, {
      label,
      shape: 'swimlane',
      areColumns: true,
      rows: rows.length === 0 ? [] : [rows],
    });
  });
  references.forEach(({ from, to, columns, targets, onDelete, onUpdate }) => {
    const [child, parent] = [find(from), find(to)];
    if (child === undefined || parent === undefined) return;
    const own = child.columns.filter((one) => columns.some((name) => sameName(name, one.name)));
    const isNeeded = own.every(({ keys }) => keys.has('NN') || keys.has('PK'));
    const isOnly =
      own.length === 1 && own.every((one) => one.keys.has('UK') || isAlone(child, one));
    const main = parent.columns.filter(({ keys }) => keys.has('PK')).map(({ name }) => name);
    const data = [
      { name: ON_DELETE, value: onDelete ?? '' },
      { name: ON_UPDATE, value: onUpdate ?? '' },
    ].filter(({ value }) => value !== '');
    draft.edges.push({
      from: parent.name,
      to: child.name,
      label: '',
      start: isNeeded ? 'ERmandOne' : 'ERzeroToOne',
      end: isOnly ? 'ERzeroToOne' : 'ERzeroToMany',
      fromRow: placeIn(parent, targets.length === 0 ? main : targets),
      toRow: placeIn(child, columns),
      ...(data.length === 0 ? {} : { data }),
    });
  });
  return draft.finish();
}
/** Which row holds a column with that name. Several columns together go from table to table. */
function placeIn({ columns }: Table, names: readonly string[]): number | undefined {
  const at = columns.findIndex((one) => names.some((name) => sameName(name, one.name)));
  return names.length > 1 || at === -1 ? undefined : at;
}
/** In the order that people know. A primary key always has to be filled in. */
const keysSaid = ({ keys }: Column): ColumnKey[] => [
  ...(['PK', 'FK'] as const).filter((key) => keys.has(key)),
  ...[...keys].filter((key) => key.startsWith('UK')),
  ...(keys.has('NN') && !keys.has('PK') ? (['NN'] as const) : []),
  ...[...keys].filter((key) => key.startsWith('IX')),
];
/** Whether the column is the whole of the key of its table. */
const isAlone = (table: Table, column: Column): boolean =>
  column.keys.has('PK') && table.columns.filter((one) => one.keys.has('PK')).length === 1;
