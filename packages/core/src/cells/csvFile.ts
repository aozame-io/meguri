/** Reads and writes a file with a table. It is loaded when there is one (`later.ts`). */
import { sure, PageId } from '../brands';
import { DiagramError } from '../file/error';
import { newPage, type Diagram } from '../model';
import { isFormula, textAt, widthOf, type Cells, type Row } from './cells';
import { MARK, rowsIn, separatorIn, type CsvForm, type Line } from './csv';
import { partsOf } from './functions';
import { trimmed } from './rows';

const NEW_FORM: CsvForm = {
  separator: ',',
  lineEnd: '\n',
  mark: false,
  isEnded: true,
  foreign: new Set(),
};

/** Each row as it stood in the file. One that was changed is another object, and is written anew. */
const lines = new WeakMap<Row, Line>();

/** The names of the columns are words. */
export const isHeadless = (rows: readonly Row[]): boolean =>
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

/** Its one page has the same id each time, so that it stays in sight when the file changes. */
function readFile(text: string, name: string): Diagram {
  const { cells, form } = readCells(text, name);
  const title = name.replace(/\.[a-z]+$/iu, '');
  const page = { ...newPage(title), id: sure(PageId, 'cells'), cells };
  return { pages: [page], kept: undefined, format: 'csv', csv: form };
}
/** The table that is written: that of the page, or the first one that there is. */
function writeFile({ pages, csv }: Diagram): string {
  const cells = pages.find((page) => page.cells !== undefined)?.cells;
  return cells === undefined ? '' : writeCells(cells, csv);
}
export const CSV_FILE = { textIn: csvTextIn, read: readFile, write: writeFile };
