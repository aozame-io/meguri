/** Tables in files: a line for each row, with commas, semicolons or tabs between the cells. */
import { tooLarge } from '../file/error';
import { MOST } from '../outside';
import type { Row } from './cells';

/** How the file was written, beside what is in it. */
export type CsvForm = {
  readonly separator: string;
  readonly lineEnd: '\n' | '\r\n';
  /** Excel only knows by this sign that the text is in UTF-8. */
  readonly mark: boolean;
  /** Whether the last line ends as the others do. */
  readonly isEnded: boolean;
  /** What other programs work out in it, and we do not. It was there before, and stays. */
  readonly foreign: ReadonlySet<string>;
};
/** At the start of a file. */
export const MARK = '\uFEFF';

export type Line = { readonly text: string; readonly end: string };
const SEPARATORS = [',', '\t', ';'];
/** In quotes there may be separators and ends of lines. A quote that never ends is a sign like any other. */
const cellIn = (separator: string): RegExp =>
  new RegExp(
    String.raw`(?: *"(?<quoted>[^"]*(?:""[^"]*)*)"(?<after>[^${separator}\r\n]*)|(?<bare>[^${separator}\r\n]*))(?<end>${separator}|\r\n|\r|\n|$)`,
    'uy',
  );

/** The rows of a text, each with the line that it came from. */
export function rowsIn(text: string, separator: string): readonly { row: Row; line: Line }[] {
  const cell = cellIn(separator);
  const rows: { row: Row; line: Line }[] = [];
  let row: string[] = [];
  let from = 0;
  let count = 0;
  // oxlint-disable-next-line no-restricted-syntax -- each cell begins where the one before it ended
  while (cell.lastIndex < text.length || row.length > 0) {
    const { quoted, after = '', bare = '', end = '' } = cell.exec(text)?.groups ?? {};
    row.push(quoted === undefined ? bare : quoted.replaceAll('""', '"') + after);
    count += 1;
    if (count > MOST.cells || row.length > MOST.columns || rows.length >= MOST.rows)
      throw tooLarge('the table has too many cells');
    if (end !== separator) {
      rows.push({ row, line: { text: text.slice(from, cell.lastIndex - end.length), end } });
      row = [];
      from = cell.lastIndex;
      if (from >= text.length) break;
    }
  }
  return rows;
}

/** A table that is copied from a spreadsheet has tabs, and some countries write semicolons. The one that is most in the first line. */
export function separatorIn(text: string, name = ''): string {
  if (/\.tsv$/iu.test(name)) return '\t';
  const first = /^[^\r\n]*/u.exec(text.replace(MARK, ''))?.[0].replaceAll(/"[^"]*"/gu, '') ?? '';
  const counts = SEPARATORS.map((one) => first.split(one).length);
  return SEPARATORS[counts.indexOf(Math.max(...counts))] ?? ',';
}

export const isCsvName = (name: string): boolean => /\.(?:csv|tsv)$/iu.test(name);
