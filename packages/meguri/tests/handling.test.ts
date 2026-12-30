/** Taking hold of things without choosing them first, and moving the sheet while something is chosen. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, drag, onScreen, open, pointer, press, shape, thing } from './editorStage';

setupDom();
let drawing: Diagram;
beforeAll(async () => {
  const at = (x: number, y: number): string =>
    `x="${String(x)}" y="${String(y)}" width="100" height="40"`;
  const line = `<mxCell id="l" style="" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>`;
  drawing = await readDrawio(
    fileOf(
      cells(
        vertex('a', '', '', at(0, 0)) +
          vertex('b', '', '', at(300, 200)) +
          vertex('n', '', 'fillColor=none;', at(0, 200)) +
          line,
      ),
    ),
  );
});
afterEach(clear);

test('a line between two shapes is bent where it is held, without choosing it first', async () => {
  const editor = await open({ diagram: drawing });
  await drag(thing('l'), [
    [200, 110],
    [200, 180],
  ]);
  const line = editor.now().pages[0]?.things.find(({ id }) => id === 'l');
  expect(line?.kind === 'line' ? line.via.length : 0).toBeGreaterThan(0);
});
test('a chosen shape without a color is moved by its inside', async () => {
  const editor = await open({ diagram: drawing });
  await press(thing('n'), 0, 220);
  await drag(canvas(), [
    [50, 220],
    [50, 260],
  ]);
  expect(shape(editor.now(), 'n').box).toMatchObject({ x: 0, y: 240 });
});
test('the space bar is for the sheet while a shape is chosen', async () => {
  await open({ diagram: drawing });
  await press(thing('a'), 50, 20);
  const before = one('g[transform^="scale"]').getAttribute('transform');
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  await drag(canvas(), [
    [150, 150],
    [180, 150],
  ]);
  document.activeElement?.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
  await flush();
  expect(one('g[transform^="scale"]').getAttribute('transform')).not.toBe(before);
});
test('Shift counts as soon as it is pressed', async () => {
  const editor = await open({ diagram: drawing });
  pointer('pointerdown', thing('a'), onScreen(50, 20));
  pointer('pointermove', canvas(), onScreen(110, 50));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
  pointer('pointerup', canvas(), onScreen(110, 50));
  await flush();
  expect(shape(editor.now(), 'a').box).toMatchObject({ x: 60, y: 0 });
});
