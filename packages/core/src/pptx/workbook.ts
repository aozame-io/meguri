/** The numbers of a chart as a workbook of Excel, which PowerPoint opens to edit them. */
import { columnName } from '../cells/cells';
import { chartCells, numberIn, type Chart } from '../chart';
import { Package } from './package';
import { x } from './parts';
import { Relations } from './sheet';

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const KIND = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
export const SHEET = 'Sheet1';

export function workbookOf(chart: Chart): Uint8Array {
  const pack = new Package();
  const rows = chartCells(chart).map((cells, row) =>
    x(
      'row',
      { r: row + 1 },
      ...cells.flatMap((text, column) => {
        const r = `${columnName(column)}${String(row + 1)}`;
        const value = row > 0 && column > 0 ? numberIn(text) : undefined;
        if (value !== undefined) return [x('c', { r }, x('v', {}, String(value)))];
        if (text === '') return [];
        const said = x('t', {}, text);
        return [x('c', { r, t: 'inlineStr' }, x('is', {}, said))];
      }),
    ),
  );
  pack.add(
    'xl/worksheets/sheet1.xml',
    `${KIND}.worksheet+xml`,
    x('worksheet', { xmlns: MAIN }, x('sheetData', {}, ...rows)),
  );
  const inner = new Relations();
  const id = inner.add('worksheet', 'worksheets/sheet1.xml');
  const book = x(
    'workbook',
    {
      xmlns: MAIN,
      'xmlns:r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    },
    x('sheets', {}, x('sheet', { name: SHEET, sheetId: 1, 'r:id': id })),
  );
  pack.add('xl/workbook.xml', `${KIND}.sheet.main+xml`, book, inner);
  const outer = new Relations();
  outer.add('officeDocument', 'xl/workbook.xml');
  pack.relate('', outer);
  return pack.packed();
}
