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
