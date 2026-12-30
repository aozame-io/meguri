/** A table that fills its shape has rows as high as they ask to be, and words on a line stand beside it. */
import { expect, test } from 'bun:test';

import { broken, guessed } from '../src/draw/text';
import { lineTextBox } from '../src/draw/textBounds';
import { heightOf } from '../src/draw/textLines';
import { textIn } from '../src/file/cellText';
import { readDrawio } from '../src/file/read';
import { besideLine } from '../src/lines/route';
import { lineLooks } from '../src/lists';
import { plain, TEXT_LOOK } from '../src/model';
import { cells, fileOf, PAIR } from './samples';
import { open } from './toldEditor';

const tableOf = (rows: string, attrs = 'cellpadding="5"'): string =>
  `<table style="width: 100%; height: 100%;" ${attrs}><tbody>${rows}</tbody></table>`;
const row = (words: string, height: string): string =>
  `<tr><td height="${height}">${words}</td></tr>`;
const find =
  (more: Readonly<Record<string, string>> = {}) =>
  (key: string): string | undefined =>
    ({ html: '1', overflow: 'fill', ...more })[key];
const SIZE = { width: 100, height: 70 };

test('each row is as high as it asks to be, with its words in the middle', () => {
  const { text, sides } = textIn(tableOf(row('A', '50%') + row('B', '50%')), find(), SIZE);
  expect(plain(text)).toBe('A\nB');
  expect(heightOf(broken(text, TEXT_LOOK, guessed))).toBeCloseTo(70);
  const [first, second] = lineLooks(text);
  expect(second?.above).toBeCloseTo(2 * (first?.above ?? 0));
  expect(sides).toEqual({ left: 5, right: 5 });
});
test('a row without a part of the height is as high as its words, and the others have the rest', () => {
  const { text } = textIn(
    tableOf(row('A', '0%') + row('&nbsp;', '100%'), 'cellpadding="0"'),
    find(),
    SIZE,
  );
  expect(lineLooks(text)[0]?.above).toBeUndefined();
  expect(heightOf(broken(text, TEXT_LOOK, guessed))).toBeCloseTo(70);
});
test('any other table is read as before', () => {
  const read = (html: string, more = {}) => textIn(html, find(more), SIZE);
  const usual = tableOf(row('A', '50%') + row('B', '50%'));
  expect(read(usual, { overflow: 'hidden' }).sides).toBeUndefined();
  expect(read(tableOf('<tr><td>A</td></tr>')).sides).toBeUndefined();
  expect(read(tableOf('<tr><td height="50%">A</td><td>B</td></tr>')).sides).toBeUndefined();
});

test('words of a line stand above it, or beside it', async () => {
  const boxWith = async (style: string) => {
    const file = fileOf(
      cells(PAIR.replace('edgeStyle=orthogonalEdgeStyle;', `spacing=0;${style}`)),
    );
    const { editor } = open(await readDrawio(file));
    const [laid] = editor.scene().lines.values();
    if (laid === undefined) throw new Error('no line');
    const box = lineTextBox(laid, guessed);
    if (box === undefined) throw new Error('no text');
    return { box, at: besideLine(laid.points, laid.line.textAt) };
  };
  const above = await boxWith('verticalAlign=bottom;spacingBottom=10;');
  expect(above.box.y + above.box.height).toBeCloseTo(above.at.y - 10);
  const below = await boxWith('verticalAlign=top;');
  expect(below.box.y).toBeCloseTo(below.at.y);
  const beside = await boxWith('align=left;spacingLeft=4;');
  expect(beside.box.x).toBeCloseTo(beside.at.x + 4);
  expect(beside.box.y + beside.box.height / 2).toBeCloseTo(beside.at.y);
});
