/** Ways cut, joined, in dashes, and with fewer points. */
import { describe, expect, test } from 'bun:test';

import type { Point } from '../src/canvas/geometry';
import { dividedWay, pathOfWay, wayOfPath, type Way } from '../src/shapes/knots';
import { nearest, pointOf } from '../src/shapes/meeting';
import {
  curvesOf,
  cutWay,
  dashedWays,
  joinedWays,
  ringed,
  ringsOfWay,
  withoutKnots,
} from '../src/shapes/parting';
import { closed, ellipse, type Path } from '../src/shapes/path';
import { simplified } from '../src/shapes/simplifying';

const wayOf = (path: Path): Way => {
  const way = wayOfPath(path);
  if (way === undefined) throw new Error('no way');
  return way;
};
const open = (...ats: [number, number][]): Way => ({
  knots: ats.map(([x, y]) => ({ at: { x, y } })),
  closed: false,
});
const sorted = (all: readonly [number, number][]) =>
  all.toSorted(([a, b], [c, d]) => a - c || b - d);
const spots = (way: Way | undefined): [number, number][] =>
  (way?.knots ?? []).map(({ at }) => [Math.round(at.x * 100) / 100, Math.round(at.y * 100) / 100]);
const BOX = wayOf(closed([0, 0], [100, 0], [100, 60], [0, 60]));
const DISK = wayOf(ellipse(0, 0, 100, 100));
const ARCH: Way = {
  knots: [
    { at: { x: 0, y: 100 }, after: { x: 0, y: 40 } },
    { at: { x: 50, y: 0 }, before: { x: 20, y: 0 }, after: { x: 80, y: 0 } },
    { at: { x: 100, y: 100 }, before: { x: 100, y: 40 } },
  ],
  closed: false,
};
/** How far the farthest place of one way is from the other. */
const apart = (one: Way, other: Way): number => {
  const curves = curvesOf(other);
  const places = curvesOf(one).flatMap((curve) =>
    Array.from({ length: 21 }, (_, i) => pointOf(curve, i / 20)),
  );
  const away = (at: Point): number => Math.min(...curves.map((curve) => nearest(curve, at).away));
  return Math.max(...places.map(away));
};

