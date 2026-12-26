import { describe, expect, test } from 'bun:test';

import type { Page, Shape } from '../src/model';
import { familyOf } from '../src/shapes/place';
import { gridOf, spanOf } from '../src/shapes/tables';
import { emu, frame, shapeAt, slideWith, solid, words } from './deckSamples';

type CellOf = {
  readonly text?: string;
  readonly attrs?: string;
  readonly look?: string;
  readonly at?: string;
};
const tc = ({ text = 'x', attrs = '', look = '', at = '' }: CellOf = {}): string =>
  `<a:tc ${attrs}><a:txBody><a:bodyPr/>${words(text)}</a:txBody><a:tcPr ${at}>${look}</a:tcPr></a:tc>`;
const tableOf = (rows: readonly (readonly CellOf[])[], about = '', widths = [100, 50]): string =>
  `<a:tbl><a:tblPr ${about.includes('<') ? '' : about}>${about.includes('<') ? about : ''}</a:tblPr><a:tblGrid>${widths
    .map((width) => `<a:gridCol w="${emu(width)}"/>`)
    .join('')}</a:tblGrid>${rows
    .map((cells) => `<a:tr h="${emu(30)}">${cells.map(tc).join('')}</a:tr>`)
    .join('')}</a:tbl>`;
type Cells = readonly (readonly Shape[])[];
const cellsOf = (page: Page): Cells => {
  const { cells } = gridOf(familyOf(page.things), shapeAt(page, 's2'));
  return cells;
};
async function read(table: string, tableStyles?: string): Promise<{ page: Page; cells: Cells }> {
  const page = await slideWith(
    frame(2, [40, 50, 999, 999], table),
    tableStyles === undefined ? {} : { tableStyles },
  );
  return { page, cells: cellsOf(page) };
}

test('is a table, as wide and high as its columns and rows are', async () => {
  const { page, cells } = await read(
    tableOf([
      [{ text: 'a' }, { text: 'b' }],
      [{ text: 'c' }, { text: 'd' }],
    ]),
  );
  expect(shapeAt(page, 's2')).toMatchObject({
    shape: 'table',
    box: { x: 40, y: 50, width: 150, height: 60 },
  });
  expect(cells.map((row) => row.map(({ text }) => text[0]?.text))).toEqual([
    ['a', 'b'],
    ['c', 'd'],
  ]);
  expect(cells[1]?.[1]?.box).toEqual({ x: 100, y: 0, width: 50, height: 30 });
});
test('cells that are one are one here too', async () => {
  const { cells } = await read(
    tableOf([
      [{ attrs: 'gridSpan="2"' }, { attrs: 'hMerge="1"' }],
      [{ attrs: 'rowSpan="2"' }, {}],
      [{ attrs: 'vMerge="1"' }, {}],
    ]),
  );
  const [wide, covered] = cells[0] ?? [];
  expect(wide && spanOf(wide)).toMatchObject({ columns: 2, rows: 1 });
  expect(wide?.box.width).toBe(150);
  expect(covered?.hidden).toBe(true);
  expect(cells[1]?.[0]?.box.height).toBe(60);
  expect(cells[2]?.[0]?.hidden).toBe(true);
});
test('cells say their color, lines and room themselves', async () => {
  const line = (side: string, look: string): string =>
    `<a:ln${side} w="19050">${look}</a:ln${side}>`;
  const look = `${line('L', '<a:noFill/>')}${line('T', solid('00FF00'))}${line('B', solid('00FF00'))}${solid('FF0000')}`;
  const { cells } = await read(tableOf([[{ look, at: 'marL="0" anchor="ctr"' }]], '', [100]));
  const [[cell] = []] = cells;
  expect(cell?.look).toMatchObject({ fill: '#ff0000', stroke: '#00ff00', strokeWidth: 2 });
  expect(cell?.params).toMatchObject({ left: 0, right: 0 });
  expect(cell?.params['top'] ?? 1).toBe(1);
  expect(cell?.textLook).toMatchObject({ valign: 'middle', inset: { left: 0 } });
});

describe('the style of a table', () => {
  const part = (name: string, color: string, letters = ''): string =>
    `<a:${name}>${letters}<a:tcStyle><a:tcBdr/><a:fill>${solid(color)}</a:fill></a:tcStyle></a:${name}>`;
  const id = '<a:tableStyleId>{MINE}</a:tableStyleId>';
  const style = `<a:tblStyle styleId="{MINE}" styleName="Mine">${part('wholeTbl', '111111')}${part('band1H', '222222')}${part('lastCol', '444444')}${part('firstCol', '555555')}${part('firstRow', '333333', '<a:tcTxStyle b="on"><a:srgbClr val="ABCDEF"/></a:tcTxStyle>')}</a:tblStyle>`;
  const rows = Array.from({ length: 4 }, () => [{}, {}, {}]);
  const fillsOf = async (attrs: string) => {
    const table = tableOf(rows, id, [50, 50, 50]).replace('<a:tblPr >', `<a:tblPr ${attrs}>`);
    const { cells } = await read(table, style);
    return cells;
  };
  test('colors its rows and columns where it is asked to', async () => {
    const cells = await fillsOf('firstRow="1" bandRow="1" firstCol="1"');
    expect(cells.map((row) => row.map(({ look }) => look.fill))).toEqual([
      ['#333333', '#333333', '#333333'],
      ['#555555', '#222222', '#222222'],
      ['#555555', '#111111', '#111111'],
      ['#555555', '#222222', '#222222'],
    ]);
    expect(cells[0]?.[0]?.textLook).toMatchObject({ bold: true, color: '#abcdef' });
    expect(cells[1]?.[1]?.textLook.bold).toBe(false);
  });
  test('leaves out what it is not asked for', async () => {
    const cells = await fillsOf('');
    expect(new Set(cells.flat().map(({ look }) => look.fill))).toEqual(new Set(['#111111']));
  });
  test('of a new table is known when the file only names it', async () => {
    const usual = '<a:tableStyleId>{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}</a:tableStyleId>';
    const table = tableOf(rows, usual, [50, 50, 50]);
    const { cells } = await read(table.replace('<a:tblPr >', '<a:tblPr firstRow="1" bandRow="1">'));
    expect(cells[0]?.[0]?.look.fill).toBe('#cc0000');
    expect(cells[0]?.[0]?.textLook).toMatchObject({ bold: true, color: '#ffffff' });
    // Lighter ones of the same color for the rows
    const [first, second] = [cells[1]?.[0]?.look.fill, cells[2]?.[0]?.look.fill];
    expect(first).not.toBe(second);
    expect(first).toMatch(/^#[ef]/u);
  });
});
