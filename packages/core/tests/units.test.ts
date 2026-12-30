/** Points of the sheet and points of the screen are not taken for each other. */
import { expect, test } from 'bun:test';

import { add, type Point, type ScreenPoint } from '../src/canvas/geometry';
import { toScreen, toSheet } from '../src/canvas/view';

const view = { x: 10, y: 20, scale: 2 };
const onSheet: Point = { x: 60, y: 70 };
const onScreen: ScreenPoint = { x: 100, y: 100 };

test('one becomes the other through the view, and back', () => {
  expect(toScreen(view, onSheet)).toEqual(onScreen);
  expect(toSheet(view, onScreen)).toEqual(onSheet);
});

test('the types refuse one where the other is meant', () => {
  // @ts-expect-error -- it is on the screen already
  toScreen(view, onScreen);
  // @ts-expect-error -- it is on the sheet already
  toSheet(view, onSheet);
  // @ts-expect-error -- they have no sum
  const sum = add(onSheet, onScreen);
  // Nothing of it is there when it runs
  expect(Object.keys(sum)).toEqual(['x', 'y']);
});
