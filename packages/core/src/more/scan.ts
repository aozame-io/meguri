/** The words of a text whose statements do not end with their lines, one after the other. */
import type { DiagramError } from '../file/error';
import { bare, cannotRead, lineAt } from '../written/lines';
import type { Range } from './kind';

export type Token = { readonly kind: string; readonly said: string; readonly at: Range };
export type Tokens = {
  readonly head: Range;
  /** The next one, and nothing behind the last. */
  readonly peek: () => Token | undefined;
  /** The next one, when it is of this kind. */
  readonly take: (kind: string) => Token | undefined;
  /** The same for one that has to be there. */
  readonly need: (kind: string) => Token;
  /** That the next one cannot be read. */
  readonly wrong: () => DiagramError;
};
/** `rules` are patterns by their kinds, the first that fits, without signs behind them. What is called `skip…` says nothing. */
export function tokensOf(
  text: string,
  header: RegExp,
  rules: Readonly<Record<string, RegExp>>,
): Tokens {
  const clean = bare(text);
  const start = clean.length - clean.trimStart().length;
  const end = start + (header.exec(clean.slice(start))?.[0].length ?? 0);
  const all = new RegExp(
    [...Object.entries(rules), ['unknown', /[\s\S]/u] as const]
      .map(([kind, { source }]) => `(?<${kind}>${source})`)
      .join('|'),
    'gu',
  );
  const tokens = [...clean.slice(end).matchAll(all)].flatMap(({ 0: said, index, groups = {} }) => {
    const [kind = 'unknown'] =
      Object.entries(groups).find(([, one]: [string, string | undefined]) => one !== undefined) ??
      [];
    const from = end + index;
    return kind.startsWith('skip') ? [] : [{ kind, said, at: [from, from + said.length] as const }];
  });
  let next = 0;
  const wrong = (): DiagramError => {
    const line = lineAt(clean, tokens[next]?.at[0] ?? clean.trimEnd().length);
    return cannotRead(line, clean.split('\n')[line - 1] ?? '');
  };
  const take = (kind: string): Token | undefined => {
    const token = tokens[next];
    if (token?.kind !== kind) return undefined;
    next += 1;
    return token;
  };
  return {
    head: [start, end],
    peek: () => tokens[next],
    take,
    need(kind) {
      const token = take(kind);
      if (token === undefined) throw wrong();
      return token;
    },
    wrong,
  };
}
/** As many as there are, each read by `one`. */
export function manyOf<T>(one: () => T | undefined): T[] {
  const all: T[] = [];
  let found = one();
  // oxlint-disable-next-line no-restricted-syntax -- each one begins where the one before it ends
  while (found !== undefined) {
    all.push(found);
    found = one();
  }
  return all;
}
