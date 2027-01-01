/** Writes a table as a workbook of Excel with one sheet, ready to be read and printed. */
import { columnName } from '../cells/rows';
import type { XmlElement } from '../file/xml';
import { Package } from '../pptx/package';
import { x } from '../pptx/parts';
import { Relations } from '../pptx/sheet';

/** What a cell is, seen from afar. */
const TONES = ['good', 'warn', 'bad'] as const;
export type SheetCell = { readonly text: string; readonly tone?: (typeof TONES)[number] };
export type SheetTable = {
  /** The name of the sheet. */
  readonly name: string;
  /** How wide each column is, in letters. */
  readonly columns: readonly { readonly title: string; readonly width: number }[];
  readonly rows: readonly (readonly SheetCell[])[];
  /** So many columns stay in sight when the sheet is scrolled. */
  readonly kept?: number;
};

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const KIND = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
/** More than that Excel does not take. */
const LONGEST = 32_767;
const NAME = 31;

/** The places of the looks in the file. */
const PLAIN = 1;
const HEAD = 2;
const FILLS = { head: 'FFE7E9EE', good: 'FFE2F4E4', warn: 'FFFDEBD3', bad: 'FFFBDEDC' } as const;
const lookOf = ({ tone }: SheetCell): number =>
  tone === undefined ? PLAIN : HEAD + 1 + TONES.indexOf(tone);

const font = (isBold: boolean): XmlElement =>
  x('font', {}, isBold ? x('b') : undefined, x('sz', { val: 10 }), x('name', { val: 'Yu Gothic' }));
const side = (name: string): XmlElement =>
  x(name, { style: 'thin' }, x('color', { rgb: 'FFC9CCD3' }));
const look = (fill: number, isHead = false): XmlElement =>
  x(
    'xf',
    {
      numFmtId: 0,
      fontId: isHead ? 1 : 0,
      fillId: fill,
      borderId: 1,
      xfId: 0,
      applyFont: true,
      applyFill: true,
      applyBorder: true,
      applyAlignment: true,
    },
    x('alignment', { vertical: isHead ? 'center' : 'top', wrapText: true }),
  );

function styles(): XmlElement {
  const fills = (['head', ...TONES] as const).map((name) =>
    x('fill', {}, x('patternFill', { patternType: 'solid' }, x('fgColor', { rgb: FILLS[name] }))),
  );
  const nothing = { numFmtId: 0, fontId: 0, fillId: 0, borderId: 0 };
  return x(
    'styleSheet',
    { xmlns: MAIN },
    x('fonts', { count: 2 }, font(false), font(true)),
    // The first two are taken by Excel itself
    x(
      'fills',
      { count: fills.length + 2 },
      x('fill', {}, x('patternFill', { patternType: 'none' })),
      x('fill', {}, x('patternFill', { patternType: 'gray125' })),
      ...fills,
    ),
    x(
      'borders',
      { count: 2 },
      x('border', {}, ...['left', 'right', 'top', 'bottom', 'diagonal'].map((name) => x(name))),
      x('border', {}, ...['left', 'right', 'top', 'bottom'].map(side), x('diagonal')),
    ),
    x('cellStyleXfs', { count: 1 }, x('xf', nothing)),
    x(
      'cellXfs',
      { count: 3 + TONES.length },
      x('xf', { ...nothing, xfId: 0 }),
      look(0),
      look(2, true),
      ...TONES.map((_, i) => look(3 + i)),
    ),
    x('cellStyles', { count: 1 }, x('cellStyle', { name: 'Normal', xfId: 0, builtinId: 0 })),
  );
}

/** A text, never a formula. What looks like the code of a letter is written so that it stays as it is. */
const cellOf = (at: string, style: number, text: string): XmlElement => {
  const said = text.slice(0, LONGEST).replaceAll(/_(?=x[\dA-F]{4}_)/giu, '_x005F_');
  return said === ''
    ? x('c', { r: at, s: style })
    : x(
        'c',
        { r: at, s: style, t: 'inlineStr' },
        x('is', {}, x('t', { 'xml:space': 'preserve' }, said)),
      );
};

function sheetOf({ columns, rows, kept = 0 }: SheetTable): XmlElement {
  const last = `${columnName(Math.max(columns.length - 1, 0))}${String(rows.length + 1)}`;
  const corner = `${columnName(kept)}2`;
  const head = columns.map(({ title }, i) => cellOf(`${columnName(i)}1`, HEAD, title));
  return x(
    'worksheet',
    { xmlns: MAIN },
    x('sheetPr', {}, x('pageSetUpPr', { fitToPage: true })),
    x(
      'sheetViews',
      {},
      x(
        'sheetView',
        { workbookViewId: 0 },
        x('pane', {
          xSplit: kept === 0 ? undefined : kept,
          ySplit: 1,
          topLeftCell: corner,
          activePane: kept === 0 ? 'bottomLeft' : 'bottomRight',
          state: 'frozen',
        }),
      ),
    ),
    x(
      'cols',
      {},
      ...columns.map(({ width }, i) =>
        x('col', { min: i + 1, max: i + 1, width, customWidth: true }),
      ),
    ),
    x(
      'sheetData',
      {},
      x('row', { r: 1 }, ...head),
      ...rows.map((cells, i) =>
        x(
          'row',
          { r: i + 2 },
          ...cells.map((cell, column) =>
            cellOf(`${columnName(column)}${String(i + 2)}`, lookOf(cell), cell.text),
          ),
        ),
      ),
    ),
    x('autoFilter', { ref: `A1:${last}` }),
    // On paper: all columns on one sheet of A4, as many sheets down as it takes
    x('pageSetup', { paperSize: 9, orientation: 'landscape', fitToWidth: 1, fitToHeight: 0 }),
  );
}

export function writeXlsx(table: SheetTable): Uint8Array<ArrayBuffer> {
  const pack = new Package();
  const inner = new Relations();
  const id = inner.add('worksheet', 'worksheets/sheet1.xml');
  inner.add('styles', 'styles.xml');
  const name =
    table.name
      .replaceAll(/[[\]:*?/\\']/gu, ' ')
      .trim()
      .slice(0, NAME) || 'Sheet1';
  const last = `$${columnName(Math.max(table.columns.length - 1, 0))}$${String(table.rows.length + 1)}`;
  pack.add('xl/worksheets/sheet1.xml', `${KIND}.worksheet+xml`, sheetOf(table));
  pack.add('xl/styles.xml', `${KIND}.styles+xml`, styles());
  pack.add(
    'xl/workbook.xml',
    `${KIND}.sheet.main+xml`,
    x(
      'workbook',
      { xmlns: MAIN, 'xmlns:r': RELATIONS },
      x('sheets', {}, x('sheet', { name, sheetId: 1, 'r:id': id })),
      x(
        'definedNames',
        {},
        x(
          'definedName',
          { name: '_xlnm._FilterDatabase', localSheetId: 0, hidden: true },
          `'${name}'!$A$1:${last}`,
        ),
        // The names of the columns are on every sheet of paper
        x('definedName', { name: '_xlnm.Print_Titles', localSheetId: 0 }, `'${name}'!$1:$1`),
      ),
    ),
    inner,
  );
  const outer = new Relations();
  outer.add('officeDocument', 'xl/workbook.xml');
  pack.relate('', outer);
  return pack.packed();
}
