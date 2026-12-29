import type { Dialect } from '../database/types';
/** Tables and columns that have another name in the drawing get it wherever SQL calls them by the old one. */
import { quotedIn, TAKEN } from '../database/writeSql';
import {
  isCalled,
  isWord,
  swapped,
  tableNamed,
  tablesIn,
  type Part,
  type Script,
  type Swap,
} from './sqlScript';
import {
  after,
  bareName,
  inBrackets,
  nameAt,
  placedTokens,
  sameName,
  upper,
  type Placed,
} from './sqlTokens';

/** What a table and its columns were called, and are called now. */
export type Renamed = {
  readonly was: string;
  readonly now: string;
  readonly columns: ReadonlyMap<string, string>;
};

/** Words of SQL that a name can be only with quotation marks, besides those that all databases take. */
const FIRST = new Set('exclude fulltext spatial period like key index'.split(' '));
export const spelled = (name: string, dialect: Dialect): string => {
  const [sign, end] = dialect === 'mysql' ? ['`', '`'] : ['"', '"'];
  return FIRST.has(name) ? `${sign}${name}${end}` : quotedIn(dialect)(name);
};
/** A name in the way that the one before it was written. */
function likeOld(name: string, old: string, dialect: Dialect): string {
  const [sign = ''] = old;
  if (sign === '[') return `[${name}]`;
  if (sign === '"' || sign === '`') return `${sign}${name.replaceAll(sign, sign + sign)}${sign}`;
  const isPlain = /^[\p{L}_][\p{L}\p{N}_]*$/u.test(name) && !TAKEN.has(name.toLowerCase());
  return isPlain && !FIRST.has(name.toLowerCase()) ? name : spelled(name, dialect);
}

export function renamedScript(
  script: Script,
  renames: readonly Renamed[],
  dialect: Dialect,
): Script {
  const tables = tablesIn(script);
  const named = (name: string): Renamed | undefined => {
    const table = tableNamed(tables, name);
    return renames.find(({ was }) => table !== undefined && sameName(was, table));
  };
  /** The name of a table that begins at a token, with all its parts. */
  const pathSwaps = (tokens: readonly Placed[], at: number, end: number): Swap[] => {
    const own = tokens.slice(at, end).filter((_, i) => i % 2 === 0);
    const found = named(own.map(({ token }) => bareName(token)).join('.'));
    const [first, last] = [own[0], own.at(-1)];
    if (found === undefined || found.was === found.now || !first || !last) return [];
    const [old, now] = [found.was.split('.'), found.now.split('.')];
    // Without the schema, as long as that is the same
    const isShort =
      own.length < old.length && old.slice(0, -1).join('.') === now.slice(0, -1).join('.');
    const parts = isShort ? now.slice(-own.length) : now;
    const text = parts
      .map((part, i) => likeOld(part, (own[own.length - parts.length + i] ?? last).token, dialect))
      .join('.');
    return [{ start: first.start, end: last.end, text }];
  };
  /** What a text says of columns. `isFree` tells those that stand in no brackets. */
  const inside = (
    tokens: readonly Placed[],
    own: Renamed | undefined,
    isFree: (at: number) => boolean,
  ): Swap[] => {
    const words = tokens.map(({ token }) => token);
    const swaps: Swap[] = [];
    let depth = 0;
    let past = 0;
    const swapColumn = (one: Placed | undefined, of: Renamed | undefined): void => {
      const now = [...(of?.columns ?? [])].find(([was]) => isCalled(one?.token, was))?.[1];
      if (one !== undefined && now !== undefined)
        swaps.push({ start: one.start, end: one.end, text: likeOld(now, one.token, dialect) });
    };
    tokens.forEach((one, i) => {
      if (one.token === '(') depth += 1;
      if (one.token === ')') depth -= 1;
      if (i < past) return;
      if (upper(one.token) === 'REFERENCES' && isWord(words[i + 1])) {
        const { name, end } = nameAt(words, i + 1);
        swaps.push(...pathSwaps(tokens, i + 1, end));
        past = words[end] === '(' ? inBrackets(words, end).end : end;
        tokens.slice(end, past).forEach((inner) => {
          swapColumn(inner, named(name));
        });
        return;
      }
      const isPart = words[i - 1] === '.' || words[i + 1] === '(';
      if ((depth > 0 || isFree(i)) && (!isPart || isFree(i))) swapColumn(one, own);
    });
    return swaps;
  };

  const headOf = (part: Part): { head: string; table: string } => {
    const { kind, head, table } = part;
    const tokens = placedTokens(head);
    const words = tokens.map(({ token }) => token);
    const own = named(table);
    const now = own?.now ?? table;
    if (kind === 'other') return { head, table };
    if (kind === 'table' || kind === 'alter') {
      const at = words.findIndex(
        (_, i) => i > after(words, 'TABLE') - 1 && nameAt(words, i).name === table,
      );
      return { head: swapped(head, pathSwaps(tokens, at, nameAt(words, at).end)), table: now };
    }
    if (kind === 'remark') {
      const { end } = nameAt(words, 3);
      const isColumn = upper(words[2]) === 'COLUMN';
      const past = isColumn ? end - 2 : end;
      const swaps = pathSwaps(tokens, 3, past);
      const column = isColumn ? inside(tokens, own, (i) => i === end - 1) : [];
      return { head: swapped(head, [...swaps, ...column]), table: now };
    }
    const on = after(words, 'ON');
    const at = upper(words[on]) === 'ONLY' ? on + 1 : on;
    const where = after(words, 'WHERE');
    const { end } = nameAt(words, at);
    const swaps = inside(tokens.slice(end), own, (i) => where >= 0 && i + end >= where);
    return { head: swapped(head, [...pathSwaps(tokens, at, end), ...swaps]), table: now };
  };
  const rawOf = (part: Part, raw: string): string => {
    const tokens = placedTokens(raw);
    const at = columnAt(part, raw);
    return swapped(
      raw,
      inside(tokens, named(part.table), (i) => i === at),
    );
  };
  return {
    ...script,
    parts: script.parts.map((part) => ({
      ...part,
      ...headOf(part),
      units: part.units.map((unit) => ({ ...unit, raw: rawOf(part, unit.raw) })),
    })),
  };
}

const KEYS = new Set(
  'PRIMARY FOREIGN UNIQUE CONSTRAINT KEY INDEX CHECK EXCLUDE LIKE FULLTEXT SPATIAL PERIOD'.split(
    ' ',
  ),
);
/** Where the name of the column stands that an entry is about, or -1 where it is about none, such as a key. */
export function columnAt({ kind }: Pick<Part, 'kind'>, raw: string): number {
  const words = placedTokens(raw).map(({ token }) => upper(token));
  const [first = '', second = ''] = words;
  if (first === '') return -1;
  if (kind === 'table') return KEYS.has(first) ? -1 : 0;
  if (!['ADD', 'ALTER', 'DROP', 'MODIFY'].includes(first)) return -1;
  if (second === 'COLUMN') return 2;
  return KEYS.has(second) ? -1 : 1;
}
