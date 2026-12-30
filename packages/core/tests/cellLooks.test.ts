/** How the cells of a table look, and what goes on when they are pulled on. */
import { describe, expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { sorted } from '../src/cells/arranging';
import { carriedIn } from '../src/cells/carried';
import type { Cells } from '../src/cells/cells';
import { withCellsDrawn } from '../src/cells/drawing';
import { withFreshLines, withoutOldLines } from '../src/cells/formula';
import { inkOn, lookAt, numberSeen, seenIn, withLinesDrawn, withLooks } from '../src/cells/looks';
import { seriesOf } from '../src/cells/series';
import { worthsOf } from '../src/cells/worth';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newPage, plain } from '../src/model';

const GREEN = sure(Color, '#d8f0dc');
const COSTS: Cells = {
  rows: [
    ['name', 'cost', 'part'],
    ['tea', '3000', '=B2/B4'],
    ['milk', '1000.5', '=B3/B4'],
    ['all', '=SUM(B2:B3)'],
  ],
  looks: [
    { cells: 'B2:B4', number: '¥' },
    { cells: 'C2:C3', number: '%' },
    { cells: 'A3', fill: GREEN },
  ],
};
const seen = (cells: Cells): string[][] => {
  const worths = worthsOf(cells);
  return cells.rows.map((row, i) => row.map((_, j) => seenIn(cells, worths, i, j)));
};

describe('numbers', () => {
  test.each([
    [1234.5, { number: '¥' }, '¥1,234.5'],
    [-1234.5, { number: '¥', digits: 0 }, '-¥1,235'],
    [3.5, { number: '$' }, '$3.50'],
    [3, { number: '$' }, '$3'],
    [0.0944882, { number: '%' }, '9.4%'],
    [0.29, { number: '%', digits: 2 }, '29.00%'],
    [1_234_567.125, { number: ',' }, '1,234,567.125'],
    [1234.5, { digits: 2 }, '1234.50'],
    [-0.001, { digits: 1 }, '0.0'],
    [0.1 + 0.2, {}, '0.3'],
  ] as const)('%p with %p is %p', (value, look, said) => {
    expect(numberSeen(value, look)).toBe(said);
  });
  test('and the results of sums are seen in their looks, and words as they are', () => {
    expect(seen(COSTS)).toEqual([
      ['name', 'cost', 'part'],
      ['tea', '¥3,000', '75%'],
      ['milk', '¥1,000.5', '25%'],
      ['all', '¥4,000.5'],
    ]);
  });
});

