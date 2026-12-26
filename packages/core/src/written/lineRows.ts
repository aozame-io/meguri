/** The rows of a table that are written anew: lines that stay as they are, and those that change, go or come. */
import type { Grammar, Statement } from './lineGrammar';

export type RowLine = { readonly at: number; readonly said: string; readonly statement: Statement };
export type RowChanges = {
  /** What stands in a line now. Nothing for one that is gone. */
  readonly lines: ReadonlyMap<number, string | undefined>;
  /** What comes below a line. */
  readonly below: ReadonlyMap<number, readonly string[]>;
};
export const rowsIn = (rows = ''): string[] => rows.split('\n').filter((row) => row !== '');

/** Nothing when the lines cannot be told apart: then the whole table is to be written anew. */
export function rowChanges(
  id: string,
  own: readonly RowLine[],
  { was, now, first }: { was: string[]; now: string[]; first: number | undefined },
  { row = (text) => text, rowBeside, block = () => 0 }: Grammar,
): RowChanges | undefined {
  if (own.some(({ statement }) => statement.isWhole === true)) return undefined;
  const lines = new Map<number, string | undefined>();
  const below = new Map<number, string[]>();
  const written = (text: string, like: RowLine | undefined): string =>
    like?.statement.isBeside === true && rowBeside !== undefined
      ? rowBeside(id, row(text))
      : row(text);
  const isDone = [0, 1].every((which) => {
    const [before, after] = [was, now].map((rows) => rows.filter((one) => block(one) === which));
    const mine = own.filter(({ said }) => block(said) === which);
    if (before === undefined || after === undefined || mine.length !== before.length) return false;
    let start = 0;
    // oxlint-disable-next-line no-restricted-syntax -- counts as far as the two are the same
    while (start < before.length && before[start] === after[start]) start += 1;
    let same = 0;
    const most = Math.min(before.length, after.length) - start;
    // oxlint-disable-next-line no-restricted-syntax -- counts as far as the two are the same, from their ends
    while (same < most && before.at(-1 - same) === after.at(-1 - same)) same += 1;
    const [old, next] = [
      mine.slice(start, mine.length - same),
      after.slice(start, after.length - same),
    ];
    old.forEach((line, i) => {
      const text = next[i];
      lines.set(line.at, text === undefined ? undefined : written(text, line));
    });
    const more = next.slice(old.length);
    if (more.length === 0) return true;
    // Behind the last one that stands before them, or else above all
    const like = old.at(-1) ?? mine[start - 1] ?? mine[0] ?? own.at(-1);
    const isAbove = old.length === 0 && start === 0 && mine.length > 0;
    const at = isAbove ? (mine[0]?.at ?? 0) - 1 : (like?.at ?? first);
    if (at === undefined) return false;
    below.set(at, [...(below.get(at) ?? []), ...more.map((text) => written(text, like))]);
    return true;
  });
  return isDone ? { lines, below } : undefined;
}
