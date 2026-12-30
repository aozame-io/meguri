/** As far apart as others are. */
import { expect, test } from 'bun:test';

import type { Box } from '../src/canvas/geometry';
import { evenGaps, evenly } from '../src/canvas/spacing';

const box = (x: number, y = 0): Box => ({ x, y, width: 100, height: 40 });
const across = { axis: 'x', reach: 6 } as const;
const lengths = (at: Box, others: readonly Box[]): number[] =>
  evenGaps(at, others, 'x').map(({ length }) => length);

test('in the middle between two', () => {
  const two = [box(0), box(400)];
  expect(evenly(box(203), two, across)).toBe(-3);
  expect(lengths(box(200), two)).toEqual([100, 100]);
  expect(evenly(box(210), two, across)).toBeUndefined();
});
test('behind and before two that have a gap', () => {
  const two = [box(200), box(330)];
  expect(evenly(box(464), two, across)).toBe(-4);
  expect(lengths(box(460), two)).toEqual([30, 30]);
  expect(evenly(box(67), two, across)).toBe(3);
  expect(lengths(box(70), two)).toEqual([30, 30]);
});
test('only those in the same row count, and gaps that differ are not shown', () => {
  expect(evenly(box(203), [box(0, 100), box(400)], across)).toBeUndefined();
  expect(lengths(box(210), [box(0), box(400)])).toEqual([]);
});
test('from top to bottom too', () => {
  const two = [box(0, 0), box(0, 200)];
  expect(evenly(box(10, 98), two, { axis: 'y', reach: 6 })).toBe(2);
  expect(evenGaps(box(10, 100), two, 'y').map(({ from }) => from)).toEqual([
    { x: 55, y: 40 },
    { x: 55, y: 140 },
  ]);
});