describe('cutting', () => {
  test('a closed one opens there, and keeps its bends', () => {
    const [only, second] = cutWay(BOX, 1) ?? [];
    expect(second).toBeUndefined();
    expect(only?.closed).toBe(false);
    expect(spots(only)).toEqual([
      [100, 0],
      [100, 60],
      [0, 60],
      [0, 0],
      [100, 0],
    ]);
    const [round] = cutWay(DISK, 2) ?? [];
    if (round === undefined) throw new Error('not cut');
    expect([round.knots[0]?.before, round.knots.at(-1)?.after]).toEqual([undefined, undefined]);
    expect(Math.max(apart(round, DISK), apart(DISK, round))).toBeLessThan(1e-6);
  });
  test('an open one falls in two', () => {
    const [one, two] = cutWay(ARCH, 1) ?? [];
    expect([spots(one), spots(two)]).toEqual([
      [
        [0, 100],
        [50, 0],
      ],
      [
        [50, 0],
        [100, 100],
      ],
    ]);
    expect(one?.knots[1]).toEqual({ at: { x: 50, y: 0 }, before: { x: 20, y: 0 } });
    expect(two?.knots[0]).toEqual({ at: { x: 50, y: 0 }, after: { x: 80, y: 0 } });
  });
  test('not at an end, where there is no point, or in a form with a hole', () => {
    expect([cutWay(ARCH, 0), cutWay(ARCH, 2), cutWay(ARCH, 9)]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(cutWay({ ...BOX, starts: [2] }, 1)).toBeUndefined();
  });
});

describe('joining', () => {
  const [left, right] = cutWay(ARCH, 1) ?? [];
  const back = (way: Way): Way => ({
    closed: false,
    knots: way.knots
      .map(({ at, before, after }) => ({ at, before: after, after: before }))
      .toReversed(),
  });
  test('what was cut is as before, whichever way the parts go', () => {
    if (left === undefined || right === undefined) throw new Error('not cut');
    const pairs = [
      [left, right],
      [right, left],
      [back(left), right],
      [left, back(right)],
      [back(left), back(right)],
    ];
    pairs.forEach((pair) => {
      const whole = joinedWays(pair);
      if (whole === undefined) throw new Error('not joined');
      expect([whole.knots.length, whole.closed]).toEqual([3, false]);
      expect(Math.max(apart(whole, ARCH), apart(ARCH, whole))).toBeLessThan(1e-6);
    });
  });
  test('ends that lie apart are joined straight, the nearest first', () => {
    const whole = joinedWays([
      open([0, 0], [10, 0]),
      open([90, 0], [60, 0]),
      open([20, 0], [50, 0]),
    ]);
    expect(spots(whole).map(([x]) => x)).toEqual([0, 10, 20, 50, 60, 90]);
  });
  test('ends that meet close it', () => {
    const whole = joinedWays([open([0, 0], [50, 0]), open([0, 0], [25, 40], [50, 0])]);
    expect([whole?.closed, whole?.knots.length]).toEqual([true, 3]);
  });
  test('one alone stays, and none is none', () => {
    expect(joinedWays([ARCH])).toBe(ARCH);
    expect(joinedWays([])).toBeUndefined();
  });
});

describe('several points taken away', () => {
  test('of one ring, and of rings that go with them', () => {
    expect(spots(withoutKnots(BOX, [1, 3]))).toEqual([
      [0, 0],
      [100, 60],
    ]);
    const two = ringed([BOX, DISK]);
    if (two === undefined) throw new Error('no rings');
    expect(ringsOfWay(two).map(({ knots }) => knots.length)).toEqual([4, 4]);
    expect(withoutKnots(two, [0, 1, 2])).toEqual(DISK);
    expect(withoutKnots(two, [0, 5])?.starts).toEqual([3]);
    expect(withoutKnots(BOX, [0, 1, 2])).toBeUndefined();
    expect(withoutKnots(BOX, [])).toEqual(BOX);
  });
});

describe('dashes', () => {
  test('of a straight way, also around a corner', () => {
    const line = open([0, 0], [25, 0], [25, 30]);
    expect(dashedWays(line, [10, 5]).map(spots)).toEqual([
      [
        [0, 0],
        [10, 0],
      ],
      [
        [15, 0],
        [25, 0],
      ],
      [
        [25, 5],
        [25, 15],
      ],
      [
        [25, 20],
        [25, 30],
      ],
    ]);
    expect(dashedWays(line, [20, 5]).map(spots)[0]).toHaveLength(2);
    expect(dashedWays(line, [30, 5]).map(spots)[0]).toEqual([
      [0, 0],
      [25, 0],
      [25, 5],
    ]);
  });
  test('an odd number of lengths goes on with the gaps and dashes the other way around', () => {
    expect(dashedWays(open([0, 0], [30, 0]), [10]).map(spots)).toEqual([
      [
        [0, 0],
        [10, 0],
      ],
      [
        [20, 0],
        [30, 0],
      ],
    ]);
  });
  test('they lie on the curve, and are as long as said', () => {
    const parts = dashedWays(DISK, [20, 10]);
    expect(parts).toHaveLength(11);
    parts.forEach((part) => {
      expect(apart(part, DISK)).toBeLessThan(1e-3);
    });
    const [first] = parts;
    const [from, to] = [first?.knots[0]?.at, first?.knots.at(-1)?.at];
    if (from === undefined || to === undefined) throw new Error('no dash');
    // A chord of 20 along a circle of 50
    expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeCloseTo(100 * Math.sin(0.2), 1);
  });
  test('without lengths it is whole', () => {
    expect(dashedWays(BOX, [])).toEqual([BOX]);
    expect(dashedWays(BOX, [0, 0])).toEqual([BOX]);
  });
});

describe('fewer points', () => {
  const finer = (way: Way, times: number): Way =>
    Array.from({ length: times }).reduce<Way>(
      (all) => all.knots.reduceRight<Way>((next, _, i) => dividedWay(next, i), all),
      way,
    );
  test.each([
    ['a box', BOX, 4],
    ['a disk', DISK, 4],
    ['an arch', ARCH, 5],
  ] as const)('%s with many points on its edge has only a few again', (_, way, most) => {
    const many = finer(way, 3);
    expect(many.knots.length).toBeGreaterThan(15);
    const less = simplified(many, 0.5);
    expect(less.knots.length).toBeLessThanOrEqual(most);
    expect(less.closed).toBe(way.closed);
    expect(Math.max(apart(less, way), apart(way, less))).toBeLessThan(0.8);
  });
  test('corners stay corners', () => {
    const hexagon = wayOf(closed([50, 0], [100, 25], [100, 75], [50, 100], [0, 75], [0, 25]));
    const less = simplified(finer(hexagon, 2), 1);
    expect(sorted(spots(less))).toEqual(sorted(spots(hexagon)));
    expect(
      less.knots.every(({ before, after }) => before === undefined && after === undefined),
    ).toBe(true);
  });
  test('a shaky line becomes a smooth one', () => {
    const shaky = open(
      ...Array.from({ length: 81 }, (_, i): [number, number] => [
        i * 4,
        60 * Math.sin(i / 12) + (i % 2 === 0 ? 0.4 : -0.4),
      ]),
    );
    const less = simplified(shaky, 1.5);
    expect(less.knots.length).toBeLessThan(10);
    expect(Math.max(apart(less, shaky), apart(shaky, less))).toBeLessThan(2.5);
    expect([spots(less)[0], spots(less).at(-1)]).toEqual([
      spots(shaky)[0] ?? [0, 0],
      spots(shaky).at(-1) ?? [0, 0],
    ]);
  });
  test('it never has more, and each ring stays', () => {
    const two = ringed([finer(BOX, 2), DISK]);
    if (two === undefined) throw new Error('no rings');
    const less = simplified(two, 0.5);
    expect(less.starts).toEqual([4]);
    expect(less.knots).toHaveLength(8);
    expect(simplified(BOX, 5)).toEqual(BOX);
    const line = open([0, 0], [10, 10]);
    expect(simplified(line, 1)).toEqual(line);
    expect(pathOfWay(simplified(ARCH, 0.01))).toEqual(pathOfWay(ARCH));
  });
});
