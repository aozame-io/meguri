/** The words and signs of SQL. */

const TOKENS =
  /--[^\n]*|\/\*[\s\S]*?\*\/|(?<token>'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]\s][^\]]*\]|[\p{L}_#@$][\p{L}\p{N}_#@$]*|\d+(?:\.\d+)?|[^\s])/gu;
export const tokensOf = (text: string): string[] =>
  [...text.matchAll(TOKENS)].flatMap(({ groups }) => groups?.['token'] ?? []);
export const upper = (token: string | undefined): string => token?.toUpperCase() ?? '';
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
