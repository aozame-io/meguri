/** The handle that turns a shape in space, and the frame and the handles of one that is turned. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { clear, drag, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const opened = async (style: string): Promise<Opened> => {
  const diagram = await readDrawio(
    fileOf(cells(vertex('a', '', style, 'x="100" y="100" width="200" height="100"'))),
  );
  const editor = await open({ defaultDiagram: diagram });
  await press(thing('a'), 200, 150);
  return editor;
};
/** On the screen, where the drawing stands in the middle. */
const cornersOf = (): number[][] =>
  (one('[data-part="frame"]').getAttribute('points') ?? '')
    .split(' ')
    .map((point) => point.split(',').map(Number));

test('a flat shape has no handle for it, and its frame is where it lies', async () => {
  await opened('');
  expect(all('[data-lean]')).toHaveLength(0);
  expect(cornersOf()).toEqual([
    [300, 250],
    [500, 250],
    [500, 350],
    [300, 350],
  ]);
});

test('rolling the handle turns the shape, in whole degrees or with Shift in steps of 15', async () => {
  const editor = await opened('meguriTilt=0 20 0 800;');
  const roll = async (x: number, y: number, more = {}): Promise<void> =>
    drag(
      one('[data-lean]'),
      [
        [340, 80],
        [340 + x / 2, 80 + y / 2],
        [340 + x, 80 + y],
      ],
      more,
    );
  await roll(40, -20);
  expect(shape(editor.now(), 'a').tilt).toEqual({ x: 10, y: 40, depth: 0, camera: 800 });
  await roll(0, -50, { shiftKey: true });
  expect(shape(editor.now(), 'a').tilt).toMatchObject({ x: 30, y: 45 });
});

test('the frame goes along, and a handle pulls the edge that is seen there', async () => {
  const editor = await opened('meguriTilt=0 60 0 0;');
  // Half as wide without perspective
  expect(cornersOf()).toEqual([
    [350, 250],
    [450, 250],
    [450, 350],
    [350, 350],
  ]);
  await drag(
    one('[data-handle="e"]'),
    [
      [450, 300],
      [460, 300],
      [470, 300],
    ],
    { ctrlKey: true },
  );
  expect(shape(editor.now(), 'a').box).toMatchObject({ x: 100, width: 240 });
});
