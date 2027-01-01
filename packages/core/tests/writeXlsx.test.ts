/** Tables as workbooks of Excel, read again by our own reader. */
import { expect, test } from 'bun:test';

import { drawXlsx, readDiagram, type SheetTable } from '../src/index';

const table: SheetTable = {
  name: '対応/表: [1]',
  columns: [
    { title: '番号', width: 12 },
    { title: '要件', width: 40 },
  ],
  rows: [
    [{ text: 'REQ-001' }, { text: '見る\n<探す> & "売る"', tone: 'bad' }],
    [{ text: '' }, { text: '=1+1' }],
    [{ text: '_x0041_' }, { text: ' 空き \u0001', tone: 'good' }],
  ],
  kept: 1,
};
test('a table comes back with its texts, and none of them is a formula', async () => {
  const file = new File([await drawXlsx(table)], 'rtm.xlsx');
  const { pages } = await readDiagram(file);
  expect(pages).toHaveLength(1);
  expect(pages[0]?.name).toBe('対応 表   1');
  const rows = pages[0]?.cells?.rows.map((row) => row.map((cell) => cell.replace(/^'/u, '')));
  expect(rows?.[0]).toEqual(['番号', '要件']);
  expect(rows?.[1]).toEqual(['REQ-001', '見る\n<探す> & "売る"']);
  expect(rows?.[2]?.[1]).toBe('=1+1');
  expect(rows?.[3]).toEqual(['_x0041_', ' 空き ']);
});
test('a table without rows is one too', async () => {
  const file = new File([await drawXlsx({ ...table, rows: [], name: '' })], 'rtm.xlsx');
  const { pages } = await readDiagram(file);
  expect(pages[0]?.name).toBe('Sheet1');
});
