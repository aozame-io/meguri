/** The points of a form that was drawn with the pen. */
import { expect, test } from 'bun:test';

import { distance, type Point } from '../src/canvas/geometry';
import {
  boundsOfWay,
  dividedWay,
  framedWay,
  isSmooth,
  pathOfWay,
  pulled,
  sizedWay,
  smoothKnot,
  turnedKnot,
  type Way,
  wayOfPath,
  withoutKnot,
} from '../src/shapes/knots';
import { ellipse, flattened, jump, line, pathText } from '../src/shapes/path';

const at = (x: number, y: number) => ({ x, y });
const CORNERS: Way = {
  knots: [{ at: at(10, 10) }, { at: at(110, 10) }, { at: at(60, 60) }],
  closed: true,
};
/** An arch from 0 to 100 that reaches 75 up. */
const ARCH: Way = {
  knots: [
    { at: at(0, 100), after: at(0, 0) },
    { at: at(100, 100), before: at(100, 0) },
  ],
  closed: false,
};

const awayFrom = (way: Way, point: Point): number => {
  let fine = way;
  // oxlint-disable-next-line no-restricted-syntax -- each round begins with the knots of the one before
  for (let i = 0; i < 6; i += 1)
    // oxlint-disable-next-line no-restricted-syntax -- from the last to the first, as each new knot moves those after it
    for (let index = fine.knots.length - 2; index >= 0; index -= 1) fine = dividedWay(fine, index);
  return Math.min(...fine.knots.map((knot) => distance(knot.at, point)));
};

test('straight pieces are lines, and those with a handle are curves', () => {
  expect(pathText(pathOfWay(CORNERS))).toBe('M10 10L110 10L60 60Z');
  expect(pathText(pathOfWay(ARCH))).toBe('M0 100C0 0 100 0 100 100');
  expect(pathText(pathOfWay({ ...ARCH, closed: true }))).toBe('M0 100C0 0 100 0 100 100Z');
});
test('the box is what the way takes up, and not its handles', () => {
  expect(boundsOfWay(ARCH)).toEqual({ x: 0, y: 25, width: 100, height: 75 });
  const { way, box } = framedWay(ARCH);
  expect(box).toEqual({ x: 0, y: 25, width: 100, height: 75 });
  expect(pathText(pathOfWay(sizedWay(way, 100, 75)))).toBe('M0 75C0 -25 100 -25 100 75');
  // Twice as wide, the handles go with it
  expect(boundsOfWay(sizedWay(way, 200, 75)).width).toBeCloseTo(200);
  const flat: Way = { knots: [{ at: at(5, 5) }, { at: at(50, 5) }], closed: false };
  expect(framedWay(flat).way.knots[1]?.at).toEqual(at(1, 0));
});
test('one more point in a piece does not change where the way goes', () => {
  const next = dividedWay(ARCH, 0, 0.25);
  expect(next.knots).toHaveLength(3);
  expect(boundsOfWay(next).y).toBeCloseTo(boundsOfWay(ARCH).y);
  flattened(pathOfWay(next)).forEach((point) => {
    expect(awayFrom(ARCH, point)).toBeLessThan(2);
  });
  const closing = dividedWay(CORNERS, 2);
  expect(closing.knots.at(-1)?.at).toEqual(at(35, 35));
  const round = dividedWay(
    { ...ARCH, closed: true, knots: ARCH.knots.map(({ at: spot }) => smoothKnot(spot, at(50, 0))) },
    1,
  );
  expect(round.knots).toHaveLength(3);
});
test('a pulled handle turns the other one with it, or leaves a corner', () => {
  const knot = smoothKnot(at(50, 50), at(70, 50));
  expect(knot.before).toEqual(at(30, 50));
  expect(isSmooth(knot)).toBe(true);
  const turned = pulled(knot, 'after', at(50, 90));
  expect(turned.before).toEqual(at(50, 30));
  const corner = pulled(knot, 'after', at(50, 90), true);
  expect(corner.before).toEqual(at(30, 50));
  expect(isSmooth(corner)).toBe(false);
  expect(pulled(corner, 'after', at(90, 90)).before).toEqual(at(30, 50));
  expect(smoothKnot(at(1, 1), at(1, 1))).toEqual({ at: at(1, 1) });
});
test('a corner becomes round and a corner again, and two points are the least', () => {
  const round = turnedKnot(CORNERS, 1);
  expect(isSmooth(round.knots[1] ?? { at: at(0, 0) })).toBe(true);
  expect(turnedKnot(round, 1)).toEqual(CORNERS);
  expect(withoutKnot(CORNERS, 0)?.knots).toHaveLength(2);
  expect(withoutKnot(ARCH, 0)).toBeUndefined();
});
test('an outline becomes points, unless it is drawn in several strokes', () => {
  const round = wayOfPath(ellipse(0, 0, 100, 60));
  expect(round?.closed).toBe(true);
  expect(round?.knots).toHaveLength(4);
  expect(round?.knots.every(isSmooth)).toBe(true);
  expect(pathText(pathOfWay(round ?? ARCH))).toBe(pathText(ellipse(0, 0, 100, 60)));
  expect(wayOfPath(pathOfWay(CORNERS))).toEqual(CORNERS);
  expect(wayOfPath([jump(0, 0), line(1, 1), jump(5, 5), line(6, 6)])).toBeUndefined();
});

test('a form with a hole: each ring goes around by itself, and goes with its last points', () => {
  const box = (x: number, side: number) =>
    [at(x, x), at(x + side, x), at(x + side, x + side), at(x, x + side)].map((point) => ({
      at: point,
    }));
  const way: Way = { knots: [...box(0, 100), ...box(20, 30)], closed: true, starts: [4] };
  expect(pathText(pathOfWay(way))).toBe('M0 0L100 0L100 100L0 100ZM20 20L50 20L50 50L20 50Z');
  const more = dividedWay(way, 3);
  expect(more.starts).toEqual([5]);
  expect(more.knots[4]?.at).toEqual(at(0, 50));
  expect(dividedWay(way, 7).knots[8]?.at).toEqual(at(20, 35));
  const without = (from: Way | undefined, index: number): Way | undefined =>
    from && withoutKnot(from, index);
  const less = [4, 4].reduce(without, way);
  expect(less?.knots).toHaveLength(6);
  expect(less && withoutKnot(less, 4)).toEqual({ knots: box(0, 100), closed: true });
  // Without the outer ring the other one is the first
  const inner = [0, 0, 0].reduce(without, way);
  expect(inner).toEqual({ knots: box(20, 30), closed: true });
});
