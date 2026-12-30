/** Lines that branch: drawn with the pen from the points of a shape. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import type { Shape } from '../../core/src/model';
import { spansOf } from '../../core/src/shapes/knots';
import { LAYER, thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import {
  canvas,
  clear,
  click,
  drag,
  key,
  open,
  press,
  thing,
  thingsOf,
  type Opened,
} from './editorStage';

setupDom();
afterEach(clear);

/** A corner from the left over the top, in a box of 200 by 100, or a triangle. */
const bent = (closed: boolean): Shape => {
  const shape = made(thingId('a'), [200, 100], {
    parent: LAYER,
    box: { x: 100, y: 100, width: 200, height: 100 },
  });
  const knots = [{ at: { x: 0, y: 1 } }, { at: { x: 0.5, y: 0 } }, { at: { x: 1, y: 1 } }];
  return { ...shape, shape: 'way', way: { knots, closed } };
};
const shapeOf = ({ now }: Opened): Shape => {
  const [shape, more] = thingsOf(now());
  if (shape?.kind !== 'shape' || more !== undefined) throw new Error('not one shape');
  return shape;
};
/** Where the points of each line are on the sheet. */
const lines = (editor: Opened): [number, number][][] => {
  const { way, box } = shapeOf(editor);
  if (way === undefined) throw new Error('no points');
  return spansOf(way).map(([from, to]) =>
    way.knots
      .slice(from, to)
      .map(({ at }) => [
        Math.round(box.x + at.x * box.width),
        Math.round(box.y + at.y * box.height),
      ]),
  );
};
const begin = async (closed = false): Promise<Opened> => {
  const editor = await open({ defaultDiagram: drawing([bent(closed)]) });
  await press(thing('a'), 200, closed ? 150 : 100);
  await click('Edit points');
  canvas().focus();
  await key('p');
  expect(canvas().dataset['tool']).toBe('pen');
  return editor;
};

test('a line from a point of a shape belongs to it, and ends at the next point of it', async () => {
  const editor = await begin();
  await press(canvas(), 202, 103);
  await press(canvas(), 200, 300);
  await press(canvas(), 298, 202);
  expect(lines(editor)).toEqual([
    [
      [100, 200],
      [200, 100],
      [300, 200],
    ],
    [
      [200, 100],
      [200, 300],
      [300, 200],
    ],
  ]);
  expect(shapeOf(editor).look.border?.cap).toBe('round');
  expect(canvas().dataset['tool']).toBe('select');
  // The points stay shown, and one step takes the line away again
  expect(all('[data-knot]')).toHaveLength(6);
  await key('z', { ctrlKey: true });
  expect(lines(editor)).toHaveLength(1);
});
test('where lines meet, their points move together, and go together', async () => {
  const editor = await begin();
  await press(canvas(), 200, 100);
  await press(canvas(), 200, 300);
  await key('Enter');
  const [, middle] = all('[data-knot]');
  await drag(middle ?? canvas(), [
    [200, 100],
    [230, 120],
    [260, 140],
  ]);
  expect(lines(editor).map((line) => line.find(([x]) => x === 260))).toEqual([
    [260, 140],
    [260, 140],
  ]);
  await key('Delete');
  expect(lines(editor)).toEqual([
    [
      [100, 200],
      [300, 200],
    ],
  ]);
});
test('a closed form is open then, and looks the same', async () => {
  const editor = await begin(true);
  await press(canvas(), 300, 200);
  await press(canvas(), 400, 200);
  await key('Enter');
  expect(lines(editor)).toEqual([
    [
      [100, 200],
      [200, 100],
      [300, 200],
      [100, 200],
    ],
    [
      [300, 200],
      [400, 200],
    ],
  ]);
});
test('Escape after one point changes nothing', async () => {
  const editor = await begin();
  await press(canvas(), 200, 100);
  await key('Escape');
  expect(lines(editor)).toHaveLength(1);
  expect(canvas().dataset['tool']).toBe('select');
});
