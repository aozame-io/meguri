import { describe, expect, test } from 'bun:test';

import { sure, PageId } from '../src/brands';
import { amountIn, amountText } from '../src/cells/amount';
import { bodyOf, leftBy, sorted, summed, totalsFor } from '../src/cells/arranging';
import { carriedIn } from '../src/cells/carried';
import { changesOf, columnAt, withTexts, type Cells } from '../src/cells/cells';
import { csvTextIn, harmless, readCells, writeCells } from '../src/cells/csvFile';
import { withCellsDrawn } from '../src/cells/drawing';
import {
  copiedTo,
  placeAfterAdding,
  placeAfterRemoving,
  withFreshLines,
  withoutOldLines,
} from '../src/cells/formula';
import { withChart, withTable } from '../src/cells/linking';
import { columnName } from '../src/cells/rows';
import { isWrong } from '../src/cells/values';
import { worthsOf } from '../src/cells/worth';
import { CHART } from '../src/chart';
import { drawHtml } from '../src/draw/html';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newPage, plain as saidIn, type Diagram } from '../src/model';

const table = (text: string): Cells => ({
  rows: text.split('\n').map((line) => line.split('|')),
});
const shown = (cells: Cells): string[] => {
  const worths = worthsOf(cells);
  return cells.rows.map((row, at) => row.map((_, column) => worths.shown(at, column)).join('|'));
};
/** What a sum comes to, beside the cells 1, 2, 3 and `a`. */
const worth = (sum: string): unknown => worthsOf({ rows: [['1', '2', '3', 'a', sum]] }).at(0, 4);
const wrong = (kind: string): unknown => ({ wrong: kind });

