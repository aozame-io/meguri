/** Rubbing out: a bite out of what is filled, and gaps in what is only a line. */
import { describe, expect, test } from 'bun:test';

import type { Point } from '../src/canvas/geometry';
import { isInLoop } from '../src/editor/lassoing';
import { erased } from '../src/shapes/erasing';
import { boundsOfWay, spansOf, type Way } from '../src/shapes/knots';

const wayOf = (closed: boolean, ...points: [number, number][]): Way => ({
  knots: points.map(([x, y]) => ({ at: { x, y } })),
  closed,
});
const square = wayOf(true, [0, 0], [100, 0], [100, 100], [0, 100]);
const line = wayOf(false, [0, 0], [100, 0]);
const down = (x: number): Point[] => [
  { x, y: -30 },
  { x, y: 30 },
];
const ends = (way: Way | undefined): [number, number][] =>
  way === undefined
    ? []
    : spansOf(way).map(([from, to]) => [
        Math.round(way.knots[from]?.at.x ?? Number.NaN),
        Math.round(way.knots[to - 1]?.at.x ?? Number.NaN),
      ]);

describe('a line', () => {
  test('gets a gap as wide as the eraser', () => {
    const left = erased(line, { points: down(50), half: 10 }, false);
    expect(ends(left)).toEqual([
      [0, 40],
      [60, 100],
    ]);
    expect(left?.closed).toBe(false);
  });
  test('becomes shorter at its end, and is gone when all of it is', () => {
    expect(ends(erased(line, { points: down(100), half: 10 }, false))).toEqual([[0, 90]]);
    expect(
      erased(
        line,
        {
          points: [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
          ],
          half: 5,
        },
        false,
      ),
    ).toBe(undefined);
  });
  test('that was not touched stays the same one', () => {
    expect(erased(line, { points: down(150), half: 10 }, false)).toBe(line);
    // Near enough for a look, but beside it
    expect(erased(line, { points: [{ x: 50, y: 12 }], half: 10 }, false)).toBe(line);
  });
  test('around something opens where it was rubbed, also over its first point', () => {
    const side = erased(square, { points: [{ x: 50, y: 0 }], half: 10 }, false);
    expect(side?.closed).toBe(false);
    expect(side?.knots.map(({ at }) => [Math.round(at.x), Math.round(at.y)])).toEqual([
      [60, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 0],
      [40, 0],
    ]);
    const corner = erased(square, { points: [{ x: 0, y: 0 }], half: 10 }, false);
    expect(corner?.knots.map(({ at }) => [Math.round(at.x), Math.round(at.y)])).toEqual([
      [10, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 10],
    ]);
  });
  test('that bends stays on its curve', () => {
    const bent: Way = {
      knots: [
        { at: { x: 0, y: 0 }, after: { x: 0, y: 60 } },
        { at: { x: 100, y: 0 }, before: { x: 100, y: 60 } },
      ],
      closed: false,
    };
    const left = erased(bent, { points: [{ x: 50, y: 45 }], half: 10 }, false);
    expect(ends(left)).toEqual([
      [0, 40],
      [60, 100],
    ]);
    expect(left?.knots[1]?.before).toBeDefined();
  });
});

describe('a form that is filled', () => {
  test('gets a bite, and stays closed', () => {
    const left = erased(square, { points: [{ x: 100, y: 50 }], half: 20 }, true);
    expect(left?.closed).toBe(true);
    expect(boundsOfWay(left ?? line)).toMatchObject({ width: 100, height: 100 });
    expect(left?.knots.some(({ at }) => at.x > 79 && at.x < 82)).toBe(true);
  });
  test('gets a hole in its middle, and falls into parts', () => {
    const hole = erased(square, { points: [{ x: 50, y: 50 }], half: 20 }, true);
    expect(hole?.starts).toHaveLength(1);
    const cut = erased(
      square,
      {
        points: [
          { x: 50, y: -20 },
          { x: 50, y: 120 },
        ],
        half: 5,
      },
      true,
    );
    expect(cut?.starts).toHaveLength(1);
  });
  test('is the same one when it was missed, and gone when nothing is left', () => {
    expect(erased(square, { points: [{ x: 130, y: 50 }], half: 20 }, true)).toBe(square);
    expect(erased(square, { points: [{ x: 50, y: 50 }], half: 90 }, true)).toBeUndefined();
  });
});

test('what lies in a loop, whichever way it goes', () => {
  const loop = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 5, y: 2 },
    { x: 0, y: 10 },
  ];
  [loop, loop.toReversed()].forEach((one) => {
    expect(isInLoop(one, { x: 1, y: 5 })).toBe(true);
    expect(isInLoop(one, { x: 5, y: 5 })).toBe(false);
    expect(isInLoop(one, { x: 20, y: 5 })).toBe(false);
  });
});
