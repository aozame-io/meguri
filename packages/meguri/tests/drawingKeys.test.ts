/** The keys and the tools for drawing fast: new shapes from corner to corner, copies in a row, lining up. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram, Shape } from '../../core/src/model';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, drag, key, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
let drawing: Diagram;
beforeAll(async () => {
  const at = (x: number, y: number): string =>
    `x="${String(x)}" y="${String(y)}" width="100" height="40"`;
  drawing = await readDrawio(
    fileOf(cells(vertex('a', '', '', at(0, 0)) + vertex('b', '', '', at(300, 200)))),
  );
});
afterEach(clear);

const shapes = (editor: Opened): readonly Shape[] =>
  (editor.now().pages[0]?.things ?? []).filter((one) => one.kind === 'shape');

test('R draws a rectangle from corner to corner', async () => {
  const editor = await open({ diagram: drawing });
  canvas().focus();
  await key('r', { code: 'KeyR' });
  await drag(canvas(), [
    [0, 100],
    [130, 170],
  ]);
  expect(shapes(editor)).toHaveLength(3);
  expect(shapes(editor).at(-1)?.box).toEqual({ x: 0, y: 100, width: 130, height: 70 });
});
test('a letter takes no tool while a shape is chosen', async () => {
  const editor = await open({ diagram: drawing });
  await press(thing('a'), 50, 20);
  await key('r', { code: 'KeyR' });
  await drag(canvas(), [
    [0, 100],
    [130, 170],
  ]);
  expect(shapes(editor)).toHaveLength(2);
});
test('Ctrl+D goes on by the step of the copy before', async () => {
  const editor = await open({ diagram: drawing });
  await drag(
    thing('a'),
    [
      [50, 20],
      [50, 100],
    ],
    { altKey: true },
  );
  await key('d', { code: 'KeyD', ctrlKey: true });
  expect(shapes(editor).map(({ box }) => box.y)).toEqual([0, 200, 80, 160]);
});
test('Alt with a letter lines the chosen shapes up', async () => {
  const editor = await open({ diagram: drawing });
  canvas().focus();
  await key('a', { code: 'KeyA', ctrlKey: true });
  await key('å', { code: 'KeyA', altKey: true });
  expect(shape(editor.now(), 'b').box.x).toBe(0);
});
