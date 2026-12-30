/**
 * The forms of the diagram editor, every one of them in any size and with any numbers.
 *
 *   - What is drawn of a form stays in the box of the shape, whatever numbers a file has for it.
 *   - It is as large as the box: a line, a frame or a guide that goes by the box would otherwise stand beside it.
 *   - A line to the middle ends on the edge of the form. For four forms that edge is known from school.
 *   - A form that takes the place of another looks the same after it is saved and opened again.
 */
import { expect } from 'bun:test';

import { array, boolean, constantFrom, dictionary, double, integer, record } from 'fast-check';

import { NO_THING } from '../../packages/core/src/brands';
import type { Point } from '../../packages/core/src/canvas/geometry';
import { BPMN_SHAPES } from '../../packages/core/src/editor/bpmnShapes';
import { isForm, reformed } from '../../packages/core/src/editor/kinds';
import { MORE_SHAPES } from '../../packages/core/src/editor/moreShapes';
import { freshShape, sizeOf } from '../../packages/core/src/editor/newShapes';
import { newShape } from '../../packages/core/src/file/fresh';
import { PARAMS } from '../../packages/core/src/file/names';
import { readDiagram, writeDiagram } from '../../packages/core/src/file/open';
import { meets } from '../../packages/core/src/lines/edge';
import { newPage, richOf, type Diagram, type Shape } from '../../packages/core/src/model';
import type { Form, Params } from '../../packages/core/src/shapes/form';
import { FORMS } from '../../packages/core/src/shapes/forms';
import { flattened } from '../../packages/core/src/shapes/path';
import { thingId } from '../../packages/core/tests/ids';
import { oracle } from './oracle';

const ALL: readonly (readonly [string, Form])[] = Object.entries(FORMS);
type Sized = { width: number; height: number; params: Params };
const side = integer({ min: 40, max: 2000 });
const sized = record({
  width: side,
  height: side,
  params: dictionary(
    constantFrom(...PARAMS, 'fixedSize', 'onSide'),
    constantFrom(-5000, -30, -1, 0, 0.1, 0.5, 0.9, 1, 2, 10, 50, 200, 5000),
    { maxKeys: 5 },
  ),
});

/** Everything of the form that can be seen, and the edge that lines go to. */
const pointsOf = (form: Form, { width, height, params }: Sized): Point[] =>
  [
    form.outline(width, height, params),
    form.edge?.(width, height, params) ?? [],
    ...(form.on?.(width, height, params) ?? []).map(({ path }) => path),
  ].flatMap(flattened);
/** How far the points go over each side of the box, as parts of it. Less than nothing is how far they stay from it. */
function over(points: readonly Point[], { width, height }: Sized): Record<string, number> {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return {
    left: -Math.min(...xs) / width,
    top: -Math.min(...ys) / height,
    right: Math.max(...xs) / width - 1,
    bottom: Math.max(...ys) / height - 1,
  };
}
/** A wave goes over its edge by a little, as in the clouds. */
const LITTLE = 0.02;

oracle<Sized>({
  law: 'a form is drawn in its box, and so is its text, whatever numbers a file has',
  authority: 'packages/core/src/shapes/form.ts "What is filled, and its edge, which lines end at"',
  inputs: sized,
  edges: [{ width: 60, height: 300, params: { size: -30 } }],
  async check(size) {
    const wrong = ALL.filter(([, form]) => {
      const text = form.inside?.(size.width, size.height, size.params);
      const corners =
        text === undefined
          ? []
          : [text, { x: text.x + text.width, y: text.y + text.height }].map(({ x, y }) => ({
              x,
              y,
            }));
      const points = [...pointsOf(form, size), ...corners];
      const isFinite = points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y));
      const isTurned = text !== undefined && (text.width < 0 || text.height < 0);
      return (
        !isFinite || isTurned || Object.values(over(points, size)).some((part) => part > LITTLE)
      );
    });
    expect(wrong.map(([name]) => name)).toEqual([]);
  },
});

oracle<Sized>({
  law: 'a form with the numbers of a new one is as large as its box',
  authority: 'decision: what stands around a shape, as its handles and guides do, goes by its box',
  inputs: record({ width: side, height: side, params: constantFrom({}) }),
  edges: [],
  async check(size) {
    const small = ALL.filter(
      // A rule is only a line in the middle of its box
      ([name, form]) =>
        name !== 'line' &&
        Object.values(over(pointsOf(form, size), size)).some((part) => part < -0.1),
    );
    expect(small.map(([name]) => name)).toEqual([]);
  },
});

