/** What the format panel makes of a form: its line, a larger one, one with fewer points, two of one and one of two. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { guessed } from '../src/draw/text';
import { carveCommands } from '../src/editor/carving';
import { createEditor } from '../src/editor/editor';
import { shapeCommands, shapedIn } from '../src/editor/shaping';
import { drawnShape } from '../src/editor/ways';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import type { Look, Shape, Thing } from '../src/model';
import type { Way } from '../src/shapes/knots';
import { thingId, thingIds } from './ids';
import { drawing, made } from './stackSamples';

const open = (...ats: [number, number][]): Way => ({
  knots: ats.map(([x, y]) => ({ at: { x, y } })),
  closed: false,
});
const box = (look: Partial<Look> = {}, change: Partial<Shape> = {}): Shape => {
  const shape = made(thingId('box'), [100, 60], {
    parent: thingId('layer'),
    ...change,
  });
  return { ...shape, look: { ...shape.look, ...look } };
};
const line = (id: ThingId, way: Way, change: Partial<Shape> = {}): Shape => ({
  ...drawnShape(way, thingId('layer')),
  id,
  ...change,
});
function opened(things: readonly Thing[], ...chosen: ThingId[]) {
  const editor = createEditor(drawing(things), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  editor.select(chosen.length === 0 ? things.slice(0, 1).map(({ id }) => id) : chosen);
  const shapes = (): Shape[] =>
    editor.page().things.flatMap((thing) => (thing.kind === 'shape' ? [thing] : []));
  const shape = (id: string): Shape => {
    const found = shapes().find((one) => one.id === id);
    if (found === undefined) throw new Error(`no ${id}`);
    return found;
  };
  const round = (value: number): number => Math.round(value * 100) / 100;
  const sizeOf = (id: string): number[] => {
    const { x, y, width, height } = shape(id).box;
    return [x, y, width, height].map(round);
  };
  return {
    editor,
    shapes,
    shape,
    sizeOf,
    carve: carveCommands(editor),
    points: shapeCommands(editor),
  };
}

describe('the line as a shape', () => {
  test('a filled one keeps its fill, and the form of its line comes before it', () => {
    const { editor, carve, shapes, shape, sizeOf } = opened([
      box({ stroke: '#ff0000', strokeWidth: 10, fill: '#00ff00' }),
      made(thingId('other'), [10, 10], { parent: thingId('layer') }),
    ]);
    const [x = 0, y = 0] = sizeOf('box');
    expect(carve.canFormLine()).toBe(true);
    carve.formLine();
    const [first, second, third] = shapes();
    expect([first?.id, third?.id]).toEqual(thingIds('box', 'other'));
    expect([shape('box').look.fill, shape('box').look.stroke]).toEqual(['#00ff00', undefined]);
    expect([second?.look.fill, second?.look.stroke]).toEqual(['#ff0000', undefined]);
    expect(editor.selection()).toEqual(thingIds(second?.id ?? ''));
    expect(sizeOf(second?.id ?? '')).toEqual([x - 5, y - 5, 110, 70]);
    expect(second?.way?.starts).toHaveLength(1);
    editor.undo();
    expect(shapes()).toHaveLength(2);
    expect(shape('box').look.stroke).toBe('#ff0000');
  });
  test('one that is only a line becomes that form', () => {
    const way = line(thingId('way'), open([0, 0], [100, 0]), {});
    const { carve, shapes, shape, sizeOf } = opened([
      {
        ...way,
        look: { ...way.look, stroke: '#123456', strokeWidth: 8, border: { cap: 'square' } },
      },
    ]);
    carve.formLine();
    expect(shapes()).toHaveLength(1);
    expect(sizeOf('way')).toEqual([-4, -4, 108, 8]);
    expect(shape('way').look).toMatchObject({
      fill: '#123456',
      stroke: undefined,
      border: undefined,
    });
    expect(shape('way').way?.closed).toBe(true);
  });
  test.each([
    ['inside', [0, 0]],
    ['outside', [-10, 20]],
  ] as const)('it lies %s of the edge where the line did', (place, [by, more]) => {
    const { carve, shapes, sizeOf } = opened([
      box({ stroke: '#000000', strokeWidth: 10, fill: '#ffffff', border: { place } }),
    ]);
    const [x = 0, y = 0, width = 0, height = 0] = sizeOf('box');
    carve.formLine();
    const form = shapes()[1]?.id ?? '';
    expect(sizeOf(form)).toEqual([x + by, y + by, width + more, height + more]);
  });
  test('each dash is a part of it, as long as the line is wide', () => {
    const way = line(thingId('way'), open([0, 0], [100, 0]), {});
    const { carve, shape, sizeOf } = opened([
      { ...way, look: { ...way.look, stroke: '#000000', strokeWidth: 4, dash: [5, 5] } },
    ]);
    carve.formLine();
    expect(shape('way').way?.starts).toEqual([4, 8]);
    expect(sizeOf('way')).toEqual([0, -2, 100, 4]);
  });
  test('it stays turned', () => {
    const { carve, shapes } = opened([
      box({ stroke: '#000000', strokeWidth: 10, fill: '#ffffff' }, { rotation: 30 }),
    ]);
    carve.formLine();
    const [first, second] = shapes();
    expect(second?.rotation).toBe(30);
    const middle = ({ box: { x, y, width, height } }: Shape): number[] =>
      [x + width / 2, y + height / 2].map((value) => Math.round(value * 100) / 100);
    if (first === undefined || second === undefined) throw new Error('no form');
    expect(middle(second)).toEqual(middle(first));
  });
  test('not without a line, for one with other widths on its sides, or for what is locked', () => {
    const sides = { top: 1, right: 2, bottom: 3, left: 4 };
    const samples = [
      box({ stroke: undefined }),
      box({ strokeWidth: 0 }),
      box({ border: { sides } }),
      box({}, { locked: true }),
    ];
    samples.forEach((shape) => {
      const { carve, editor } = opened([shape]);
      const before = editor.page();
      expect(carve.canFormLine()).toBe(false);
      carve.formLine();
      expect(editor.page()).toBe(before);
    });
  });
  test('it is read again from a file', async () => {
    const { carve, editor, shapes } = opened([box({ strokeWidth: 6, fill: '#ffffff' })]);
    carve.formLine();
    const again = await readDrawio(writeDrawio(editor.diagram()));
    const form = again.pages[0]?.things.find(({ id }) => id === shapes()[1]?.id);
    expect(form?.kind === 'shape' ? form.way : undefined).toEqual(shapes()[1]?.way);
  });
});

describe('larger and smaller', () => {
  test('by so much on each side, and with the corners of its line', () => {
    const { carve, sizeOf, shape } = opened([box({ border: { join: 'miter' } })]);
    const [x = 0, y = 0] = sizeOf('box');
    expect([carve.canGrow(), carve.grow(10)]).toEqual([true, true]);
    expect(sizeOf('box')).toEqual([x - 10, y - 10, 120, 80]);
    expect(shape('box').way?.knots).toHaveLength(4);
    expect(carve.grow(-20)).toBe(true);
    expect(sizeOf('box')).toEqual([x + 10, y + 10, 80, 40]);
  });
  test('it stays when nothing would be left', () => {
    const { carve, editor } = opened([box()]);
    const before = editor.page();
    expect(carve.grow(-30)).toBe(false);
    expect(editor.page()).toBe(before);
    expect(carve.grow(0)).toBe(true);
    expect(editor.page()).toBe(before);
  });
  test('an open one has no inside', () => {
    const { carve, editor } = opened([line(thingId('way'), open([0, 0], [50, 50]))]);
    const before = editor.page();
    expect([carve.canGrow(), carve.grow(5)]).toEqual([false, true]);
    expect(editor.page()).toBe(before);
  });
});

describe('fewer points', () => {
  test('those on a straight edge go, and it says when there are none', () => {
    const way = {
      ...open([0, 0], [50, 0], [100, 0], [100, 50], [100, 100], [0, 100]),
      closed: true,
    };
    const { carve, points, shape, sizeOf, editor } = opened([line(thingId('way'), way)]);
    points.shape();
    points.chooseKnot(5);
    expect(carve.simplify()).toBe(true);
    expect(shape('way').way?.knots).toHaveLength(4);
    expect(sizeOf('way')).toEqual([0, 0, 100, 100]);
    expect(shapedIn(editor)?.chosen).toEqual([]);
    expect(carve.simplify()).toBe(false);
  });
});

describe('cut and joined', () => {
  const ZIG = open([0, 0], [50, 40], [100, 0]);
  test('an open one becomes two that look the same, and joined it is one again', () => {
    const { carve, points, shapes, shape, editor } = opened([line(thingId('way'), ZIG)]);
    points.shape();
    expect([carve.canCut(0), carve.canCut(1), carve.canCut(2)]).toEqual([false, true, false]);
    carve.cutAt(1);
    const [first, second] = shapes();
    if (first === undefined || second === undefined) throw new Error('not cut');
    expect([first.box.width, second.box.width, second.box.x]).toEqual([50, 50, 50]);
    expect(second.look).toEqual(first.look);
    expect(carve.canJoin()).toBe(false);
    editor.select([second.id, first.id]);
    expect(carve.canJoin()).toBe(true);
    carve.joinWays();
    expect(shapes()).toHaveLength(1);
    expect(editor.selection()).toEqual(thingIds('way'));
    expect(shape('way').way).toEqual(line(thingId('way'), ZIG).way);
  });
  test('a closed one opens', () => {
    const { carve, points, shapes, shape } = opened([box()]);
    points.shape();
    carve.cutAt(2);
    expect(shapes()).toHaveLength(1);
    expect(shape('box').way?.closed).toBe(false);
    expect(shape('box').way?.knots).toHaveLength(5);
  });
  test('closed ones, and those with others among them, cannot be joined', () => {
    const things = [line(thingId('a'), ZIG), line(thingId('b'), ZIG), box()];
    expect(opened(things, thingId('a'), thingId('b')).carve.canJoin()).toBe(true);
    expect(opened(things, thingId('a'), thingId('b'), thingId('box')).carve.canJoin()).toBe(false);
    expect(opened(things, thingId('a')).carve.canJoin()).toBe(false);
  });
});

describe('several points', () => {
  test('they are chosen, move together and go together', () => {
    const { points, editor, shape, sizeOf } = opened([box()]);
    const [x = 0, y = 0] = sizeOf('box');
    points.shape();
    points.chooseKnot(1);
    points.chooseKnot(2, true);
    expect(shapedIn(editor)).toMatchObject({ knot: 2, chosen: [1, 2] });
    points.moveKnots({ x: 25, y: 0 });
    expect(sizeOf('box')).toEqual([x, y, 125, 60]);
    points.moveKnots({ x: 25, y: 0 });
    editor.undo();
    expect(sizeOf('box')).toEqual([x, y, 100, 60]);
    points.chooseKnots([0, 1]);
    points.chooseKnot(0, true);
    expect(shapedIn(editor)?.chosen).toEqual([1]);
    points.chooseKnot(3, true);
    points.removeKnots();
    expect(shape('box').way?.knots).toHaveLength(2);
    points.chooseKnots([0, 1]);
    points.removeKnots();
    expect(editor.page().things.some(({ id }) => id === 'box')).toBe(false);
  });
  test('without a chosen one nothing moves or goes', () => {
    const { points, editor } = opened([box()]);
    points.shape();
    const before = editor.page();
    points.moveKnots({ x: 5, y: 5 });
    points.removeKnots();
    expect(editor.page()).toBe(before);
  });
});
