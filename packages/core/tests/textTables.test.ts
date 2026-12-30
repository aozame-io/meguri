/** Tables that are written into the text of a shape: lines around the cells, and cells of several lines. */
import { expect, test } from 'bun:test';

import { broken, guessed } from '../src/draw/text';
import { boxText } from '../src/draw/textMarks';
import { readHtml } from '../src/file/html';
import { writeHtml } from '../src/file/htmlWrite';
import { TEXT_LOOK, plain } from '../src/model';

const LINED =
  '<table border="1"><tr><td>Name<br>of it</td><td style="text-align: right">No</td></tr><tr><td>Tea</td><td align="right">12<br></td></tr></table>';

test('a line break in a cell ends no row, and one at its end is not seen', () => {
  const text = readHtml(LINED);
  expect(plain(text)).toBe('Name\u{2028}of it\tNo\nTea\t12');
  expect(readHtml(writeHtml(text))).toEqual(text);
});

test('a cell that is alone in its row is lines of the text', () => {
  expect(plain(readHtml('<table border="1"><tr><td>a<br>b</td></tr></table>c'))).toBe('a\nb\nc');
  const list = readHtml('<table><tr><td>a<br>b<ul><li>c</li></ul></td></tr></table>');
  expect(list.find(({ list: kind }) => kind !== undefined)?.text.trim()).toBe('c');
});

test('the cells of a row stand apart, with a line for each of theirs', () => {
  const lines = broken(readHtml(LINED), TEXT_LOOK, guessed);
  expect(lines.map(({ grid }) => [grid?.isFirst, grid?.isLast])).toEqual([
    [true, false],
    [false, false],
    [true, true],
  ]);
  expect(new Set(lines.map(({ width }) => width)).size).toBe(1);
  expect(lines[0]?.grid?.at).toHaveLength(3);
});

test('the lines have the color that is said, and none where there is none', () => {
  const cell = (style: string): string =>
    `<table><tr><td style="${style}">a</td><td>b</td></tr></table>`;
  const strokes = (style: string): unknown[] =>
    boxText(readHtml(cell(style)), TEXT_LOOK, { x: 0, y: 0, width: 200, height: 80 }, guessed)
      .filter(({ tag }) => tag === 'path')
      .map(({ attrs }) => attrs['stroke']);
  expect(strokes('border: 1px solid #ff0000')).toEqual(['#ff0000']);
  expect(strokes('border: none')).toEqual([]);
  expect(strokes('')).toEqual([]);
});

const WIDE =
  '<table border="1" bordercolor="#336699"><tr><td colspan="3" style="background-color: #ffeecc">Prices of the year</td></tr><tr style="background: #eeeeee"><td></td><td>Pots</td><td bgcolor="#ccffcc">Yen</td></tr><tr><td>Fern</td><td colspan="2"></td></tr></table>';
const marksOf = (html: string) =>
  boxText(readHtml(html), TEXT_LOOK, { x: 0, y: 0, width: 300, height: 90 }, guessed);

test('a cell over several columns and the colors behind cells are kept', () => {
  const text = readHtml(WIDE);
  expect(plain(text)).toBe('Prices of the year\t\t\n\u{A0}\tPots\tYen\nFern\t\t');
  expect(readHtml(writeHtml(text))).toEqual(text);
  expect(writeHtml(text)).toContain('<td colspan="3"');
  expect(writeHtml(text)).toContain('<td colspan="2"');
});

test('the colors fill the cells, and no line parts one that is over several columns', () => {
  const marks = marksOf(WIDE);
  const backs = marks.filter(({ tag }) => tag === 'rect').map(({ attrs }) => attrs);
  expect(backs.map(({ fill }) => fill)).toEqual([
    '#ffeecc',
    '#ffeecc',
    '#ffeecc',
    '#eeeeee',
    '#eeeeee',
    '#ccffcc',
  ]);
  const lines = marks.filter(({ tag }) => tag === 'path').map(({ attrs }) => attrs);
  expect(lines.map(({ stroke }) => stroke)).toEqual(['#336699', '#336699', '#336699']);
  expect(lines.map(({ d }) => String(d).match(/V/gu)?.length)).toEqual([2, 4, 3]);
});

test('a cell with nothing in it at the start of a row moves none of the others', () => {
  const lines = broken(
    readHtml('<table><tr><td>a</td><td>b</td></tr><tr><td></td><td>c</td></tr></table>'),
    TEXT_LOOK,
    guessed,
    200,
  );
  expect(lines.map(({ pieces }) => pieces.map(({ text }) => text))).toEqual([
    ['a', '\t', 'b'],
    ['\t', 'c'],
  ]);
  expect(new Set(lines.map(({ width }) => width)).size).toBe(1);
});

test('a cell that is as high as several rows keeps the others in their columns', () => {
  const rows =
    '<table><tr><td rowspan="2">a</td><td>b</td><td rowspan="2">c</td></tr><tr><td>d</td></tr><tr><td>e</td><td>f</td><td>g</td></tr></table>';
  expect(plain(readHtml(rows))).toBe('a\tb\tc\n\u{A0}\td\t\ne\tf\tg');
});

test('a table of one cell has its color behind its letters', () => {
  const [run] = readHtml('<table><tr><td bgcolor="#ffeecc">a</td></tr></table>');
  expect(run).toEqual({ text: 'a', back: '#ffeecc' });
});

const TALL =
  '<table border="1"><tr><td rowspan="2" colspan="2">a<br>b</td><td>c</td></tr><tr><td>d</td></tr><tr><td>e</td><td>f</td><td>g</td></tr></table>';
test('a cell that is as high as several rows is written as one again', () => {
  const text = readHtml(TALL);
  expect(readHtml(writeHtml(text))).toEqual(text);
  expect(writeHtml(text).match(/<td/gu)).toHaveLength(6);
  expect(writeHtml(text)).toContain('<td colspan="2" rowspan="2"');
});

test('its lines share the rows, and no line is drawn through it', () => {
  expect(broken(readHtml(TALL), TEXT_LOOK, guessed)).toHaveLength(3);
  const ways = marksOf(TALL).flatMap(({ tag, attrs }) =>
    tag === 'path' ? [String(attrs['d'])] : [],
  );
  // Over the second row, only above its last cell
  expect(ways.map((d) => d.match(/H/gu)?.length)).toEqual([1, 1, 2]);
  const [first = '', second = ''] = ways.map(
    (d) => /M(?<x>[\d.]+) [\d.]+H/u.exec(d)?.groups?.['x'],
  );
  expect(Number(second)).toBeGreaterThan(Number(first));
});

test('one line in it stands in the middle of the rows', () => {
  const rows =
    '<table border="1"><tr><td rowspan="2">a</td><td>b</td></tr><tr><td>c</td></tr></table>';
  const heights = marksOf(rows).flatMap(({ tag, attrs }) => (tag === 'text' ? [attrs['y']] : []));
  const [a = 0, b = 0, c = 0] = heights.map(Number);
  expect(a).toBeCloseTo((b + c) / 2, 0);
});

test('what is written into a covered cell is not lost', () => {
  const text = readHtml(
    '<table><tr><td rowspan="2">a</td><td>b</td></tr><tr><td>c</td></tr></table>',
  ).flatMap((run) => [{ ...run, text: run.text.replace('\u{A0}', 'new') }]);
  expect(writeHtml(text)).toContain('new');
});
