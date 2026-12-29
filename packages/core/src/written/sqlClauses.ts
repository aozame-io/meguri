/** What is said of a column in SQL, clause by clause: `mail text NOT NULL DEFAULT 'none' UNIQUE`. */
import { AFTER_TYPE } from './sqlRead';
import {
  inBrackets,
  joined,
  nameAt,
  placedTokens,
  tokensOf,
  upper,
  type Placed,
} from './sqlTokens';

export type ClauseKind =
  | 'NOT NULL'
  | 'NULL'
  | 'PRIMARY KEY'
  | 'UNIQUE'
  | 'DEFAULT'
  | 'COUNTS'
  | 'COMMENT'
  | 'REFERENCES'
  | 'other';
type Clause = { readonly kind: ClauseKind; readonly from: number; readonly to: number };
export type ColumnWords = {
  readonly raw: string;
  readonly tokens: readonly Placed[];
  /** Where the name stands among them, and what comes after the type. */
  readonly at: number;
  readonly past: number;
  readonly clauses: readonly Clause[];
};

/** The clause that begins at a word, and where it ends. */
function clauseAt(words: readonly string[], from: number): { kind: ClauseKind; to: number } {
  const [word, next] = [upper(words[from]), upper(words[from + 1])];
  const pastBrackets = (at: number): number => (words[at] === '(' ? inBrackets(words, at).end : at);
  /** Up to the next word that says something else. */
  const upTo = (at: number): number => {
    let depth = 0;
    const end = words.findIndex((one, i) => {
      if (i < at) return false;
      if (one === '(') depth += 1;
      if (one === ')') depth -= 1;
      return depth === 0 && one !== ')' && AFTER_TYPE.has(upper(one));
    });
    return end === -1 ? words.length : end;
  };
  if (word === 'CONSTRAINT') return clauseAt(words, from + 2);
  if (word === 'NOT' && next === 'NULL') return { kind: 'NOT NULL', to: from + 2 };
  if (word === 'NULL') return { kind: 'NULL', to: from + 1 };
  if (word === 'PRIMARY') {
    const isTurned = ['ASC', 'DESC'].includes(upper(words[from + 2]));
    return { kind: 'PRIMARY KEY', to: from + (isTurned ? 3 : 2) };
  }
  if (word === 'UNIQUE') return { kind: 'UNIQUE', to: from + (next === 'KEY' ? 2 : 1) };
  if (word === 'DEFAULT') return { kind: 'DEFAULT', to: upTo(pastBrackets(from + 1) + 1) };
  if (word === 'AUTO_INCREMENT' || word === 'AUTOINCREMENT')
    return { kind: 'COUNTS', to: from + 1 };
  if (word === 'IDENTITY') return { kind: 'COUNTS', to: pastBrackets(from + 1) };
  if (word === 'COMMENT') return { kind: 'COMMENT', to: from + 2 };
  if (word === 'GENERATED') {
    const as = words.findIndex((one, i) => i > from && upper(one) === 'AS');
    if (as !== -1 && upper(words[as + 1]) === 'IDENTITY')
      return { kind: 'COUNTS', to: pastBrackets(as + 2) };
    return { kind: 'other', to: as === -1 ? upTo(from + 1) : upTo(pastBrackets(as + 1)) };
  }
  if (word === 'REFERENCES') return { kind: 'REFERENCES', to: referenceEnd(words, from) };
  return { kind: 'other', to: Math.max(from + 1, upTo(pastBrackets(from + 1))) };
}
/** Where a reference ends that begins there, with all that follows from it. */
export function referenceEnd(words: readonly string[], from: number): number {
  const { end } = nameAt(words, from + 1);
  let at = words[end] === '(' ? inBrackets(words, end).end : end;
  const lengthAt = (): number => {
    const [first, second, third] = words.slice(at, at + 3).map(upper);
    if (first === 'MATCH' || first === 'INITIALLY') return 2;
    if (first === 'DEFERRABLE') return 1;
    if (first === 'NOT' && second === 'DEFERRABLE') return 2;
    if (first !== 'ON' || (second !== 'DELETE' && second !== 'UPDATE')) return 0;
    return third === 'SET' || third === 'NO' ? 4 : 3;
  };
  // oxlint-disable-next-line no-restricted-syntax -- goes on as long as one more follows from it
  while (lengthAt() > 0) at += lengthAt();
  return Math.min(at, words.length);
}

