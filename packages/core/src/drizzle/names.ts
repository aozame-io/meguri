/** Names as they are written in Drizzle and in the database. */

const WORDS = /[\d\p{Ll}\p{Lo}]+|\p{Lu}+(?![\p{Ll}\p{Lo}])|\p{Lu}[\d\p{Ll}\p{Lo}]+/gu;
/** As `snakeCase.table` calls a column that has no name of its own: `createdAt` is `created_at`. */
export const snakeCased = (name: string): string =>
  (name.replaceAll(/['’]/gu, '').match(WORDS) ?? []).map((word) => word.toLowerCase()).join('_');

const isLoud = (word: string): boolean => word === word.toUpperCase();
/** `created_at` as a name in TypeScript: `createdAt`. */
export function camelCased(name: string): string {
  const [first = '', ...others] = name
    .split(/[^\p{ID_Continue}]+|_+/u)
    .filter((part) => part !== '');
  const begun = isLoud(first)
    ? first.toLowerCase()
    : first.charAt(0).toLowerCase() + first.slice(1);
  const rest = others.map(
    (word) =>
      word.charAt(0).toUpperCase() + (isLoud(word) ? word.slice(1).toLowerCase() : word.slice(1)),
  );
  const whole = [begun, ...rest].join('');
  return /^\p{ID_Start}/u.test(whole) ? whole : `_${whole}`;
}
/** Words that no name in TypeScript may be. */
export const RESERVED: ReadonlySet<string> = new Set(
  'arguments await break case catch class const continue debugger default delete do else enum eval export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof undefined var void while with yield'.split(
    ' ',
  ),
);