/** How far out a point is, seen from the middle: 1 on the edge. Both parts go from -1 to 1 over the box. */
const EDGES = {
  rectangle: (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y)),
  ellipse: (x: number, y: number) => Math.hypot(x, y),
  rhombus: (x: number, y: number) => Math.abs(x) + Math.abs(y),
  // Upright on the left, and to a tip in the middle of the right
  triangle: (x: number, y: number) => Math.max(-x, x + 2 * Math.abs(y)),
} as const;
type Met = { name: keyof typeof EDGES; width: number; height: number; angle: number };
oracle<Met>({
  law: 'a line to the middle of a shape ends on its edge, on the way that it comes',
  authority: 'packages/core/src/shapes/form.ts "its edge, which lines end at"',
  inputs: record({
    name: constantFrom<Met['name']>('rectangle', 'ellipse', 'rhombus', 'triangle'),
    width: side,
    height: side,
    angle: double({ min: 0, max: 2 * Math.PI, noNaN: true }),
  }),
  edges: [],
  async check({ name, width, height, angle }) {
    const box = { x: 0, y: 0, width, height };
    const inner = { x: width / 2, y: height / 2 };
    const way = { x: Math.cos(angle), y: Math.sin(angle) };
    const far = { x: inner.x + way.x * 9000, y: inner.y + way.y * 9000 };
    const placed = { shape: newShape(name, thingId('l'), box), box, rotation: 0 };
    const met = meets(placed, far, inner);
    const from = { x: met.x - inner.x, y: met.y - inner.y };
    // An ellipse is met on its straight pieces, which lie a thousandth inside of it
    expect(EDGES[name](from.x / inner.x, from.y / inner.y)).toBeCloseTo(1, 2);
    expect(from.x * way.y - from.y * way.x).toBeCloseTo(0, 4);
    expect(from.x * way.x + from.y * way.y).toBeGreaterThan(0);
  },
});

const NAMES = [
  ...new Set([
    ...Object.keys(FORMS),
    ...Object.keys(MORE_SHAPES),
    ...Object.keys(BPMN_SHAPES),
    'roundedRectangle',
  ]),
].filter(isForm);
const drawingOf = (shape: Shape): Diagram => {
  const page = newPage('One');
  const things = [...page.things, { ...shape, parent: page.things[0]?.id }];
  return { pages: [{ ...page, things }], kept: undefined };
};
const shapesIn = (diagram: Diagram): Shape[] =>
  (diagram.pages[0]?.things ?? []).filter((thing) => thing.kind === 'shape');
const lookOf = ({ shape, params, look, textLook, box }: Shape) => ({
  shape,
  params,
  look,
  textLook,
  box,
});
oracle<{ names: string[]; wraps: boolean }>({
  law: 'a form that took the place of others is the same after it is saved and opened',
  authority: 'decision: a drawing that is saved and opened again looks as it did',
  inputs: record({
    names: array(constantFrom(...NAMES), { minLength: 2, maxLength: 4 }),
    wraps: boolean(),
  }),
  edges: [{ names: ['rectangle', 'cylinder'], wraps: false }],
  async check({ names, wraps }) {
    const [first = '', ...others] = names;
    const made = freshShape(first, NO_THING, { x: 0, y: 0, ...sizeOf(first) });
    const fresh = { ...made, text: richOf('Text'), textLook: { ...made.textLook, wraps } };
    // Opened from a file, so that there is a style to change
    const opened = await readDiagram(writeDiagram(drawingOf(fresh), 'drawio'));
    const [shape] = shapesIn(opened);
    if (shape === undefined) throw new Error('no shape');
    const now = others.reduce(reformed, shape);
    const page = opened.pages.map((one) => ({
      ...one,
      things: one.things.map((thing) => (thing.id === now.id ? now : thing)),
    }));
    const again = await readDiagram(writeDiagram({ ...opened, pages: page }, 'drawio'));
    expect(shapesIn(again).map(lookOf)).toEqual([lookOf(now)]);
  },
});