/** The words of a column whose name stands at `at`. */
export function columnWords(raw: string, at = 0): ColumnWords {
  const tokens = placedTokens(raw);
  const words = tokens.map(({ token }) => token);
  const found = words.findIndex((word, i) => i > at && AFTER_TYPE.has(upper(word)));
  const past = found === -1 ? words.length : found;
  const clauses: Clause[] = [];
  let from = past;
  // oxlint-disable-next-line no-restricted-syntax -- each clause says where the next one begins
  while (from < words.length) {
    const { kind, to } = clauseAt(words, from);
    clauses.push({ kind, from, to: Math.max(to, from + 1) });
    from = Math.max(to, from + 1);
  }
  return { raw, tokens, at, past, clauses };
}
export const hasClause = ({ clauses }: ColumnWords, kind: ClauseKind): boolean =>
  clauses.some((one) => one.kind === kind);

/** Without the tokens from one to another, and without the space before them. */
function cut(raw: string, tokens: readonly Placed[], from: number, to: number): string {
  const [start, end] = [tokens[from - 1]?.end ?? 0, tokens[to - 1]?.end ?? raw.length];
  return raw.slice(0, start) + raw.slice(end);
}
/** Without the clauses of one kind. */
export const withoutClause = (words: ColumnWords, ...kinds: readonly ClauseKind[]): ColumnWords =>
  columnWords(
    words.clauses
      .filter(({ kind }) => kinds.includes(kind))
      .reduceRight((raw, { from, to }) => cut(raw, words.tokens, from, to), words.raw),
    words.at,
  );
/** With one more, right behind the type or behind all. */
export function withClause(words: ColumnWords, text: string, isFirst = false): ColumnWords {
  const end = isFirst ? (words.tokens[words.past - 1]?.end ?? words.raw.length) : words.raw.length;
  return columnWords(`${words.raw.slice(0, end)} ${text}${words.raw.slice(end)}`, words.at);
}
export function withType(words: ColumnWords, type: string): ColumnWords {
  const start = words.tokens[words.at]?.end ?? words.raw.length;
  const end = words.tokens[words.past - 1]?.end ?? words.raw.length;
  const own = type === '' ? '' : ` ${type}`;
  return columnWords(words.raw.slice(0, start) + own + words.raw.slice(end), words.at);
}

/** Whether a text is whole in itself, so that nothing after it is taken for a part of it. */
function isWhole(tokens: readonly string[]): boolean {
  let depth = 0;
  return (
    tokens.every((token) => {
      if (token === '(') depth += 1;
      if (token === ')') depth -= 1;
      return (
        depth >= 0 &&
        token !== ';' &&
        upper(token) !== 'GO' &&
        !(token === ',' && depth === 0) &&
        !/^(?:['"`]|\$\w*)$/u.test(token)
      );
    }) && depth === 0
  );
}
const isPlainText = (text: string): boolean => !/--|\/\*/u.test(text);
/** A type as it can stand in a statement. What nobody could read there gets quotation marks. */
export function typeSaid(type: string): string {
  const flat = type.replaceAll(/\s+/gu, ' ').trim();
  const tokens = tokensOf(flat);
  const isType =
    isPlainText(flat) && isWhole(tokens) && !tokens.some((token) => AFTER_TYPE.has(upper(token)));
  return isType ? flat : `"${flat.replaceAll('"', '""')}"`;
}
/** The same for a value. */
export function valueSaid(value: string): string {
  const flat = value.replaceAll(/\s+/gu, ' ').trim();
  const tokens = tokensOf(flat);
  if (!isPlainText(flat) || !isWhole(tokens)) return `'${flat.replaceAll("'", "''")}'`;
  const isOther = tokens.slice(1).some((token) => AFTER_TYPE.has(upper(token)));
  return isOther && !flat.startsWith('(') ? `(${flat})` : flat;
}
/** As it is when it comes back from the text. */
export const readBack = (said: string): string => joined(tokensOf(said));
