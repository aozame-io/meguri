/** The place around a point, up to the lines around it. */
import { describe, expect, test } from 'bun:test';

import { piecesIn } from '../src/shapes/combine';
import { roomOf } from '../src/shapes/dividing';
import { faceAt, type Edging } from '../src/shapes/faces';
import { isInside, outlineOf } from '../src/shapes/inside';
import { pathOfWay, type Way } from '../src/shapes/knots';

const wayOf = (closed: boolean, ...points: [number, number][]): Way => ({
  knots: points.map(([x, y]) => ({ at: { x, y } })),
  closed,
});
const edging = (way: Way): Edging => ({ path: pathOfWay(way), closed: way.closed });
const line = (...points: [number, number][]): Edging => edging(wayOf(false, ...points));
const box = (x: number, y: number, size: number): Edging =>
  edging(wayOf(true, [x, y], [x + size, y], [x + size, y + size], [x, y + size]));
/** Four lines that cross each other near their ends. */
const fence = [
  line([-20, 0], [120, 0]),
  line([100, -20], [100, 120]),
  line([120, 100], [-20, 100]),
  line([0, 120], [0, -20]),
];
const has = (way: Way | undefined, x: number, y: number): boolean =>
  way !== undefined && isInside(outlineOf(piecesIn(pathOfWay(way))), { x, y });

describe('a place between lines', () => {
  test('ends where they cross, and not at their ends', () => {
    const face = faceAt(fence, { x: 50, y: 50 });
    expect(face?.size).toBeCloseTo(10_000, 0);
    expect(face?.way.knots).toHaveLength(4);
    expect(face?.of).toEqual(new Set([0, 1, 2, 3]));
  });
  test('is none when it is open somewhere, or outside of all', () => {
    expect(faceAt(fence.slice(1), { x: 50, y: 50 })).toBeUndefined();
    expect(faceAt(fence, { x: 200, y: 50 })).toBeUndefined();
    expect(faceAt([], { x: 0, y: 0 })).toBeUndefined();
  });
  test('is only the part on this side of a line through it', () => {
    const cut = [...fence, line([30, -50], [30, 150])];
    expect(faceAt(cut, { x: 10, y: 50 })?.size).toBeCloseTo(3000, 0);
    expect(faceAt(cut, { x: 60, y: 50 })?.size).toBeCloseTo(7000, 0);
    // One that ends in the middle does not part it
    const half = [...fence, line([30, -50], [30, 50])];
    expect(faceAt(half, { x: 10, y: 50 })?.size).toBeCloseTo(10_000, 0);
  });
});

describe('a place in forms', () => {
  test('is where two of them lie on each other, or the rest of one', () => {
    const two = [box(0, 0, 100), box(50, 50, 100)];
    expect(faceAt(two, { x: 75, y: 75 })?.size).toBeCloseTo(2500, 0);
    expect(faceAt(two, { x: 10, y: 10 })?.size).toBeCloseTo(7500, 0);
  });
  test('goes around what stands in it, but not around what stands in that', () => {
    const nested = [box(0, 0, 100), box(20, 20, 40), box(30, 30, 10), box(80, 80, 10)];
    const face = faceAt(nested, { x: 10, y: 10 });
    expect(face?.size).toBeCloseTo(10_000 - 1600 - 100, 0);
    expect(roomOf(face?.way ?? wayOf(true))).toBeCloseTo(8300, 0);
    expect([has(face?.way, 10, 10), has(face?.way, 25, 25), has(face?.way, 35, 35)]).toEqual([
      true,
      false,
      false,
    ]);
    expect(faceAt(nested, { x: 25, y: 25 })?.size).toBeCloseTo(1500, 0);
  });
  test('says the first of those with the same edge', () => {
    expect(faceAt([box(0, 0, 10), box(0, 0, 10)], { x: 5, y: 5 })?.of).toEqual(new Set([0]));
  });
});

test('one line that crosses itself has a place in its loop', () => {
  const loop = faceAt([line([0, 0], [100, 100], [100, 0], [0, 100])], { x: 90, y: 50 });
  expect(loop?.size).toBeCloseTo(2500, 0);
});