describe('looks', () => {
  test('are kept in a file, in as few parts as there can be', async () => {
    const all = withLooks(COSTS, [1, 2, 3], [0, 1, 2], () => ({ fill: GREEN }));
    expect(all.looks).toEqual([{ cells: 'A2:C4', fill: GREEN }]);
    const page = { ...newPage('Costs'), cells: COSTS };
    const text = writeDiagram({ pages: [page], kept: undefined });
    const again = await readDiagram(text);
    expect(again.pages[0]?.cells).toEqual(COSTS);
    const drawio = writeDiagram({ pages: [page], kept: undefined }, 'drawio');
    const other = await readDiagram(drawio);
    expect(other.pages[0]?.cells?.looks).toEqual(COSTS.looks ?? []);
  });
  test.each([
    ['{"cells":"nowhere","number":"%"}'],
    ['{"cells":"A1","number":"kg"}'],
    ['{"cells":"A1","digits":1000}'],
    ['{"cells":"A1","fill":"url(#a)"}'],
    ['{"cells":"A1","lines":"xy"}'],
  ])('that are none are refused: %s', async (look) => {
    const page = `{"id":"a","name":"a","things":[],"cells":{"rows":[["1"]],"looks":[${look}]}}`;
    const read = readDiagram(`{"type":"meguri","version":1,"pages":[${page}]}`);
    await expect(read).rejects.toMatchObject({ name: 'DiagramError' });
    expect(carriedIn(`{"row":0,"column":0,"texts":[["1"]],"looks":[[${look}]]}`)?.looks).toEqual(
      look.includes('nowhere') ? [[{ number: '%' }]] : undefined,
    );
  });
  test('of a part without an end take no time and no room', () => {
    const cells: Cells = { rows: [['1']], looks: [{ cells: 'A1:XFD9999999', number: '%' }] };
    expect(lookAt(cells, 0, 0)).toEqual({ number: '%' });
  });
  test('go along with their rows and columns', () => {
    const down = sorted(COSTS, 1, { from: 1, to: 3 });
    expect(down.rows.map(([name]) => name)).toEqual(['name', 'milk', 'tea', 'all']);
    expect(lookAt(down, 1, 0)).toEqual({ fill: GREEN });
    expect(lookAt(down, 2, 0)).toBeUndefined();
    const more = withFreshLines(COSTS, 'row', 2, 2);
    expect([1, 2, 3, 4, 5].map((row) => lookAt(more, row, 1)?.number)).toEqual(
      Array.from({ length: 5 }, () => '¥'),
    );
    expect(lookAt(more, 4, 0)).toEqual({ fill: GREEN });
    // The first row below the names looks like those after it
    expect(lookAt(withFreshLines(COSTS, 'row', 1, 1), 1, 1)).toEqual({ number: '¥' });
    expect(lookAt(withoutOldLines(COSTS, 'column', new Set([0])), 1, 0)).toEqual({ number: '¥' });
    expect(withoutOldLines(COSTS, 'row', new Set([0, 1, 2, 3])).looks).toBeUndefined();
  });
  test('have lines around each cell, or around all of them, and lose them again', () => {
    const plainOnes: Cells = {
      rows: [
        ['1', '2'],
        ['3', '4'],
      ],
    };
    const around = withLinesDrawn(plainOnes, [0, 1], [0, 1], 'around');
    expect(around.looks?.map(({ lines }) => lines)).toEqual(['tl', 'tr', 'bl', 'rb']);
    const inner = withLinesDrawn(plainOnes, [0, 1], [0, 1], 'all');
    const without = withLinesDrawn(inner, [0], [0], 'none');
    expect(lookAt(without, 0, 1)).toEqual({ lines: 'trb' });
    expect(lookAt(without, 1, 0)).toEqual({ lines: 'rbl' });
    expect(withLinesDrawn(inner, [0, 1], [0, 1], 'none').looks).toBeUndefined();
  });
  test('are in the drawing for those who only look', () => {
    const page = { ...newPage('Costs'), cells: COSTS };
    const things = withCellsDrawn({ pages: [page], kept: undefined }).pages[0]?.things ?? [];
    const found = things.find(({ id }) => String(id) === 'row-3-1');
    expect(found).toMatchObject({ look: { fill: GREEN }, textLook: { color: '#000000' } });
    expect(things.map(({ text }) => plain(text))).toContain('¥4,000.5');
  });
  test('have letters that can be read on their color', () => {
    expect(['#fff', '#1f5fbf', '#fbf3c0', 'red?'].map(inkOn)).toEqual([
      '#000000',
      '#ffffff',
      '#000000',
      undefined,
    ]);
  });
});

test.each([
  ['1', '1 1 1'],
  ['1 2', '3 4 5'],
  ['10 8', '6 4 2'],
  ['1 2 4', '1 2 4'],
  ['0.1 0.2', '0.3 0.4 0.5'],
  ['1,000 2,000', '3,000 4,000 5,000'],
  ['¥100 ¥50', '¥0 -¥50 -¥100'],
  ['10% 20%', '30% 40% 50%'],
  ['WBS-009', 'WBS-010 WBS-011 WBS-012'],
  ['第1回 第3回', '第5回 第7回 第9回'],
  ['2026/12/31', '2027/1/1 2027/1/2 2027/1/3'],
  ['2026-01-31 2026-02-28 2026-03-31', '2026-04-30 2026-05-31 2026-06-30'],
  ['2024年2月28日', '2024年2月29日 2024年3月1日 2024年3月2日'],
  ['2/30', '2/31 2/32 2/33'],
  ['土', '日 月 火'],
  ['Mon Wed', 'Fri Sun Tue'],
  ['12月', '1月 2月 3月'],
  ['a b', 'a b a'],
  ['=A1', '=A1 =A1 =A1'],
])('after %s comes %s', (texts, next) => {
  const given = texts.split(' ');
  const on = seriesOf(given);
  expect([0, 1, 2].map((at) => on(given.length + at)).join(' ')).toBe(next);
});
