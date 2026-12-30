/** Pulling a box until it is as large as another. */
import { expect, test } from 'bun:test';

import { snappedEdges } from '../src/canvas/snapping';

const other = { x: 400, y: 300, width: 160, height: 90 };
const pulls = { x: 1, y: 0 };

test('an edge stops where the box is as wide as another', () => {
  const box = { x: 0, y: 0, width: 157, height: 40 };
  const { box: next, sizes, lines } = snappedEdges(box, [other], { reach: 6, pulls });
  expect(next).toEqual({ ...box, width: 160 });
  expect(sizes.map(({ length }) => length)).toEqual([160, 160]);
  expect(lines).toEqual([]);
});
test('the left edge goes the other way', () => {
  const box = { x: 3, y: 0, width: 157, height: 40 };
  const { box: next } = snappedEdges(box, [other], { reach: 6, pulls: { x: -1, y: 0 } });
  expect(next).toEqual({ ...box, x: 0, width: 160 });
});
test('an edge that lines up counts before a size that is no nearer', () => {
  const box = { x: 238, y: 0, width: 158, height: 40 };
  const { box: next, sizes } = snappedEdges(box, [{ ...other, width: 164 }], { reach: 6, pulls });
  expect(next.width).toBe(162);
  expect(sizes).toEqual([]);
});
test('nothing near leaves the box as it is', () => {
  const box = { x: 0, y: 0, width: 120, height: 40 };
  expect(snappedEdges(box, [other], { reach: 6, pulls })).toMatchObject({
    box,
    axes: [],
    sizes: [],
  });
});