describe('numbers and names', () => {
  test('columns have the names of a spreadsheet', () => {
    expect([0, 25, 26, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
    expect(['A', 'Z', 'AA', 'ZZ', 'AAA'].map(columnAt)).toEqual([0, 25, 26, 701, 702]);
  });
  test('only what is surely a number counts as one', () => {
    expect(['1,234', '-5', '50%', '¥1,000', '.5'].map(amountIn)).toEqual([
      1234, -5, 0.5, 1000, 0.5,
    ]);
    expect(['007', '1-2', '2026-12-30', '', 'a1', '1,23'].map(amountIn)).toEqual(
      Array.from({ length: 6 }, () => undefined),
    );
  });
  test('0.1 + 0.2 is written as anybody expects', () => expect(amountText(0.1 + 0.2)).toBe('0.3'));
});

describe('sums', () => {
  test.each([
    ['=1+2*3', 7],
    ['=(1+2)*3', 9],
    ['=-2^2', 4],
    ['=10%*50', 5],
    ['=SUM(A1:C1)', 6],
    ['=sum(a1:c1)', 6],
    ['=AVERAGE(A1:D1)', 2],
    ['=COUNT(A1:D1)', 3],
    ['=MAX(A1:C1)-MIN(A1:C1)', 2],
    ['=IF(A1<B1,"yes","no")', 'yes'],
    ['="a"&1', 'a1'],
    ['=$A$1+B$1', 3],
  ])('%s', (sum, result) => expect(worth(sum)).toBe(result));
  test('says what is wrong', () => {
    expect(worth('=A1/0')).toEqual(wrong('zero'));
    expect(worth('=D1+1')).toEqual(wrong('value'));
    expect(worth('=E1')).toEqual(wrong('circle'));
    expect(worth('=A1:C9+')).not.toBe(0);
    expect(worthsOf({ rows: [['=1+']] }).isUnread(0, 0)).toBe(true);
  });
  test('a long chain of sums does not run out of room', () => {
    const rows = Array.from({ length: 20_000 }, (_, at) => [at === 0 ? '1' : `=A${String(at)}+1`]);
    expect(worthsOf({ rows }).at(19_999, 0)).toBe(20_000);
  });
  test('a circle is told, wherever one begins', () => {
    const worths = worthsOf({ rows: [['=B1', '=C1', '=A1', '=A1+1']] });
    expect([0, 1, 2, 3].every((column) => isWrong(worths.at(0, column)))).toBe(true);
  });
  test('names move with a copy, and those with $ stay', () => {
    expect(copiedTo('=A1+$B$2+C$3', 1, 1)).toBe('=B2+$B$2+D$3');
    expect(copiedTo('=A1', -1, 0)).toBe('=#REF!');
    expect(copiedTo('A1 is no sum', 1, 1)).toBe('A1 is no sum');
  });
  test('names follow the lines that come and go', () => {
    const cells = table('1\n2\n3\n=SUM(A1:A3)');
    const more = withFreshLines(cells, 'row', 1, 2);
    expect(more.rows.at(-1)).toEqual(['=SUM(A1:A5)']);
    const fewer = withoutOldLines(cells, 'row', new Set([1]));
    expect(fewer.rows.at(-1)).toEqual(['=SUM(A1:A2)']);
    expect(withoutOldLines(table('1|=A1'), 'column', new Set([0])).rows).toEqual([['=#REF!']]);
  });
});

describe('order, filter and totals', () => {
  const cells = table('name|cost\nb|10\na|9\nc|\nsum|=SUM(B2:B4)');
  test('the names of the columns and the totals stay where they are', () => {
    expect(bodyOf(cells)).toEqual({ from: 1, to: 4 });
    expect(shown(sorted(cells, 1, bodyOf(cells)))).toEqual([
      'name|cost',
      'a|9',
      'b|10',
      'c|',
      'sum|19',
    ]);
    // Empty ones are last either way
    expect(shown(sorted(cells, 1, { ...bodyOf(cells), down: true }))[3]).toBe('c|');
  });
  test('a sum in a row goes on to be of that row', () => {
    const rows = table('n|m|double\n2|1|=A2*2\n1|1|=A3*2');
    expect(sorted(rows, 0, bodyOf(rows)).rows.slice(1)).toEqual([
      ['1', '1', '=A2*2'],
      ['2', '1', '=A3*2'],
    ]);
  });
  test('a filter leaves what fits', () => {
    expect(leftBy(cells, new Map([[1, '>9']]))).toEqual([0, 1, 4]);
    expect(leftBy(cells, new Map([[0, 'A']]))).toEqual([0, 2, 4]);
    expect(leftBy(cells, new Map([[0, ' ']]))).toBeUndefined();
  });
  test('a total goes below its column, or into the empty cell under it', () => {
    const plain = table('name|cost\nb|10\na|9');
    const at = (top: number, left: number) => ({ top, left, bottom: top, right: left });
    const sum = new Map([[3, new Map([[1, '=SUM(B2:B3)']])]]);
    expect(totalsFor(plain, at(1, 1), 'SUM')).toEqual(sum);
    expect(totalsFor(plain, at(3, 1), 'SUM')).toEqual(sum);
    expect(totalsFor(plain, at(1, 0), 'SUM').size).toBe(0);
  });
  test('what is chosen is added up', () =>
    expect(summed([1, 'a', undefined, 2])).toEqual({ filled: 3, numbers: 2, sum: 3 }));
});

describe('CSV', () => {
  const again = (text: string): string => {
    const { cells, form } = readCells(text, 'a.csv');
    return writeCells(cells, form);
  };
  test.each([
    'a,b\n1,2\n',
    'a,b\r\n1,2',
    '"a", b ,"c""d"\n1,"two\nlines",\n\n',
    'a;b\n1,5;2\n',
    'a\tb\n1\t2\n',
    '\uFEFFa,b\n=cmd|x,2\n',
    'a,b\n"unended',
    '',
  ])('%j comes back to the letter', (text) => expect(again(text)).toBe(text));
  test('only the row that was changed is written anew', () => {
    const { cells, form } = readCells('"a", b\r\n"1","2"\r\n"3",4\r\n', 'a.csv');
    const next = withTexts(cells, changesOf([1], 1, [['5, 6']]));
    expect(writeCells(next, form)).toBe('"a", b\r\n1,"5, 6"\r\n"3",4\r\n');
  });
  test('what another program would run is made a text, and our own sums are not', () => {
    expect(harmless('=SUM(A1:A3)')).toBe('=SUM(A1:A3)');
    expect(harmless('-5')).toBe('-5');
    expect(harmless('+81 90 1234')).toBe('+81 90 1234');
    const bad = [
      '=HYPERLINK("http://a.example","b")',
      "=cmd|'/c calc'!A0",
      '@SUM(1)',
      '+cmd|x',
      '=1+1|2',
    ];
    expect(bad.map(harmless)).toEqual(bad.map((text) => `'${text}`));
  });
  test('a file of an older Excel in Japanese is read', () => {
    const bytes = Uint8Array.from([0x96, 0xbc, 0x91, 0x4f, 0x2c, 0x31]);
    expect(csvTextIn(bytes)).toContain('名前,1');
  });
  test('it opens as a drawing with one table, and is saved as the same file', async () => {
    const text = 'name,cost\r\n"a",1\r\n';
    const diagram = await readDiagram(new File([text], 'costs.csv'));
    expect(diagram.format).toBe('csv');
    expect(diagram.pages[0]?.cells?.rows).toHaveLength(2);
    expect(writeDiagram(diagram, 'csv')).toBe(text);
  });
});

describe('a table in a drawing', () => {
  const page = { ...newPage('Costs'), cells: table('month|cost\n1|10\n2|20') };
  const diagram: Diagram = { pages: [page], kept: undefined };
  test.each(['json', 'drawio'] as const)('goes through a file of %s', async (format) => {
    const cells = { ...page.cells, headless: true, widths: { 1: 200 } };
    const back = await readDiagram(
      writeDiagram({ pages: [{ ...page, cells }], kept: undefined }, format),
    );
    expect(back.pages[0]?.cells).toEqual(cells);
  });
  test('its charts have its numbers, now and after a change', () => {
    const whole = { top: 0, left: 0, bottom: 0, right: 0 };
    const made = withChart(diagram, { page: page.id, span: whole, as: 'column', name: 'Charts' });
    if (made === undefined) throw new Error('no chart');
    const chartOf = ({ pages }: Diagram) => {
      const thing = pages[1]?.things.find(({ kind }) => kind === 'shape');
      return thing?.kind === 'shape' && thing.shape === CHART ? thing.chart : undefined;
    };
    expect(chartOf(made.diagram)?.from?.range).toBe('A1:B3');
    const moved = withFreshLines(page.cells, 'row', 2, 1);
    const next = withTexts(moved, changesOf([2], 1, [['15']]));
    const after = chartOf(withTable(made.diagram, page.id, next, placeAfterAdding('row', 2, 1)));
    expect(after?.from?.range).toBe('A1:B4');
    expect(JSON.stringify(after?.rows)).toContain('15');
    const gone = placeAfterRemoving('row', new Set([0, 1, 2]));
    const none = chartOf(withTable(made.diagram, page.id, { rows: [] }, gone));
    expect(none?.from).toBeUndefined();
    expect(withTable(diagram, sure(PageId, 'other'), next).pages[0]).toBe(page);
  });
});

test('what the clipboard says is not believed', () => {
  expect(carriedIn('{"row":0,"column":0,"texts":[["=A1"]]}')?.texts).toEqual([['=A1']]);
  expect(carriedIn('{"row":-1,"column":0,"texts":[]}')).toBeUndefined();
  expect(carriedIn('{"row":0,"column":0,"texts":[[1]]}')).toBeUndefined();
  expect(carriedIn('no')).toBeUndefined();
});
test('for those who only look, a table is drawn, with its sums worked out', async () => {
  const plan = await readDiagram('name,cost\ntea,2\nmilk,3\nall,=SUM(B2:B3)\n', {
    name: 'plan.csv',
  });
  const things = withCellsDrawn(plan).pages[0]?.things ?? [];
  const texts = new Map(things.map(({ id, text }) => [String(id), saidIn(text)]));
  expect(texts.get('row-4-2')).toBe('5');
  expect(withCellsDrawn(plan)).toEqual(withCellsDrawn(plan));
  expect(drawHtml(plan)).toContain('milk');
  const long = await readDiagram('a,b\n'.repeat(1200), { name: 'long.csv' });
  const drawn = withCellsDrawn(long).pages[0]?.things ?? [];
  expect(drawn.map(({ text }) => saidIn(text))).toContain('+ 1,000');
});
