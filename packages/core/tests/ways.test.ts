/** Forms that go by points, on a page and in both kinds of files. */
import { describe, expect, test } from 'bun:test';

import { distance } from '../src/canvas/geometry';
import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { drawnShape, outlineOnSheet, reshaped, wayOnSheet } from '../src/editor/ways';
import { readDiagram } from '../src/file/open';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import type { Diagram, Shape } from '../src/model';
import type { Way } from '../src/shapes/knots';
import type { Placed } from '../src/shapes/place';
import { thingId } from './ids';
import { drawing, made } from './stackSamples';

const LEAF: Way = {
  closed: true,
  knots: [
    { at: { x: 100, y: 100 }, after: { x: 140, y: 60 } },
    { at: { x: 200, y: 100 }, before: { x: 180, y: 40 }, after: { x: 220, y: 160 } },
    { at: { x: 160, y: 180 } },
  ],
};
const shapeIn = ({ pages }: Diagram, id: string): Shape => {
  const found = pages[0]?.things.find((thing) => thing.id === id);
  if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
  return found;
};
const withLeaf = (change: Partial<Shape> = {}): Diagram =>
  drawing([{ ...drawnShape(LEAF, thingId('layer')), id: thingId('leaf'), ...change }]);
const placedIn = ({ pages: [page] }: Diagram, id: string): Placed => {
  const placed = page && sceneOf(page, { measure: () => 1, live: false }).placed.get(thingId(id));
  if (placed === undefined) throw new Error(`no ${id}`);
  return placed;
};
const near = (way: Way | undefined, other: Way): void => {
  expect(way?.closed).toBe(other.closed);
  expect(way?.knots).toHaveLength(other.knots.length);
  other.knots.forEach((knot, i) => {
    (['at', 'before', 'after'] as const).forEach((name) => {
      const [a, b] = [way?.knots[i]?.[name], knot[name]];
      if (a === undefined || b === undefined) expect(a).toBe(b);
      else expect(distance(a, b)).toBeLessThan(0.01);
    });
  });
};

test('the points are where they were drawn, and stay there while one of them moves', () => {
  near(wayOnSheet(placedIn(withLeaf(), 'leaf')), LEAF);
  const moved: Way = {
    ...LEAF,
    knots: LEAF.knots.map((knot, i) => (i === 2 ? { at: { x: 90, y: 260 } } : knot)),
  };
  const looks: Partial<Shape>[] = [
    {},
    { rotation: 30 },
    { rotation: 200, flipX: true },
    { params: { turns: 1 }, flipY: true },
  ];
  looks.forEach((look) => {
    const placed = placedIn(withLeaf(look), 'leaf');
    const before = wayOnSheet(placed);
    const [page] = withLeaf(look).pages;
    if (before === undefined || page === undefined) throw new Error('no way');
    const next = { ...withLeaf(look), pages: [reshaped(page, placed, moved)] };
    near(wayOnSheet(placedIn(next, 'leaf')), moved);
  });
});

test('the outline of another shape is where that is, turned as it is', () => {
  const box = drawing([made(thingId('box'), [80, 40], { parent: thingId('layer'), rotation: 90 })]);
  const { box: at } = placedIn(box, 'box');
  const way = outlineOnSheet(placedIn(box, 'box'));
  expect(way?.knots).toHaveLength(4);
  expect(way?.knots[0]?.at.x).toBeCloseTo(at.x + 60);
  expect(way?.knots[0]?.at.y).toBeCloseTo(at.y - 20);
  const many = drawing([
    made(thingId('box'), [80, 40], { parent: thingId('layer'), shape: 'cylinder' }),
  ]);
  expect(outlineOnSheet(placedIn(many, 'box'))).toBeUndefined();
});

test('a filled one has a shadow of its own form', () => {
  const { look } = shapeIn(withLeaf(), 'leaf');
  const shadows = (change: Partial<Shape['look']>): number =>
    drawSvg(withLeaf({ look: { ...look, shadow: true, ...change } })).split('translate(2 3)')
      .length - 1;
  expect([shadows({}), shadows({ fill: undefined })]).toEqual([1, 0]);
});

describe('in a file', () => {
  test('our own form has the points to read, and not the outline that they make', async () => {
    const text = writeOwn(withLeaf());
    expect(text).toContain('"way"');
    expect(text).not.toContain('stencil(');
    const leaf = shapeIn(await readDiagram(text), 'leaf');
    expect(leaf.way).toEqual(shapeIn(withLeaf(), 'leaf').way);
    expect(leaf.shape).toBe(shapeIn(withLeaf(), 'leaf').shape);
  });
  test('a form without two points is refused', async () => {
    const text = writeOwn(withLeaf()).replace(/"knots":\s*\[[^]*?\]\s*\}\s*\]/u, '"knots": []');
    await expect(readDiagram(text)).rejects.toThrow('two points or more');
  });
  test('a `.drawio` file has the outline for other programs, and the points for us', async () => {
    const text = writeDrawio(withLeaf());
    expect(text).toContain('shape=stencil(');
    const back = await readDrawio(text);
    expect(shapeIn(back, 'leaf').way).toEqual(shapeIn(withLeaf(), 'leaf').way);
    expect(writeDrawio(back)).toBe(text);
  });
  test('an outline that was changed elsewhere counts, and damaged points do not', async () => {
    const other = shapeIn(
      drawing([
        {
          ...drawnShape({ ...LEAF, closed: false }, thingId('layer')),
          id: thingId('leaf'),
        },
      ]),
      'leaf',
    ).shape;
    const text = writeDrawio(withLeaf());
    const changed = await readDrawio(text.replace(shapeIn(withLeaf(), 'leaf').shape, other));
    expect(shapeIn(changed, 'leaf')).toMatchObject({ shape: other });
    expect(shapeIn(changed, 'leaf').way).toBeUndefined();
    await Promise.all(
      ['%', '{', '%7B%7D'].map(async (bad) => {
        const damaged = text.replace(/meguriWay=[^;"]*/u, `meguriWay=${bad}`);
        expect(shapeIn(await readDrawio(damaged), 'leaf').way).toBeUndefined();
      }),
    );
  });
});
