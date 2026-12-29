/** The words and signs of SQL. */

const TOKENS =
  /--[^\n]*|\/\*[\s\S]*?\*\/|(?<token>\$(?<tag>\w*)\$[\s\S]*?\$\k<tag>\$|'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]\s][^\]]*\]|[\p{L}_#@$][\p{L}\p{N}_#@$]*|\d+(?:\.\d+)?|[^\s])/gu;
/** A token, and where it stands in the text. */
export type Placed = { readonly token: string; readonly start: number; readonly end: number };
export const placedTokens = (text: string): Placed[] =>
  [...text.matchAll(TOKENS)].flatMap(({ groups, index }) => {
    const token = groups?.['token'];
    return token === undefined ? [] : [{ token, start: index, end: index + token.length }];
  });
export const tokensOf = (text: string): string[] => placedTokens(text).map(({ token }) => token);
export const upper = (token: string | undefined): string => token?.toUpperCase() ?? '';
/** What can stand before the word for a table: `CREATE UNLOGGED TABLE`. */
const KINDS_OF_TABLE = new Set(
  'OR REPLACE GLOBAL LOCAL TEMP TEMPORARY UNLOGGED EXTERNAL FOREIGN COLUMN'.split(' '),
);
/**
 * The statements, without what stands between them. The next table begins a new one also where the sign before it is
 * missing: not all databases ask for it.
 */
export function statementsIn<T>(all: readonly T[], tokenOf: (one: T) => string): T[][] {
  const statements: T[][] = [[]];
  const words = all.map((one) => upper(tokenOf(one)));
  const makesTable = (at: number): boolean =>
    words[at] === 'CREATE' &&
    words.slice(at + 1, at + 5).find((word) => !KINDS_OF_TABLE.has(word)) === 'TABLE';
  let depth = 0;
  /** Whether it makes something else, which can have more statements in it. */
  let isOther = false;
  all.forEach((one, i) => {
    const word = words[i] ?? '';
    if (word === ';' || word === 'GO') {
      [depth, isOther] = [0, false];
      statements.push([]);
      return;
    }
    if (word === '(') depth += 1;
    if (word === ')') depth -= 1;
    if (depth === 0 && !isOther && makesTable(i)) statements.push([]);
    if (statements.at(-1)?.length === 0) isOther = word === 'CREATE' && !makesTable(i);
    statements.at(-1)?.push(one);
  });
  return statements.filter((statement) => statement.length > 0);
}
/** Without its quotation marks, of which one inside the name is written twice. */
export const bareName = (token: string): string => {
  const [sign = ''] = token;
  if (token.length < 2 || !'"`['.includes(sign)) return token;
  const inside = token.slice(1, -1);
  return sign === '[' ? inside : inside.replaceAll(sign + sign, sign);
};

/** Tokens as one text again, with the spaces that people write between them. */
export const joined = (tokens: readonly string[]): string =>
  tokens
    .join(' ')
    .replaceAll(/ ?(?<sign>[(),.[\]]) ?/gu, '$<sign>')
    .replaceAll(',', ', ')
    .replaceAll(/ ?: : ?/gu, '::')
    .replace(/^(?<sign>[-+]) /u, '$<sign>');
export const unquoted = (token = ''): string =>
  /^'(?<text>[\s\S]*)'$/u.exec(token)?.groups?.['text']?.replaceAll("''", "'") ?? token;

/** The parts between commas, not looking into brackets. */
export function split(tokens: readonly string[]): string[][] {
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
export function inBrackets(
  tokens: readonly string[],
  at: number,
): { inner: string[]; end: number } {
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
export function nameAt(tokens: readonly string[], at: number): { name: string; end: number } {
  let end = at + 1;
  const parts = [bareName(tokens[at] ?? '')];
  // oxlint-disable-next-line no-restricted-syntax -- reads on while there is one more part after a dot
  while (tokens[end] === '.' && tokens[end + 1] !== undefined) {
    parts.push(bareName(tokens[end + 1] ?? ''));
    end += 2;
  }
  return { name: parts.join('.'), end };
}
export const namesIn = (tokens: readonly string[]): string[] =>
  split(tokens).flatMap(([name]) => (name === undefined ? [] : [bareName(name)]));
export const after = (tokens: readonly string[], ...words: readonly string[]): number => {
  const at = tokens.findIndex((_, i) => words.every((word, k) => upper(tokens[i + k]) === word));
  return at === -1 ? -1 : at + words.length;
};
export const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
/** The tokens that stand in no brackets. */
export function outside(tokens: readonly string[]): string[] {
  let depth = 0;
  return tokens.filter((token) => {
    if (token === ')') depth -= 1;
    const isOut = depth === 0;
    if (token === '(') depth += 1;
    return isOut;
  });
}
