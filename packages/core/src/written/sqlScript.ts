/** SQL in pieces that can be changed one by one: put together again, all that nobody changed is as it was written. */
import {
  after,
  bareName,
  inBrackets,
  nameAt,
  placedTokens,
  sameName,
  statementsIn,
  upper,
  type Placed,
} from './sqlTokens';

/** One of the entries between commas: a column or a key of a table, or a change of one. */
export type Unit = {
  readonly gap: string;
  readonly raw: string;
  /** What stands between it and its comma, and in the same line after that. */
  readonly pre: string;
  readonly remark: string;
};
export type Part = {
  readonly gap: string;
  /** `others` are the statements that say nothing of one table. */
  readonly kind: 'table' | 'alter' | 'index' | 'remark' | 'other';
  /** The table that it is about, by the name that it has there. */
  readonly table: string;
  /** All of it, or what comes before the entries. */
  readonly head: string;
  readonly units: readonly Unit[];
  readonly tail: string;
  readonly end: string;
};
export type Script = { readonly parts: readonly Part[]; readonly rest: string };

const REMARK = /^[^\S\n]*(?:--[^\n]*|\/\*[^\n]*?\*\/(?=[^\S\n]*\n))/u;
const remarkAt = (text: string, at: number): string => REMARK.exec(text.slice(at))?.[0] ?? '';

function unitsIn(text: string, tokens: readonly Placed[], from: number, to: number): Unit[] {
  const commas: Placed[] = [];
  let depth = 0;
  tokens.forEach((one) => {
    if (one.token === '(') depth += 1;
    if (one.token === ')') depth -= 1;
    if (one.token === ',' && depth === 0) commas.push(one);
  });
  let start = from;
  return [...commas, undefined].map((comma): Unit => {
    const stop = comma?.start ?? to;
    const own = tokens.filter((one) => one.start >= start && one.end <= stop);
    const [first, last] = [own[0]?.start ?? stop, own.at(-1)?.end ?? stop];
    const remark = remarkAt(text, comma?.end ?? last);
    const unit = {
      gap: text.slice(start, first),
      raw: text.slice(first, last),
      pre: comma === undefined ? '' : text.slice(last, stop),
      remark,
    };
    start = (comma?.end ?? last) + remark.length;
    return unit;
  });
}

/** Where the name begins in a statement about a table, and which kind it is. */
function aboutIn(words: readonly string[]): { kind: Part['kind']; at: number } {
  const [first, second, third] = words.map(upper);
  const past = (at: number, ...skipped: readonly string[]): number => {
    const more = words.slice(at).findIndex((word) => !skipped.includes(upper(word)));
    return more === -1 ? at : at + more;
  };
  const makes = words.slice(1, 8).find((word) => ['TABLE', 'INDEX', 'VIEW'].includes(upper(word)));
  if (first === 'CREATE' && upper(makes) === 'TABLE') {
    const at = past(after(words, 'TABLE'), 'IF', 'NOT', 'EXISTS');
    return { kind: words[nameAt(words, at).end] === '(' ? 'table' : 'other', at };
  }
  if (first === 'CREATE' && upper(makes) === 'INDEX' && after(words, 'ON') >= 0)
    return { kind: 'index', at: past(after(words, 'ON'), 'ONLY') };
  if (first === 'ALTER' && second === 'TABLE')
    return { kind: 'alter', at: past(2, 'ONLY', 'IF', 'EXISTS') };
  if (first === 'COMMENT' && second === 'ON' && (third === 'TABLE' || third === 'COLUMN'))
    return { kind: 'remark', at: 3 };
  return { kind: 'other', at: 0 };
}

