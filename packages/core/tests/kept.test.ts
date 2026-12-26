/** Which parts of a picture have to be painted when the last one is there. */
import { expect, test } from 'bun:test';

import { restOf } from '../src/painter/kept';

const SIZE = { width: 1000, height: 500 };
const LAST = { scale: 2, x: -100, y: 40 };
const rest = (x: number, y: number, changed: readonly number[] = []) =>
  restOf(LAST, { scale: 2, x: LAST.x + x, y: LAST.y + y }, SIZE, changed);

test('when nothing is another, nothing is painted', () => {
  expect(rest(0, 0)).toEqual({ by: [0, 0], at: LAST, areas: [] });
});
test('after a push, only what came into sight', () => {
  expect(rest(30, 0)?.areas).toEqual([[0, 0, 30, 500]]);
  expect(rest(-30, 20)).toEqual({
    by: [-30, 20],
    at: { scale: 2, x: -130, y: 60 },
    areas: [
      [970, 0, 30, 500],
      [0, 0, 1000, 20],
    ],
  });
});
test('where a thing is another, a little more than its box', () => {
  expect(rest(0, 0, [100, 50, 150, 80])?.areas).toEqual([[98, 138, 104, 64]]);
  // Where it was, and where it is
  expect(rest(0, 0, [100, 50, 150, 80, 160, 50, 210, 80])?.areas).toEqual([[98, 138, 224, 64]]);
});
test('a thing that is not seen, or that came into sight with what is painted there, adds nothing', () => {
  expect(rest(0, 0, [-900, 50, -800, 80])?.areas).toEqual([]);
  expect(rest(30, 0, [30, 50, 45, 80])?.areas).toEqual([[0, 0, 30, 500]]);
});
test('all of it is painted at another scale, after a push by parts of dots, and when most of it is another', () => {
  expect(restOf(LAST, { ...LAST, scale: 2.1 }, SIZE, [])).toBeUndefined();
  expect(rest(0.5, 0)).toBeUndefined();
  expect(rest(700, 0)).toBeUndefined();
  expect(rest(0, 0, [-1000, -1000, 1000, 1000])).toBeUndefined();
});
test('many pushes do not add up to a shift', () => {
  const end = Array.from({ length: 1000 }).reduce<typeof LAST>(
    (last) => restOf(last, { ...last, x: last.x + 1.009 }, SIZE, [])?.at ?? last,
    LAST,
  );
  expect(end.x).toBe(LAST.x + 1000);
});
