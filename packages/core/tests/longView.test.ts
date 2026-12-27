/** What is shown of something that is much higher than the screen. */
import { expect, test } from 'bun:test';

import { fitted, fittedLong, toScreen } from '../src/canvas/view';

const screen = { width: 632, height: 500 };

test('what has nearly room is seen as a whole', () => {
  const box = { x: 0, y: 0, width: 600, height: 550 };
  expect(fittedLong(box, screen)).toEqual(fitted(box, screen, 16));
});

test('a long form is as wide as the screen, from its top', () => {
  const box = { x: 40, y: 80, width: 1200, height: 5000 };
  const view = fittedLong(box, screen);
  expect(view.scale).toBe(0.5);
  expect(toScreen(view, box)).toEqual({ x: 16, y: 16 });
});
