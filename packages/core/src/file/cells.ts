/** A page that is a table, in a file. In a `.drawio` file it is a word of our own on the outermost cell. */
import type { Cells } from '../cells/cells';
import { MOST } from '../outside';
import { tooLarge } from './error';
import { extraIn, withExtraIn } from './extras';
import { flag, list, number, partsOf, record, string, wrong, type Read } from './values';
import type { XmlElement } from './xml';

const CELLS = 'meguriCells';
const WIDEST = 2000;

const texts = list(string);
/** The rows, and what else is not as usual. */
export const readCells: Read<Cells> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const rows = need('rows', list(texts));
  const count = rows.reduce((sum, { length }) => sum + length, 0);
  if (rows.length > MOST.rows || count > MOST.cells) throw tooLarge(`${at} has too many cells`);
  if (rows.some(({ length }) => length > MOST.columns)) throw tooLarge(`${at} is too wide`);
  const widths = get<Record<string, number> | undefined>('widths', record(number), undefined);
  if (
    Object.entries(widths ?? {}).some(
      ([name, one]) => !/^\d+$/u.test(name) || one < 1 || one > WIDEST,
    )
  )
    throw wrong(`${at}.widths`, 'widths by the number of the column');
  return {
    rows,
    ...(get('headless', flag, false) ? { headless: true } : {}),
    ...(widths === undefined ? {} : { widths }),
  };
};
/** With a line for each row, so that Git shows what changed. */
export function cellsText({ rows, headless, widths }: Cells, indent: string): string {
  const inside = rows.map((row) => `${indent}    ${JSON.stringify(row)}`);
  return [
    '{',
    ...(headless === true ? [`${indent}  "headless": true,`] : []),
    ...(widths === undefined ? [] : [`${indent}  "widths": ${JSON.stringify(widths)},`]),
    inside.length === 0
      ? `${indent}  "rows": []`
      : `${indent}  "rows": [\n${inside.join(',\n')}\n${indent}  ]`,
    `${indent}}`,
  ].join('\n');
}
export const cellsIn = (around: XmlElement | undefined): Cells | undefined =>
  extraIn(around, CELLS, readCells);
export const withCellsIn = (element: XmlElement, cells: Cells | undefined): XmlElement =>
  withExtraIn(element, CELLS, [element.name === 'mxCell' ? undefined : cellsIn(element), cells]);
