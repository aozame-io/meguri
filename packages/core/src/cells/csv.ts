/** Tables in files: a line for each row, with commas, semicolons or tabs between the cells. */
import { DiagramError, tooLarge } from '../file/error';
import { MOST } from '../outside';
import { isFormula, textAt, trimmed, widthOf, type Cells, type Row } from './cells';
import { partsOf } from './functions';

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
const NEW_FORM: CsvForm = {
  separator: ',',
  lineEnd: '\n',
  mark: false,
  isEnded: true,
  foreign: new Set(),
};
const MARK = '\uFEFF';

type Line = { readonly text: string; readonly end: string };
/** Each row as it stood in the file. One that was changed is another object, and is written anew. */
const lines = new WeakMap<Row, Line>();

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
/** The names of the columns are words. */
const isHeadless = (rows: readonly Row[]): boolean =>
  (rows[0] ?? []).some((text) => /^[-+¥$€£]?\d[\d,.]*%?$/u.test(text.trim()));

export function readCells(text: string, name?: string): { cells: Cells; form: CsvForm } {
  const mark = text.startsWith(MARK);
  const body = mark ? text.slice(1) : text;
  const separator = separatorIn(body, name);
  const rows = rowsIn(body, separator).map(({ row, line }) => {
    lines.set(row, line);
    return row;
  });
  const form: CsvForm = {
    separator,
    lineEnd: /\r\n/u.test(body) ? '\r\n' : '\n',
    mark,
    isEnded: body === '' || /[\r\n]$/u.test(body),
    foreign: new Set(rows.flatMap((row) => row.filter(isActing))),
  };
  return { cells: { rows, ...(isHeadless(rows) && { headless: true }) }, form };
}

/**
 * Excel in Japan writes its files in another way than all others, without a word about it. A text that cannot be UTF-8 is
 * taken for one of those.
 */
export function csvTextIn(bytes: Uint8Array<ArrayBuffer>): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    try {
      // Saved in UTF-8, Excel has to be told of it
      return MARK + new TextDecoder('shift_jis', { fatal: true }).decode(bytes);
    } catch (error) {
      throw new DiagramError('the text is neither in UTF-8 nor in Shift_JIS', { cause: error });
    }
  }
}

/**
 * Whether another program would do something with it: spreadsheets work out what begins with one of these signs, and some
 * of that calls programs and addresses. Our own sums cannot, and neither can `-5`, `@ann` or `+81 90`.
 */
const isActing = (text: string): boolean =>
  /^\s*[=＝]/u.test(text)
    ? !(isFormula(text) && partsOf(text) !== undefined)
    : /^\s*[-+@－＋＠].*[(|!]/su.test(text);
export const harmless = (text: string): string => (isActing(text) ? `'${text}` : text);

const NEEDS_QUOTES = /["\r\n]|^\s|\s$/u;
const written = (text: string, { separator, foreign }: CsvForm): string => {
  const safe = foreign.has(text) ? text : harmless(text);
  return NEEDS_QUOTES.test(safe) || safe.includes(separator)
    ? `"${safe.replaceAll('"', '""')}"`
    : safe;
};

/** The table as the text of a file. Rows that nobody has changed since it was read stay as they were, to the letter. */
export function writeCells(cells: Cells, form: CsvForm = newForm(cells)): string {
  const { separator, lineEnd, mark, isEnded } = form;
  const width = widthOf(cells);
  // Empty lines at the end were in the file already, or are only room to type in
  const kept = cells.rows.findLastIndex((row) => lines.has(row)) + 1;
  const rows = kept > trimmed(cells.rows).length ? cells.rows.slice(0, kept) : trimmed(cells.rows);
  const columns = Array.from({ length: Math.max(1, width) }, (_, at) => at);
  const all = rows.map((row, at) => {
    const line = lines.get(row);
    const text =
      line?.text ??
      columns.map((column) => written(textAt(cells, at, column), form)).join(separator);
    if (at === rows.length - 1 && !isEnded) return text;
    return text + (line === undefined || line.end === '' ? lineEnd : line.end);
  });
  return `${mark ? MARK : ''}${all.join('')}`;
}
/** Only Excel needs the mark, and only for what is not in English. */
const newForm = ({ rows }: Cells): CsvForm => ({
  ...NEW_FORM,
  mark: rows.some((row) => row.some((text) => /[^\0-\u007F]/u.test(text))),
});
