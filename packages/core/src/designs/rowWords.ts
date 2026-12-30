/** What the rows of all designs have in common. */

export const listed = (text: string, sign: RegExp): string[] =>
  text
    .split(sign)
    .map((one) => one.trim())
    .filter((one) => one !== '');

/** What is asked for, in the words of its row. */
export type Pattern = {
  readonly name: string;
  /** The names of what is read. */
  readonly of: readonly string[];
  /** What is known when it is read. */
  readonly given: readonly string[];
  /** What is known from here to there. */
  readonly ranges: readonly string[];
  /** `placedAt desc`. Empty when any order will do. */
  readonly order: string;
};
const RANGE = /\s*(?:\.\.|…)$/u;
/** `newest orders: Order by customerId, placedAt.. sorted placedAt desc`. */
export function patternIn(text: string): Pattern | undefined {
  const found =
    /^(?<name>.*\S)\s*[:：]\s*(?<of>[^:：]+?)(?:\s+by\s+(?<by>[^:：]+?))?(?:\s+sorted\s+(?:by\s+)?(?<order>[^:：]+?))?$/iu.exec(
      text.trim(),
    )?.groups;
  if (found === undefined) return undefined;
  const { name = '', of = '', by = '', order = '' } = found;
  const known = listed(by, /[,、]/u);
  return {
    name,
    of: listed(of, /[+,、]/u),
    given: known.filter((one) => !RANGE.test(one)),
    ranges: known.filter((one) => RANGE.test(one)).map((one) => one.replace(RANGE, '')),
    order,
  };
}
