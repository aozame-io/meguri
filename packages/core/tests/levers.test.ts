/** What can be pulled on a form: that each does something, has the limits of its form, and stands where it is drawn. */
import { describe, expect, test } from 'bun:test';

import { newShape } from '../src/file/fresh';
import type { Shape } from '../src/model';
import { ARROW_FORMS } from '../src/shapes/arrowForms';
import { BASIC } from '../src/shapes/basicForms';
import { formOf, FORMS } from '../src/shapes/forms';
import { paramsOf } from '../src/shapes/lanes';
import { LEVER_NAMES } from '../src/shapes/lever';
import { leversOf, leverSpot, pulledTo } from '../src/shapes/levers';
import { pathText } from '../src/shapes/path';
import { thingId } from './ids';

const SIZE = { width: 200, height: 120 };
/** All under one id, so that two of them can be compared. */
const made = (shape: string, change: Partial<Shape> = {}): Shape => ({
  ...newShape(shape, thingId('1'), { x: 0, y: 0, ...SIZE }),
  id: thingId('one'),
  params: {},
  ...change,
});
const NAMES = [
  ...Object.keys(FORMS),
  ...Object.keys(ARROW_FORMS).map((name) => `mxgraph.arrows2.${name}`),
  ...Object.keys(BASIC).map((name) => `mxgraph.basic.${name}`),
];
const WITH = NAMES.flatMap((name) =>
  leversOf(made(name, { look: { ...made(name).look, rounded: false } }), made(name).box).map(
    (lever) => [name, lever.name, lever] as const,
  ),
);
/** All that is drawn of the form, as one text. */
const drawn = (shape: Shape): string => {
  const form = formOf(shape.shape);
  const sized = [SIZE.width, SIZE.height, paramsOf(shape)] as const;
  return [form.outline(...sized), ...(form.on?.(...sized) ?? []).map(({ path }) => path)]
    .map(pathText)
    .join(' ');
};

test('there are some for the forms that have numbers', () => {
  expect(WITH.length).toBeGreaterThan(50);
  expect(new Set(WITH.map(([, name]) => name)).size).toBe(LEVER_NAMES.length - 1);
});

describe.each(WITH)('%s: %s', (name, _, lever) => {
  test('begins where the form is without a number', () => {
    expect(drawn(pulledTo(made(name), lever, lever.value))).toBe(drawn(made(name)));
  });
  test('changes the form, and no more past its end', () => {
    const half = drawn(pulledTo(made(name), lever, lever.most / 2 + 1 / 64));
    const least = drawn(pulledTo(made(name), lever, 0));
    expect(half).not.toBe(least);
    expect(pulledTo(made(name), lever, lever.most * 9)).toEqual(
      pulledTo(made(name), lever, lever.most),
    );
    expect(pulledTo(made(name), lever, -5)).toEqual(pulledTo(made(name), lever, 0));
  });
  test('stands in the box at every number, and says afterwards what was pulled', () => {
    [0, lever.most / 3, lever.most].forEach((value) => {
      const { x, y } = leverSpot(lever, value);
      expect(x).toBeGreaterThanOrEqual(-0.001);
      expect(x).toBeLessThanOrEqual(SIZE.width + 0.001);
      expect(y).toBeGreaterThanOrEqual(-0.001);
      expect(y).toBeLessThanOrEqual(SIZE.height + 0.001);
      const pulled = pulledTo(made(name), lever, value);
      const again = leversOf(pulled, pulled.box).find((one) => one.name === lever.name);
      expect(again?.value).toBeCloseTo(value, 6);
    });
  });
});

describe('the corners', () => {
  const round = (shape: string, params = {}): Shape =>
    made(shape, { params, look: { ...made(shape).look, rounded: true } });
  test('have one while they are round, and it is a radius in pixels', () => {
    expect(leversOf(made('rectangle'), made('rectangle').box)).toEqual([]);
    const shape = round('rectangle');
    const [lever] = leversOf(shape, shape.box);
    expect(lever).toMatchObject({ name: 'arcSize', value: 18, most: 60, unit: 'px' });
    if (lever === undefined) throw new Error('no lever');
    const next = pulledTo(shape, lever, 25);
    expect(next.params).toEqual({ absoluteArcSize: 1, arcSize: 50 });
    expect(leversOf(next, next.box)[0]?.value).toBe(25);
  });
  test('have none when each has its own radius, or the form is not straight', () => {
    const own = round('rectangle', { meguriRadiusTopLeft: 4 });
    expect(leversOf(own, own.box)).toEqual([]);
    expect(leversOf(round('ellipse'), made('ellipse').box)).toEqual([]);
  });
});

test('nothing can be pulled on what is folded or has no size', () => {
  const lane = made('swimlane');
  expect(leversOf(lane, lane.box)).toHaveLength(1);
  expect(leversOf({ ...lane, collapsed: true }, lane.box)).toEqual([]);
  expect(leversOf(lane, { ...lane.box, width: 0 })).toEqual([]);
});
test('a title on the side is pulled to the right', () => {
  const lane = made('swimlane');
  const aside = { ...lane, textLook: { ...lane.textLook, sideways: true } };
  expect(leversOf(lane, lane.box)[0]?.way).toEqual({ x: 0, y: 1 });
  expect(leversOf(aside, lane.box)[0]?.way).toEqual({ x: 1, y: 0 });
});
test('a size in pixels and one as a part of the side are told apart', () => {
  const [part] = leversOf(made('hexagon'), made('hexagon').box);
  expect(part).toMatchObject({ unit: 'part', value: 0.25, most: 0.5 });
  const fixed = made('hexagon', { params: { fixedSize: 1 } });
  expect(leversOf(fixed, fixed.box)[0]).toMatchObject({ unit: 'px', value: 20, most: 100 });
});