function partIn(text: string, tokens: readonly Placed[]): Omit<Part, 'gap' | 'end'> {
  const words = tokens.map(({ token }) => token);
  const { kind, at } = aboutIn(words);
  const { name, end } = nameAt(words, at);
  const from = tokens[0]?.start ?? 0;
  const to = tokens.at(-1)?.end ?? 0;
  const isColumn = kind === 'remark' && upper(words[2]) === 'COLUMN';
  const table = isColumn ? name.split('.').slice(0, -1).join('.') : name;
  if (kind !== 'table' && kind !== 'alter')
    return { kind, table, head: text.slice(from, to), units: [], tail: '' };
  if (kind === 'alter') {
    const start = tokens[end - 1]?.end ?? to;
    const units = unitsIn(text, tokens.slice(end), start, to);
    return { kind, table, head: text.slice(from, start), units, tail: '' };
  }
  const open = tokens[end]?.end ?? to;
  const start = open + remarkAt(text, open).length;
  const { end: past } = inBrackets(words, end);
  const close = tokens[past - 1]?.start ?? to;
  const units = unitsIn(text, tokens.slice(end + 1, past - 1), start, close);
  const said = units.reduce(
    (sum, { gap, raw, pre, remark }) => sum + gap.length + raw.length + pre.length + remark.length,
    units.length - 1,
  );
  const isEmpty = units.length === 1 && units[0]?.raw === '';
  return {
    kind,
    table,
    head: text.slice(from, start),
    units: isEmpty ? [] : units,
    tail: text.slice(isEmpty ? start : start + said, to),
  };
}

export function scriptOf(text: string): Script {
  const all = placedTokens(text);
  const statements = statementsIn(all, ({ token }) => token);
  let at = 0;
  const parts = statements.map((tokens, i): Part => {
    const [from, to] = [tokens[0]?.start ?? 0, tokens.at(-1)?.end ?? 0];
    const next = statements[i + 1]?.[0]?.start ?? text.length;
    const sign = all.find(({ start }) => start >= to && start < next);
    const stop = sign?.end ?? to;
    const past = stop + remarkAt(text, stop).length;
    const around = { gap: text.slice(at, from), end: text.slice(to, past) };
    at = past;
    return Object.assign(around, partIn(text, tokens));
  });
  return { parts, rest: text.slice(at) };
}

/** Puts texts together. What follows a comment in the same line would be a part of it. */
const linked = (texts: readonly string[]): string =>
  texts.reduce((all, text) => {
    const line = all.slice(all.lastIndexOf('\n') + 1);
    const isOpen = text !== '' && line.includes('--') && !/^[^\S\n]*\n/u.test(text);
    const comment = /^(?:[^'"`]|'[^']*'|"[^"]*"|`[^`]*`)*?--/u.test(line);
    return isOpen && comment ? `${all}\n${text}` : all + text;
  }, '');
const textOfPart = ({ gap, head, units, tail, end }: Part): string[] => [
  gap,
  head,
  ...units.flatMap(({ gap: before, raw, pre, remark }, i) => {
    const isLast = i === units.length - 1;
    return [before, raw, isLast && pre.trim() === '' ? '' : pre, isLast ? '' : ',', remark];
  }),
  tail,
  end,
];
export const textOf = ({ parts, rest }: Script): string =>
  linked([...parts.flatMap(textOfPart), rest]);

export type Swap = { readonly start: number; readonly end: number; readonly text: string };
export const swapped = (text: string, swaps: readonly Swap[]): string =>
  swaps
    .toSorted((a, b) => b.start - a.start)
    .reduce((all, { start, end, text: own }) => all.slice(0, start) + own + all.slice(end), text);

const last = (path: string): string => path.split('.').at(-1) ?? path;
/** The first one for each key. */
export const firstBy = <T>(all: readonly T[], keyOf: (one: T) => string): ReadonlyMap<string, T> =>
  new Map(all.toReversed().map((one) => [keyOf(one), one]));
type Named = Readonly<Record<'whole' | 'short', ReadonlyMap<string, string>>>;
const named = new WeakMap<readonly string[], Named>();
/** The table that a name means: the schema can be left out on one of the sides. */
export function tableNamed(tables: readonly string[], name: string): string | undefined {
  const known = named.get(tables) ?? {
    whole: firstBy(tables, (one) => one.toLowerCase()),
    short: firstBy(tables, (one) => last(one).toLowerCase()),
  };
  named.set(tables, known);
  return known.whole.get(name.toLowerCase()) ?? known.short.get(last(name).toLowerCase());
}
export const tablesIn = ({ parts }: Script): string[] =>
  parts.flatMap(({ kind, table }) => (kind === 'table' ? [table] : []));
export const isWord = (token = ''): boolean => /^[\p{L}_#@"`[]/u.test(token);
export const isCalled = (token: string | undefined, name: string): boolean =>
  token !== undefined && isWord(token) && sameName(bareName(token), name);
