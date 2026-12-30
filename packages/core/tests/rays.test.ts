/** Polygons and stars with any number of corners: how they are drawn, and what files say about them. */
import { describe, expect, test } from 'bun:test';

import { assert, double, integer, property } from 'fast-check';

import { NO_THING } from '../src/brands';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Diagram, Shape } from '../src/model';
import { formOf } from '../src/shapes/forms';
import { flattened } from '../src/shapes/path';
import { raysOf, withRays } from '../src/shapes/rays';
import { cells, fileOf, vertex } from './samples';

const BOX = { x: 0, y: 0, width: 100, height: 80 };
const star = newShape('star', NO_THING, BOX);
const spotsOf = ({ shape, params }: Shape) => flattened(formOf(shape).outline(100, 80, params));
const shapeIn = ({ pages: [page] }: Diagram): Shape => {
  const found = page?.things.find(({ id }) => id === 's');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};

describe('the numbers', () => {
  test('a star has five corners, and changed it goes by its own numbers', () => {
    expect(raysOf(star)).toEqual({ corners: 5, inner: 0.382 });
    const seven = withRays(star, { corners: 7 });
    expect(seven.shape).toBe('polygon');
    expect(raysOf(seven)).toEqual({ corners: 7, inner: 0.382 });
  });
  test('said with the numbers it has already, a star looks the same', () => {
    const same = spotsOf(withRays(star, {}));
    spotsOf(star).forEach(({ x, y }, i) => {
      expect(same[i]?.x).toBeCloseTo(x);
      expect(same[i]?.y).toBeCloseTo(y);
    });
  });
  test('other forms have none, and stay as they are', () => {
    const box = newShape('rectangle', NO_THING, BOX);
    expect(raysOf(box)).toBeUndefined();
    expect(withRays(box, { corners: 8 })).toBe(box);
  });
  test('they keep within what can be drawn', () => {
    expect(raysOf(withRays(star, { corners: 1, inner: 0 }))).toEqual({ corners: 3, inner: 0.01 });
    expect(raysOf(withRays(star, { corners: 1e9, inner: 7 }))).toEqual({ corners: 60, inner: 1 });
    expect(raysOf(withRays(star, { corners: 6.4 }))?.corners).toBe(6);
  });
  test('any of them fill the box, and begin at the top', () => {
    void assert(
      property(
        integer({ min: 3, max: 60 }),
        double({ min: 0.01, max: 1, noNaN: true }),
        (corners, inner) => {
          const spots = spotsOf(withRays(star, { corners, inner }));
          const [xs, ys] = [spots.map(({ x }) => x), spots.map(({ y }) => y)];
          expect(Math.min(...xs)).toBeCloseTo(0);
          expect(Math.max(...xs)).toBeCloseTo(100);
          expect(Math.min(...ys)).toBeCloseTo(0);
          expect(Math.max(...ys)).toBeCloseTo(80);
          expect(spots[0]?.y).toBeCloseTo(0);
        },
      ),
    );
  });
});

describe('files', () => {
  const read = async (style: string): Promise<Diagram> =>
    readDrawio(fileOf(cells(vertex('s', '', style, 'width="100" height="80"'))));
  const withShape = (diagram: Diagram, change: (shape: Shape) => Shape): Diagram => ({
    ...diagram,
    pages: diagram.pages.map((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.id === 's' && thing.kind === 'shape' ? change(thing) : thing,
      ),
    })),
  });
  test('keep the numbers, with the points for diagrams.net beside them', async () => {
    const changed = withShape(await read('shape=mxgraph.basic.star;'), (shape) =>
      withRays(shape, { corners: 4, inner: 1 }),
    );
    const file = writeDiagram(changed, 'drawio');
    expect(file).toContain('shape=mxgraph.basic.polygon;');
    expect(file).toContain('polyCoords=[[0.5,0],[1,0.5],[0.5,1],[0,0.5]]');
    const again = shapeIn(await readDrawio(file));
    expect(again.shape).toBe('polygon');
    expect(raysOf(again)).toEqual({ corners: 4, inner: 1 });
    expect(raysOf(shapeIn(await readDiagram(writeDiagram(changed, 'json'))))).toEqual({
      corners: 4,
      inner: 1,
    });
  });
  test('the points follow when the numbers change again', async () => {
    const first = writeDiagram(
      withShape(await read('shape=mxgraph.basic.star;'), (shape) =>
        withRays(shape, { corners: 4, inner: 1 }),
      ),
      'drawio',
    );
    const second = withShape(await readDrawio(first), (shape) => withRays(shape, { corners: 3 }));
    expect(writeDiagram(second, 'drawio')).toContain('polyCoords=[[0.5,0],[1,1],[0,1]]');
  });
  test('points that somebody else drew stay in the file', async () => {
    const style = 'shape=mxgraph.basic.polygon;polyCoords=[[0,0],[1,0.2],[0.4,1]];';
    const theirs = await read(style);
    expect(raysOf(shapeIn(theirs))).toBeUndefined();
    const moved = withShape(theirs, (shape) => ({ ...shape, rotation: 10 }));
    expect(writeDiagram(moved, 'drawio')).toContain('polyCoords=[[0,0],[1,0.2],[0.4,1]]');
  });
});
