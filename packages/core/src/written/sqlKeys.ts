/** The keys and the indexes of a table, from the words of SQL. */
import type { ColumnKey, ColumnText } from '../database/row';
import {
  after,
  bareName,
  inBrackets,
  nameAt,
  namesIn,
  outside,
  sameName,
  split,
  upper,
} from './sqlTokens';

export type Column = Omit<ColumnText, 'keys'> & { readonly keys: Set<ColumnKey> };
export type Table = { name: string; columns: Column[]; note?: string };
export type Reference = {
  from: string;
  to: string;
  columns: readonly string[];
  /** Left out, they are those of the primary key. */
  targets: readonly string[];
  /** What becomes of the row when the other one is deleted. */
  onDelete: string | undefined;
  /** The same when its key changes. */
  onUpdate: string | undefined;
  /** Said by a relation of the program alone, which the database knows nothing of. */
  isLoose?: boolean;
};

/** What of the text has no place in the drawing, by the words that SQL has for it, and how often. */
export type LeftOut = Map<string, number>;
export const leave = (left: LeftOut, word: string): void => {
  left.set(word, (left.get(word) ?? 0) + 1);
};
export type Reading = { readonly references: Reference[]; readonly left: LeftOut };

/** `ON DELETE SET NULL` */
function actionAt(tokens: readonly string[], when: 'DELETE' | 'UPDATE'): string | undefined {
  const at = after(tokens, 'ON', when);
  if (at < 0) return undefined;
  const said = tokens.slice(at, at + 2).map(upper);
  return said.slice(0, /^(?:SET|NO)$/u.test(said[0] ?? '') ? 2 : 1).join(' ');
}
/** `REFERENCES users (id) ON DELETE CASCADE`, from the word after the first. */
export function referenceAt(
  tokens: readonly string[],
  at: number,
): Omit<Reference, 'from' | 'columns'> {
  const { name: to, end } = nameAt(tokens, at);
  return {
    to,
    targets: tokens[end] === '(' ? namesIn(inBrackets(tokens, end).inner) : [],
    onDelete: actionAt(tokens, 'DELETE'),
    onUpdate: actionAt(tokens, 'UPDATE'),
  };
}

export function mark({ columns }: Table, names: readonly string[], key: ColumnKey): void {
  columns
    .filter((column) => names.some((name) => sameName(name, column.name)))
    .forEach((column) => {
      column.keys.add(key);
    });
}
/** Several columns get one number, and their places where they are not in the order of the rows. */
export function markTogether(table: Table, names: readonly string[], kind: 'UK' | 'IX'): void {
  if (names.length < 2) {
    mark(table, names, kind);
    return;
  }
  const known = table.columns.flatMap(({ keys }) => [...keys]);
  const numbers = known
    .filter((key) => key.startsWith(kind))
    .map((key) => Number.parseInt(key.slice(2) || '0', 10));
  const group = `${kind}${String(Math.max(0, ...numbers) + 1)}` as const;
  const places = names.map((name) => table.columns.findIndex((one) => sameName(one.name, name)));
  const isInOrder = places.every((place, i) => i === 0 || place > (places[i - 1] ?? 0));
  names.forEach((name, i) => {
    mark(table, [name], isInOrder ? group : `${group}.${String(i + 1)}`);
  });
}

/** The words behind the columns that change what an index is for. */
const SPECIAL = ['WHERE', 'INCLUDE', 'FULLTEXT', 'SPATIAL', 'PARSER'];
/** The columns of an index that is no more than those: `UNIQUE INDEX by_mail USING btree (mail, at)`. */
export function plainIndex(
  columns: readonly { readonly name: string }[],
  tokens: readonly string[],
): string[] | undefined {
  const open = tokens.indexOf('(');
  const { inner } = inBrackets(tokens, open);
  const words = new Set(outside(tokens).map(upper));
  // The first 255 letters are what is written for a long text in MySQL
  const parts = split(inner).map((part) => part.join(' ').replace(/ asc$| \( 255 \)$/iu, ''));
  const names = namesIn(inner);
  const way = after(tokens, 'USING');
  const isPlain =
    open !== -1 &&
    parts.every((part, i) => bareName(part) === names[i]) &&
    names.every((name) => columns.some((one) => sameName(one.name, name))) &&
    (way < 0 || upper(tokens[way]) === 'BTREE') &&
    !SPECIAL.some((word) => words.has(word));
  return isPlain ? names : undefined;
}
/** One that is more than its columns is left out. */
export function readIndex(table: Table, tokens: readonly string[], left: LeftOut): void {
  const isUnique = outside(tokens).some((token) => upper(token) === 'UNIQUE');
  const names = plainIndex(table.columns, tokens);
  if (names === undefined) leave(left, isUnique ? 'UNIQUE INDEX' : 'INDEX');
  else markTogether(table, names, isUnique ? 'UK' : 'IX');
}

/** What an entry of a table is that is no column. */
export function readKey(
  table: Table,
  tokens: readonly string[],
  { references, left }: Reading,
): void {
  const words = outside(tokens).map(upper);
  const columnsFrom = (at: number): string[] => {
    const open = tokens.indexOf('(', at);
    return open === -1 ? [] : namesIn(inBrackets(tokens, open).inner);
  };
  const foreign = after(tokens, 'FOREIGN', 'KEY');
  const primary = after(tokens, 'PRIMARY', 'KEY');
  if (foreign >= 0) {
    const columns = columnsFrom(foreign);
    const to = after(tokens, 'REFERENCES');
    if (to >= 0) references.push({ from: table.name, columns, ...referenceAt(tokens, to) });
    mark(table, columns, 'FK');
  } else if (primary >= 0) mark(table, columnsFrom(primary), 'PK');
  else if (words.includes('CHECK')) leave(left, 'CHECK');
  else if (words.some((word) => word === 'UNIQUE' || word === 'KEY' || word === 'INDEX'))
    readIndex(table, tokens, left);
  else leave(left, words[0] ?? '');
}
