/** The tables of a database, from the statements that make them (`CREATE TABLE`), and the keys between them. */
import {
  COUNTS_UP,
  ON_DELETE,
  rowOfColumn,
  withNote,
  type ColumnKey,
  type ColumnText,
} from '../database/row';
import { DiagramError } from '../file/error';
import { drafting, type Sketch } from './sketch';
import { bareName, joined, tokensOf, unquoted, upper } from './sqlTokens';

/** What ends the type of a column. */
const AFTER_TYPE = new Set(
  'NOT NULL DEFAULT PRIMARY UNIQUE REFERENCES CHECK CONSTRAINT COLLATE GENERATED AS AUTO_INCREMENT AUTOINCREMENT IDENTITY ON COMMENT CHARACTER CHARSET ENCODE KEY'.split(
    ' ',
  ),
);
/** What begins an entry of a table that is no column. */
const NO_COLUMN = new Set('KEY INDEX CHECK EXCLUDE LIKE FULLTEXT SPATIAL PERIOD'.split(' '));

type Column = Omit<ColumnText, 'keys'> & { readonly keys: Set<ColumnKey> };
type Table = { name: string; columns: Column[]; note?: string };
type Reference = {
  from: string;
  to: string;
  columns: readonly string[];
  /** Left out, they are those of the primary key. */
  targets: readonly string[];
  /** What becomes of the row when the other one is deleted. */
  onDelete: string | undefined;
};

/** The parts between commas, not looking into brackets. */
function split(tokens: readonly string[]): string[][] {
  const parts: string[][] = [[]];
  let depth = 0;
  tokens.forEach((token) => {
    if (token === '(') depth += 1;
    if (token === ')') depth -= 1;
    if (token === ',' && depth === 0) parts.push([]);
    else parts.at(-1)?.push(token);
  });
  return parts;
}
/** What stands in the brackets that open at a token, and where they close. */
function inBrackets(tokens: readonly string[], at: number): { inner: string[]; end: number } {
  let depth = 0;
  // oxlint-disable-next-line no-restricted-syntax -- stops where the bracket is closed
  for (let i = at; i < tokens.length; i += 1) {
    if (tokens[i] === '(') depth += 1;
    if (tokens[i] === ')') depth -= 1;
    if (depth === 0) return { inner: tokens.slice(at + 1, i), end: i + 1 };
  }
  return { inner: tokens.slice(at + 1), end: tokens.length };
}
/** `shop.orders`, from a token on. */
function nameAt(tokens: readonly string[], at: number): { name: string; end: number } {
  let end = at + 1;
  const parts = [bareName(tokens[at] ?? '')];
  // oxlint-disable-next-line no-restricted-syntax -- reads on while there is one more part after a dot
  while (tokens[end] === '.' && tokens[end + 1] !== undefined) {
    parts.push(bareName(tokens[end + 1] ?? ''));
    end += 2;
  }
  return { name: parts.join('.'), end };
}
const namesIn = (tokens: readonly string[]): string[] =>
  split(tokens).flatMap(([name]) => (name === undefined ? [] : [bareName(name)]));
const after = (tokens: readonly string[], ...words: readonly string[]): number => {
  const at = tokens.findIndex((_, i) => words.every((word, k) => upper(tokens[i + k]) === word));
  return at === -1 ? -1 : at + words.length;
};
const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** `REFERENCES users (id) ON DELETE CASCADE`, from the word after the first. */
function referenceAt(tokens: readonly string[], at: number): Omit<Reference, 'from' | 'columns'> {
  const { name: to, end } = nameAt(tokens, at);
  const onDelete = after(tokens, 'ON', 'DELETE');
  const said = onDelete < 0 ? [] : tokens.slice(onDelete, onDelete + 2).map(upper);
  return {
    to,
    targets: tokens[end] === '(' ? namesIn(inBrackets(tokens, end).inner) : [],
    onDelete:
      onDelete < 0
        ? undefined
        : said.slice(0, /^(?:SET|NO)$/u.test(said[0] ?? '') ? 2 : 1).join(' '),
  };
}

/** A key that is told apart from the columns. */
function readKey(table: Table, tokens: readonly string[], references: Reference[]): void {
  const mark = (names: readonly string[], key: ColumnKey): void => {
    table.columns.forEach((column) => {
      if (names.some((name) => sameName(name, column.name))) column.keys.add(key);
    });
  };
  const columnsFrom = (at: number): string[] => {
    const open = tokens.indexOf('(', at);
    return open === -1 ? [] : namesIn(inBrackets(tokens, open).inner);
  };
  const foreign = after(tokens, 'FOREIGN', 'KEY');
  if (foreign >= 0) {
    const columns = columnsFrom(foreign);
    const to = after(tokens, 'REFERENCES');
    if (to >= 0) references.push({ from: table.name, columns, ...referenceAt(tokens, to) });
    mark(columns, 'FK');
    return;
  }
  const primary = after(tokens, 'PRIMARY', 'KEY');
  if (primary >= 0) mark(columnsFrom(primary), 'PK');
  else if (tokens.some((token) => upper(token) === 'UNIQUE')) {
    const names = columnsFrom(0);
    if (names.length < 2) mark(names, 'UK');
    else {
      const known = table.columns.flatMap(({ keys }) => [...keys]);
      const numbers = known.map((key) => Number(/^UK(?<number>\d+)$/u.exec(key)?.[1] ?? 0));
      mark(names, `UK${String(Math.max(0, ...numbers) + 1)}`);
    }
  }
}

