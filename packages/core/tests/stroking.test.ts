/** Lines as forms of their own, and forms that are larger or smaller: checked by how far places are from the way. */
import { describe, expect, test } from 'bun:test';

import type { Point } from '../src/canvas/geometry';
import { piecesIn } from '../src/shapes/combine';
import { isInside, outlineOf } from '../src/shapes/inside';
import { boundsOfWay, pathOfWay, wayOfPath, type Way } from '../src/shapes/knots';
import { nearest, sliced } from '../src/shapes/meeting';
import { closed, ellipse, type Path } from '../src/shapes/path';
import { grownForm, strokeForm } from '../src/shapes/stroking';

const ways = (path: Path): Way => {
  const way = wayOfPath(path);
  if (way === undefined) throw new Error('no way');
  return way;
};
const BOX = ways(closed([50, 50], [150, 50], [150, 130], [50, 130]));
const DISK = ways(ellipse(40, 40, 120, 120));
const SMILE: Way = {
  knots: [
    { at: { x: 40, y: 60 }, after: { x: 60, y: 160 } },
    { at: { x: 160, y: 60 }, before: { x: 140, y: 160 } },
  ],
  closed: false,
};
const LOOP: Way = {
  knots: [
    { at: { x: 20, y: 150 }, after: { x: 260, y: 20 } },
    { at: { x: 180, y: 150 }, before: { x: -60, y: 20 } },
  ],
  closed: false,
};
const HOOK: Way = {
  knots: [{ at: { x: 30, y: 30 } }, { at: { x: 150, y: 40 } }, { at: { x: 60, y: 140 } }],
  closed: false,
};
const STAR = ways(
  closed(
    [100, 20],
    [120, 80],
    [180, 80],
    [130, 115],
    [150, 175],
    [100, 140],
    [50, 175],
    [70, 115],
    [20, 80],
    [80, 80],
  ),
);
const WAYS = { BOX, DISK, SMILE, LOOP, HOOK, STAR } as const;

const holds = (way: Way | undefined): ((point: Point) => boolean) => {
  const outline = outlineOf(piecesIn(way === undefined ? [] : pathOfWay(way)));
  return (point) => isInside(outline, point);
};
/** The pieces of a way without closing an open one. */
const linesOf = (way: Way) => {
  const all = piecesIn(pathOfWay(way));
  return way.closed ? all : all.slice(0, way.knots.length - 1);
};
const awayFrom = (way: Way): ((point: Point) => number) => {
  // In small parts, so that the place where a loop crosses itself is near to both of them
  const pieces = linesOf(way).flatMap((piece) =>
    [0, 0.25, 0.5, 0.75].map((from) => sliced(piece, from, from + 0.25)),
  );
  return (point) => Math.min(...pieces.map((piece) => nearest(piece, point).away));
};
/** The places of a grid that are on the wrong side, a little away from every edge. */
function wrong(made: Way | undefined, expected: (point: Point) => boolean | undefined): Point[] {
  const isIn = holds(made);
  const found: Point[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
  for (let x = -20.37; x < 220; x += 5.13)
    // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
    for (let y = -20.71; y < 220; y += 5.39) {
      const is = expected({ x, y });
      if (is !== undefined && isIn({ x, y }) !== is) found.push({ x, y });
    }
  return found;
}
/** Whether it is nearer than that; nothing right at the edge. */
const nearer = (away: number, reach: number): boolean | undefined =>
  Math.abs(away - reach) < 0.3 ? undefined : away < reach;

describe('a line as a form', () => {
  const NAMES = Object.keys(WAYS) as (keyof typeof WAYS)[];
  test.each(NAMES.flatMap((name) => [3, 12, 30].map((width) => [name, width] as const)))(
    '%s, %p wide, with round ends and corners, holds what is near the way',
    (name, width) => {
      const way = WAYS[name];
      const away = awayFrom(way);
      const made = strokeForm(way, { width, cap: 'round' });
      expect(wrong(made, (point) => nearer(away(point), width / 2))).toEqual([]);
    },
  );
  const LINE: Way = { knots: [{ at: { x: 20, y: 50 } }, { at: { x: 120, y: 50 } }], closed: false };
  const size = (cap?: 'round' | 'square'): readonly number[] => {
    const made = strokeForm(LINE, { width: 10, cap });
    const { x, width, height } = boundsOfWay(made ?? LINE);
    return [x, width, height].map((value) => Math.round(value * 100) / 100);
  };
  test('its ends are cut off, round or longer', () => {
    expect([size(), size('round'), size('square')]).toEqual([
      [20, 100, 10],
      [15, 110, 10],
      [15, 110, 10],
    ]);
    expect(strokeForm(LINE, { width: 10 })?.knots).toHaveLength(4);
    expect(strokeForm(LINE, { width: 10, cap: 'square' })?.knots).toHaveLength(4);
  });
  test('its corners are round, sharp or cut off', () => {
    const at = { x: 44.5, y: 44.5 };
    const corner = (join?: 'miter' | 'bevel') => holds(strokeForm(BOX, { width: 12, join }))(at);
    expect([corner(), corner('miter'), corner('bevel')]).toEqual([false, true, false]);
    const near = { x: 46.5, y: 46.5 };
    const round = holds(strokeForm(BOX, { width: 12 }))(near);
    const cut = holds(strokeForm(BOX, { width: 12, join: 'bevel' }))({ x: 45.5, y: 45.5 });
    expect([round, cut]).toEqual([true, false]);
  });
  test('a closed one has a hole', () => {
    const made = strokeForm(BOX, { width: 10, join: 'miter' });
    expect([made?.starts?.length, made?.knots.length]).toEqual([1, 8]);
  });
  test('a very sharp corner has no long tip', () => {
    const needle: Way = {
      knots: [{ at: { x: 0, y: 0 } }, { at: { x: 100, y: 2 } }, { at: { x: 0, y: 4 } }],
      closed: false,
    };
    const made = strokeForm(needle, { width: 10, join: 'miter' });
    expect(boundsOfWay(made ?? needle).width).toBeLessThan(106);
  });
  test('there is none without a width or a way', () => {
    expect(strokeForm(BOX, { width: 0 })).toBeUndefined();
    const spot: Way = { knots: [{ at: { x: 5, y: 5 } }, { at: { x: 5, y: 5 } }], closed: false };
    expect(strokeForm(spot, { width: 4 })).toBeUndefined();
  });
});

describe('a form that is larger or smaller', () => {
  test.each([
    ['BOX', 10],
    ['BOX', -10],
    ['DISK', 15],
    ['DISK', -15],
    ['STAR', 8],
    ['STAR', -8],
  ] as const)('%s by %p', (name, by) => {
    const way = WAYS[name];
    const [away, isIn] = [awayFrom(way), holds(way)];
    expect(
      wrong(grownForm(way, by), (point) => {
        const far = isIn(point) ? -away(point) : away(point);
        return nearer(far, by);
      }),
    ).toEqual([]);
  });
  test('a box with sharp corners stays one', () => {
    const made = grownForm(BOX, 10, 'miter');
    expect(made?.knots).toHaveLength(4);
    expect(boundsOfWay(made ?? BOX)).toEqual({ x: 40, y: 40, width: 120, height: 100 });
    expect(boundsOfWay(grownForm(BOX, -10) ?? BOX)).toEqual({
      x: 60,
      y: 60,
      width: 80,
      height: 60,
    });
  });
  test('nothing is left when it is cut from all sides', () => {
    expect(grownForm(BOX, -41)).toBeUndefined();
  });
  test('by nothing it is the same', () => {
    expect(grownForm(BOX, 0)).toBe(BOX);
  });
});
