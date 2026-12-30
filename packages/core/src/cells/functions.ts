/** What can be worked out by name in a cell. The names are those that spreadsheets have, so that a file means the same there. */
export const FUNCTIONS = [
  'SUM',
  'AVERAGE',
  'MIN',
  'MAX',
  'COUNT',
  'COUNTA',
  'MEDIAN',
  'PRODUCT',
  'SUMIF',
  'COUNTIF',
  'AVERAGEIF',
  'ROUND',
  'ROUNDUP',
  'ROUNDDOWN',
  'INT',
  'ABS',
  'MOD',
  'IF',
  'IFERROR',
  'AND',
  'OR',
  'NOT',
  'CONCATENATE',
  'LEN',
] as const;
export type FunctionName = (typeof FUNCTIONS)[number];

/** The characters of a sum. */
const MOST_FORMULA = 2000;
const REF = String.raw`\$?[A-Z]{1,3}\$?[1-9]\d{0,6}`;
const COLUMN = String.raw`\$?[A-Z]{1,3}`;
const PART = new RegExp(
  String.raw`\s*(?:(?<number>(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d{1,3})?)(?![\w.])|"(?<text>(?:[^"]|"")*)"|(?<name>${FUNCTIONS.join('|')})(?=\s*\()|(?<word>TRUE|FALSE)(?!\w)|(?<ref>${REF}:${REF}|${COLUMN}:${COLUMN}|${REF})(?![\w$(:])|(?<gone>#REF!)|(?<sign><>|[<>]=|[-+*/^&=<>(),%]))`,
  'giuy',
);
export type Part = RegExpExecArray;
/**
 * The parts of a sum, from behind its `=`. Nothing when there is anything else in it: a cell of a spreadsheet can call other
 * programs and addresses, and one that is made only of these parts cannot.
 */
export function partsOf(text: string): readonly Part[] | undefined {
  if (text.length > MOST_FORMULA) return undefined;
  const sum = text.slice(1).trimEnd();
  const parts = [...sum.matchAll(PART)];
  return parts.length > 0 && parts.reduce((all, [part]) => all + part.length, 0) === sum.length
    ? parts
    : undefined;
}