function readColumn(tokens: readonly string[], table: Table, references: Reference[]): void {
  const name = bareName(tokens[0] ?? '');
  const last = tokens.findIndex((token, i) => i > 0 && AFTER_TYPE.has(upper(token)));
  const said = last === -1 ? [] : tokens.slice(last);
  const keys = new Set<ColumnKey>();
  if (after(said, 'PRIMARY', 'KEY') >= 0) keys.add('PK');
  if (after(said, 'UNIQUE') >= 0) keys.add('UK');
  const to = after(said, 'REFERENCES');
  if (to >= 0) {
    keys.add('FK');
    references.push({ from: table.name, columns: [name], ...referenceAt(said, to) });
  }
  if (after(said, 'NOT', 'NULL') >= 0) keys.add('NN');
  const isCounting = ['AUTO_INCREMENT', 'AUTOINCREMENT', 'IDENTITY'].some(
    (word) => after(said, word) >= 0,
  );
  const from = after(said, 'DEFAULT');
  // The first word is of the value whatever it is: `DEFAULT NULL`
  const end = said.findIndex((token, i) => i > from && AFTER_TYPE.has(upper(token)));
  const value = from < 0 ? '' : joined(said.slice(from, end === -1 ? undefined : end));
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

function readTable(statement: readonly string[], references: Reference[]): Table | undefined {
  let at = after(statement, 'TABLE');
  if (upper(statement[0]) !== 'CREATE' || at < 0) return undefined;
  if (upper(statement[at]) === 'IF') at += 3;
  const { name, end } = nameAt(statement, at);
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
    else readColumn(rest, table, references);
  });
  keys.forEach((key) => {
    readKey(table, key, references);
  });
  return table;
}

export const isSql = (text: string): boolean => /\bCREATE\s+(?:\w+\s+){0,3}TABLE\b/iu.test(text);

export function readSql(text: string): Sketch {
  const statements: string[][] = [[]];
  tokensOf(text).forEach((token) => {
    if (token === ';' || upper(token) === 'GO') statements.push([]);
    else statements.at(-1)?.push(token);
  });
  const references: Reference[] = [];
  const tables = statements.flatMap((statement) => readTable(statement, references) ?? []);
  if (tables.length === 0) throw new DiagramError('there is no CREATE TABLE in the text');

  const find = (name: string): Table | undefined =>
    tables.find((table) => sameName(table.name, name)) ??
    // Without the name of the schema on one of the sides
    tables.find((table) =>
      sameName(table.name.split('.').at(-1) ?? '', name.split('.').at(-1) ?? ''),
    );
  statements.forEach((statement) => {
    readComment(statement, find);
    if (upper(statement[0]) !== 'ALTER' || upper(statement[1]) !== 'TABLE') return;
    let at = 2;
    // oxlint-disable-next-line no-restricted-syntax -- goes past the words before the name
    while (['ONLY', 'IF', 'EXISTS'].includes(upper(statement[at]))) at += 1;
    const { name, end } = nameAt(statement, at);
    const table = find(name);
    if (table !== undefined)
      split(statement.slice(end)).forEach((entry) => {
        readKey(table, entry, references);
      });
  });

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
  references.forEach(({ from, to, columns, targets, onDelete }) => {
    const [child, parent] = [find(from), find(to)];
    if (child === undefined || parent === undefined) return;
    const own = child.columns.filter((one) => columns.some((name) => sameName(name, one.name)));
    const isNeeded = own.every(({ keys }) => keys.has('NN') || keys.has('PK'));
    const isOnly =
      own.length === 1 && own.every((one) => one.keys.has('UK') || isAlone(child, one));
    const main = parent.columns.filter(({ keys }) => keys.has('PK')).map(({ name }) => name);
    draft.edges.push({
      from: parent.name,
      to: child.name,
      label: '',
      start: isNeeded ? 'ERmandOne' : 'ERzeroToOne',
      end: isOnly ? 'ERzeroToOne' : 'ERzeroToMany',
      fromRow: placeIn(parent, targets.length === 0 ? main : targets),
      toRow: placeIn(child, columns),
      ...(onDelete === undefined ? {} : { data: [{ name: ON_DELETE, value: onDelete }] }),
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
];
/** Whether the column is the whole of the key of its table. */
const isAlone = (table: Table, column: Column): boolean =>
  column.keys.has('PK') && table.columns.filter((one) => one.keys.has('PK')).length === 1;
