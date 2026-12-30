/** The cells of a sheet of Excel, as texts and sums. */
import { columnAt, type Cells } from '../cells/cells';
import { isHeadless } from '../cells/csvFile';
import { copiedTo, treeOf } from '../cells/formula';
import type { CellLook } from '../cells/look';
import { withGrid } from '../cells/looks';
import { worthsOf } from '../cells/worth';
import { tooLarge } from '../file/error';
import type { Unread } from '../model';
import { MOST } from '../outside';
import { scan, type Tag } from './scan';
import { numberText, PLAIN } from './shown';
import type { CellStyle } from './styles';

export type Book = {
  readonly shared: readonly string[];
  readonly styles: readonly CellStyle[];
  readonly isFrom1904: boolean;
  /** How many cells there may still be in the sheets that follow. */
  left: number;
  /** The same for the letters of the sums: one that many cells share is written out for each. */
  letters: number;
  /** The same for cells that have a look. An empty one may have one too. */
  looked: number;
};
type Sum = { readonly text: string; readonly row: number; readonly column: number };
/** A cell with a sum, and what Excel worked out for it. */
type Worked = Sum & { readonly value: string | undefined; readonly number: number | undefined };

const NARROWEST = 30;
const WIDEST = 2000;
const isYes = (said: string | undefined): boolean => said === '1' || said === 'true';
/** A text that begins as a sum does is none here. */
const asText = (text: string): string =>
  /^['=]/u.test(text) && text.length > 1 ? `'${text}` : text;

/** The place that a cell says, or the one behind the cell before it. */
function placeOf(ref: string | undefined, next: { row: number; column: number }) {
  const { name, row } = /^(?<name>[A-Za-z]{1,3})(?<row>\d{1,7})$/u.exec(ref ?? '')?.groups ?? {};
  return name === undefined || row === undefined
    ? next
    : { row: Number(row) - 1, column: columnAt(name) };
}

export function sheetIn(xml: string, book: Book): { cells: Cells; unread: ReadonlySet<Unread> } {
  const unread = new Set<Unread>();
  const rows: string[][] = [];
  const worked: Worked[] = [];
  const shared = new Map<string, Sum>();
  const cols: { from: number; to: number; width: number }[] = [];
  let at = { row: -1, column: -1 };
  let cell = { type: 'n', style: PLAIN };
  const grid: (CellLook | undefined)[][] = [];
  let value: string | undefined;
  let sum: string | undefined;
  let isAside = false;

  const put = (text: string): void => {
    if (text === '') return;
    // A row far below, and a cell far to the right, need all the empty ones before them
    if (at.row >= MOST.rows || at.column >= MOST.columns) throw tooLarge('the sheet is too large');
    // oxlint-disable-next-line no-restricted-syntax -- the rows are made as far as there are cells
    while (rows.length <= at.row) rows.push([]);
    const row = rows[at.row] ?? [];
    book.left -= Math.max(0, at.column + 1 - row.length);
    if (book.left < 0) throw tooLarge('the workbook has too many cells');
    // oxlint-disable-next-line no-restricted-syntax -- as above
    while (row.length < at.column) row.push('');
    row[at.column] = text;
  };
  const see = (look: CellLook | undefined): void => {
    const { row, column } = at;
    if (look === undefined || row >= MOST.rows || column >= MOST.columns) return;
    // Lines and colors that go on without an end are no reason not to open it
    book.looked -= 1;
    if (book.looked < 0) unread.add('look');
    else {
      const line = grid[row] ?? [];
      grid[row] = line;
      line[column] = look;
    }
  };
  const finish = (): void => {
    const plain = value ?? '';
    const number = cell.type === 'n' && plain.trim() !== '' ? Number(plain) : undefined;
    const said =
      number !== undefined && Number.isFinite(number)
        ? numberText(number, cell.style, book.isFrom1904)
        : cell.type === 's'
          ? asText(book.shared[Number(plain)] ?? '')
          : cell.type === 'b'
            ? plain === '1'
              ? 'TRUE'
              : 'FALSE'
            : asText(plain);
    put(said);
    if (sum === undefined) return;
    // Days are texts here, so what is worked out from them is only kept as it came out
    const isKnown = cell.style.as !== 'time' && treeOf(sum) !== undefined;
    if (isKnown) worked.push({ ...at, text: sum, value: plain === '' ? undefined : said, number });
    else unread.add('sums');
  };
  const begin = ({ attr }: Tag): void => {
    at = placeOf(attr('r'), { row: Math.max(0, at.row), column: at.column + 1 });
    cell = { type: attr('t') ?? 'n', style: PLAIN };
    const own = book.styles[Number(attr('s') ?? 0)];
    value = undefined;
    sum = undefined;
    if (own === undefined) return;
    cell.style = own.style;
    if (own.hasLetters) unread.add('look');
    see(own.look);
  };
  const readSum = ({ attr, text, isEmpty }: Tag): void => {
    const [kind, id] = [attr('t'), attr('si') ?? ''];
    const own = isEmpty ? '' : `=${text().replaceAll('_xlfn.', '')}`;
    if (own.length > 1) {
      // One that fills several cells at once, or a table of trials, is none of ours
      sum = kind === 'array' || kind === 'dataTable' ? '=?' : own;
      if (kind === 'shared') shared.set(id, { ...at, text: own });
      return;
    }
    const first = kind === 'shared' ? shared.get(id) : undefined;
    sum =
      first === undefined
        ? '=?'
        : copiedTo(first.text, at.row - first.row, at.column - first.column);
  };

  const note = (tag: Tag): void => {
    readSum(tag);
    book.letters -= sum?.length ?? 0;
    if (book.letters < 0) throw tooLarge('the sums of the workbook are too long');
  };
  const readInside = (tag: Tag): void => {
    const { name, isEmpty, attr } = tag;
    if (name === 'f') note(tag);
    else if (name === 'v' || (name === 't' && !isAside)) {
      if (!isEmpty) value = (value ?? '') + tag.text();
    } else if (name === 'col') {
      const width = Math.round(Number(attr('width')) * 7 + 5);
      if (width > 0 && isYes(attr('customWidth')) && !isYes(attr('hidden')))
        cols.push({ from: Number(attr('min')) - 1, to: Number(attr('max')) - 1, width });
    } else if (name === 'mergeCell') unread.add('merged');
    else if (name === 'drawing' || name === 'legacyDrawing') unread.add('pictures');
    else if (name === 'conditionalFormatting') unread.add('look');
  };
  scan(xml, (tag) => {
    const { name, isEnd, isEmpty, attr } = tag;
    if (name === 'c') {
      if (!isEnd) begin(tag);
      if (isEnd) finish();
    } else if (name === 'row' && !isEnd) {
      const row = Number(attr('r') ?? Number.NaN);
      at = { row: Number.isInteger(row) && row > 0 ? row - 1 : at.row + 1, column: -1 };
    } else if (name === 'rPh') isAside = !isEnd && !isEmpty;
    else if (!isEnd) readInside(tag);
  });

  const broad = rows.reduce((most, { length }) => Math.max(most, length), 0);
  const widths = Array.from({ length: broad }, (_, column) => {
    const width = cols.find(({ from, to }) => column >= from && column <= to)?.width;
    return width === undefined
      ? []
      : [[String(column), Math.min(WIDEST, Math.max(NARROWEST, width))] as const];
  }).flat();
  const cells: Cells = {
    rows,
    ...(isHeadless(rows) ? { headless: true } : {}),
    ...(widths.length === 0 ? {} : { widths: Object.fromEntries(widths) }),
  };
  if (!withSums(cells, rows, worked, book)) unread.add('sums');
  return { cells: withGrid(cells, grid), unread };
}

/** Puts the sums into the rows, but only those that come to the same here as in Excel. Whether all of them do. */
function withSums(cells: Cells, rows: string[][], worked: readonly Worked[], book: Book): boolean {
  worked.forEach(({ row, column, text }) => {
    const line = rows[row] ?? [];
    // One without a result had nothing put there yet
    book.left -= Math.max(0, column + 1 - line.length);
    // oxlint-disable-next-line no-restricted-syntax -- the empty cells before it
    while (line.length < column) line.push('');
    line[column] = text;
    // oxlint-disable-next-line no-restricted-syntax -- as above, for a row that has none yet
    while (rows.length <= row) rows.push([]);
    rows[row] = line;
  });
  if (book.left < 0) throw tooLarge('the workbook has too many cells');
  const worths = worthsOf({ ...cells, rows: rows.map((row) => row) });
  const others = worked.filter(({ row, column, value, number }) => {
    if (value === undefined) return false;
    const own = worths.at(row, column);
    if (typeof own === 'number' && number !== undefined)
      return Math.abs(own - number) > 1e-9 * Math.max(1, Math.abs(number));
    return worths.isUnread(row, column) || worths.shown(row, column) !== value;
  });
  others.forEach(({ row, column, value = '' }) => {
    const line = rows[row];
    if (line !== undefined) line[column] = value;
  });
  return others.length === 0;
}
