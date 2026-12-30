/** What holds for every line around a shape and for all corners, whatever is asked for. */
import { describe, expect, test } from 'bun:test';

import { assert, constantFrom, double, option, property, record, tuple } from 'fast-check';

import { borderReach, soundBorder, type Border } from '../src/border';
import type { Color } from '../src/brands';
import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { boundsWithTexts } from '../src/draw/textBounds';
import { cssOfShape } from '../src/editor/css';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, newPage, type Diagram, type Look, type Page, type Shape } from '../src/model';
import { withRadii } from '../src/shapes/corners';
import { CORNER_SMOOTH } from '../src/shapes/form';
import { closed, flattened, rounded } from '../src/shapes/path';
import { NO_STYLES } from '../src/style';
import { thingId } from './ids';

const BOX = { x: 0, y: 0, width: 200, height: 100 };
const page = newPage('One');
const shaped = (look: Partial<Look>, kind = 'rectangle'): Shape => {
  const made = newShape(kind, thingId(page.things[0]?.id ?? ''), BOX);
  return { ...made, id: thingId('a'), look: { ...made.look, stroke: '#3a5a98', ...look } };
};
const pageOf = (shape: Shape): Page => ({ ...page, things: [...page.things, shape] });
const diagramOf = (shape: Shape): Diagram => ({ ...newDiagram(), pages: [pageOf(shape)] });
const cssOf = (shape: Shape): string => {
  const scene = sceneOf(pageOf(shape), { measure: guessed, live: false });
  const placed = scene.placed.get(thingId('a'));
  if (placed === undefined) throw new Error('not placed');
  return cssOfShape(placed, { family: scene.family, styles: NO_STYLES });
};

const size = double({ min: 0, max: 300, noNaN: true });
const sides = record({ top: size, right: size, bottom: size, left: size });
const borders = record({
  place: option(constantFrom('inside', 'outside'), { nil: undefined }),
  cap: option(constantFrom('round', 'square'), { nil: undefined }),
  join: option(constantFrom('miter', 'bevel'), { nil: undefined }),
  sides: option(sides, { nil: undefined }),
});

describe('any border', () => {
  test('is sound after one time, and nothing where all of it is as usual', () => {
    void assert(
      property(borders, (border) => {
        const sound = soundBorder(border);
        expect(soundBorder(sound)).toEqual(sound);
      }),
    );
    expect(soundBorder({})).toBeUndefined();
    expect(soundBorder({ place: undefined, sides: undefined })).toBeUndefined();
    expect(soundBorder({ sides: { top: -5, right: 0, bottom: 1e9, left: 2 } })).toEqual({
      sides: { top: 0, right: 0, bottom: 1000, left: 2 },
    });
  });
  test('is drawn without a number that is none, on every form', () => {
    const forms = constantFrom('rectangle', 'ellipse', 'rhombus', 'cylinder', 'actor');
    void assert(
      property(borders, forms, size, constantFrom([], [4, 2]), (border, kind, wide, dash) => {
        const svg = drawSvg(diagramOf(shaped({ border, strokeWidth: wide, dash }, kind)));
        expect(svg).not.toMatch(/NaN|Infinity|undefined/u);
      }),
      { numRuns: 60 },
    );
  });
  test('stays within the picture', () => {
    void assert(
      property(sides, constantFrom('inside', 'outside', undefined), (wide, place) => {
        const shape = shaped({ border: { place, sides: wide } });
        const bounds = boundsWithTexts(
          sceneOf(pageOf(shape), { measure: guessed, live: false }),
          guessed,
        );
        const reach = { inside: 0, outside: 1, center: 0.5 }[place ?? 'center'];
        expect(bounds?.x ?? 0).toBeLessThanOrEqual(-wide.left * reach + 0.01);
        expect(bounds?.y ?? 0).toBeLessThanOrEqual(-wide.top * reach + 0.01);
      }),
      { numRuns: 60 },
    );
  });
});

