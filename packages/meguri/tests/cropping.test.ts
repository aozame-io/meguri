/** Cutting a picture on the drawing: with its handles, by pushing it along, and with the keys. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, click, drag, key, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const PLACE = 'x="100" y="100" width="200" height="100"';
const STYLE = 'shape=image;image=data:image/png,ZG90cw==;';
const cutting = async () => {
  const diagram = await readDrawio(fileOf(cells(vertex('a', '', STYLE, PLACE))));
  const editor = await open({ defaultDiagram: diagram });
  await press(thing('a'), 200, 150);
  thing('a').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  await flush();
  return { ...editor, now: () => shape(editor.now(), 'a') };
};
const frames = (): number => all('[data-part="whole"]').length;

test('a double click lets the handles cut, no further than the picture goes', async () => {
  const { now, edits } = await cutting();
  expect(frames()).toBe(1);
  expect(all('[data-side], [data-turn]')).toHaveLength(0);
  await drag(one('[data-handle="w"]'), [
    [100, 150],
    [130, 150],
    [150, 150],
  ]);
  expect(edits()).toBe(1);
  expect(now().box).toEqual({ x: 150, y: 100, width: 150, height: 100 });
  expect(now().crop).toEqual({ top: 0, right: 0, bottom: 0, left: 0.25 });
  await drag(one('[data-handle="w"]'), [
    [150, 150],
    [100, 150],
    [20, 150],
  ]);
  expect(now().box).toEqual({ x: 100, y: 100, width: 200, height: 100 });
  expect(now().crop).toBeUndefined();
});

test('the picture is pushed along behind its frame, as far as there is more of it', async () => {
  const { now } = await cutting();
  await drag(one('[data-handle="w"]'), [
    [100, 150],
    [130, 150],
    [200, 150],
  ]);
  const { box } = now();
  await drag(thing('a'), [
    [250, 150],
    [260, 150],
    [290, 170],
  ]);
  expect(now().box).toEqual(box);
  expect(now().crop?.left).toBeCloseTo(0.3);
  expect(now().crop?.right).toBeCloseTo(0.2);
  expect(now().crop?.top).toBe(0);
});

test('Escape, a press elsewhere and the button in the panel end it', async () => {
  await cutting();
  await key('Escape');
  expect(frames()).toBe(0);
  await click('Crop');
  expect(frames()).toBe(1);
  await click('Finish cropping');
  expect(frames()).toBe(0);
  await click('Crop');
  await press(canvas(), 500, 400);
  expect(frames()).toBe(0);
});