test('how far a line lies outside of the edge', () => {
  const reach = (border: Border | undefined, stroke: Color | undefined = '#000000'): number =>
    borderReach({ border, stroke, strokeWidth: 8 });
  const own = { top: 1, right: 2, bottom: 6, left: 0 };
  expect(reach({ place: 'outside' })).toBe(8);
  expect(reach({ place: 'inside', sides: own })).toBe(0);
  expect(reach({ place: 'outside', sides: own })).toBe(6);
  expect(reach({ sides: own })).toBe(3);
  expect(reach(undefined)).toBe(0);
  expect(borderReach({ border: { place: 'outside' }, stroke: undefined, strokeWidth: 8 })).toBe(0);
});

describe('any corners', () => {
  const radius = double({ min: 0, max: 500, noNaN: true });
  const radii = tuple(radius, radius, radius, radius);
  const smooth = double({ min: 0, max: 1, noNaN: true });
  const box = closed([0, 0], [200, 0], [200, 100], [0, 100]);
  test('stay within the box, however large the radius is', () => {
    void assert(
      property(radii, smooth, (all, even) => {
        flattened(rounded(box, all, even)).forEach(({ x, y }) => {
          expect(x).toBeWithin(-0.01, 200.01);
          expect(y).toBeWithin(-0.01, 100.01);
        });
      }),
    );
  });
  test('without a radius are the corners of the form', () => {
    const points = flattened(rounded(box, [0, 0, 0, 0], 1));
    expect(points).toContainEqual({ x: 0, y: 0 });
    expect(points).toContainEqual({ x: 200, y: 100 });
  });
  test('start to bend earlier when they are smooth', () => {
    const first = (even: number): number =>
      Math.min(
        ...flattened(rounded(box, 20, even))
          .filter(({ y }) => y === 0)
          .map(({ x }) => x),
      );
    expect(first(0)).toBeCloseTo(20);
    expect(first(1)).toBeGreaterThan(first(0));
  });
  test('are kept in both kinds of files', async () => {
    const [own] = withRadii(
      pageOf(shaped({ rounded: true })),
      ['a'],
      [30, 0, 12.5, 4],
    ).things.slice(-1);
    const shape = { ...(own as Shape), params: { ...(own as Shape).params, [CORNER_SMOOTH]: 0.4 } };
    const drawn = drawSvg(diagramOf(shape));
    const read = await Promise.all(
      (['json', 'drawio'] as const).map((format) =>
        readDiagram(writeDiagram(diagramOf(shape), format)),
      ),
    );
    read.forEach((diagram) => {
      expect(drawSvg(diagram)).toBe(drawn);
    });
  });
});

describe('the CSS', () => {
  const thick = { strokeWidth: 3 };
  test('has a line outside as an outline, and one inside as a border', () => {
    expect(cssOf(shaped({ ...thick, border: { place: 'outside' } }))).toContain(
      'outline: 3px solid #3a5a98',
    );
    expect(cssOf(shaped({ ...thick, border: { place: 'inside' } }))).toContain(
      'border: 3px solid #3a5a98',
    );
  });
  test('has a width for each side, and a radius for each corner', () => {
    const wide = { top: 0, right: 1, bottom: 4, left: 1 };
    const css = cssOf(shaped({ ...thick, border: { sides: wide } }));
    expect(css).toContain('border-width: 0 1px 4px 1px');
    const [own] = withRadii(pageOf(shaped({ rounded: true })), ['a'], [8, 8, 0, 0]).things.slice(
      -1,
    );
    expect(cssOf(own as Shape)).toContain('border-radius: 8px 8px 0 0');
  });
  test('says nothing of a line where there is none', () => {
    const css = cssOf(shaped({ stroke: undefined, border: { place: 'outside' } }));
    expect(css).not.toMatch(/^(?:border|outline)/mu);
  });
});
