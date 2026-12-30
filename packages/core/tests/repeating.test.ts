/** Shapes that are drawn again and again: on the page, in pictures and files, and as shapes of their own. */
import { describe, expect, test } from 'bun:test';

import { boundsOfAll, sceneOf, seenBounds, type Scene } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withRepeat } from '../src/editor/repeating';
import { scaledWhole } from '../src/editor/scaling';
import { reachOf } from '../src/editor/sight';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram, Page, Shape } from '../src/model';
import { againOf, soundRepeat, type Repeat } from '../src/repeat';
import { thingId } from './ids';
import { pageOf, shape } from './playSamples';

const at = (id: string, x: number, y: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), 0, { box: { x, y, width: 40, height: 20 }, ...more });
const options = { measure: guessed, live: true };
const drawn = (...things: Parameters<typeof pageOf>): Scene => sceneOf(pageOf(...things), options);
const ROWS: Repeat = { how: 'rows', across: 3, down: 2, gapX: 10, gapY: 5 };
const RING: Repeat = { how: 'ring', count: 4, radius: 100 };
const rounded = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value), (_, one: unknown) =>
    typeof one === 'number' ? Math.round(one * 100) / 100 + 0 : one,
  );
const shapesOf = ({ things }: Page): Shape[] => things.filter((thing) => thing.kind === 'shape');
const placesOf = (page: Page): unknown =>
  rounded(shapesOf(page).map(({ box, rotation }) => [box.x, box.y, box.width, rotation]));

describe('a repeat', () => {
  test('stays within limits, and is nothing for one alone', () => {
    expect(soundRepeat({ ...ROWS, across: 1, down: 1 })).toBeUndefined();
    expect(soundRepeat({ ...RING, count: 1 })).toBeUndefined();
    expect(soundRepeat({ ...RING, count: 1e9 })).toMatchObject({ count: 100 });
    expect(soundRepeat({ ...ROWS, across: 100, down: 100 })).toMatchObject({
      across: 100,
      down: 10,
    });
    expect(soundRepeat({ ...ROWS, turn: 0, size: 1 })).toEqual(ROWS);
  });
  test('goes on in rows, each turned and larger than the one before', () => {
    const all = againOf({ ...ROWS, turn: 100, size: 2 }, { x: 0, y: 0, width: 40, height: 20 });
    expect(all.map(({ by }) => [by.x, by.y])).toEqual([
      [50, 0],
      [100, 0],
      [0, 25],
      [50, 25],
      [100, 25],
    ]);
    expect(all.map(({ turn }) => turn)).toEqual([100, 200, 300, 40, 140]);
    expect(all.map(({ size }) => size)).toEqual([2, 4, 8, 16, 32]);
  });
});

const diagram = (repeats: Repeat): Diagram => ({
  pages: [pageOf(at('a', 0, 0, { repeats }))],
  kept: undefined,
});

describe('what is drawn', () => {
  test('has all of them under the one shape, and room for them', () => {
    const scene = drawn(at('a', 0, 0, { repeats: ROWS }), at('b', 0, 200));
    const mark = scene.markOf(thingId('a'));
    expect(mark?.children).toHaveLength(6);
    expect(seenBounds(scene, thingId('a'))).toEqual({ x: 0, y: 0, width: 140, height: 45 });
    expect(boundsOfAll(scene)).toEqual({ x: 0, y: 0, width: 140, height: 220 });
    const reach = reachOf(scene, thingId('a'));
    expect((reach?.x ?? 0) + (reach?.width ?? 0)).toBeGreaterThanOrEqual(140);
    expect(scene.markOf(thingId('b'))?.children).not.toHaveLength(6);
  });
  test('stands around a middle in a ring, turned or upright', () => {
    const turned = drawn(at('a', 80, 0, { repeats: RING }));
    expect(rounded(seenBounds(turned, thingId('a')))).toEqual({
      x: -10,
      y: 0,
      width: 220,
      height: 220,
    });
    const upright = drawn(at('a', 80, 0, { repeats: { ...RING, upright: true } }));
    expect(rounded(seenBounds(upright, thingId('a')))).toEqual({
      x: -20,
      y: 0,
      width: 240,
      height: 220,
    });
  });
  test('takes along what lies in it, and repeats of that', () => {
    const scene = drawn(
      at('home', 0, 0, {
        container: true,
        box: { x: 0, y: 0, width: 100, height: 100 },
        repeats: { ...ROWS, down: 1 },
      }),
      at('in', 0, 0, { parent: thingId('home'), repeats: { ...ROWS, across: 2, down: 1 } }),
    );
    expect(seenBounds(scene, thingId('in'))).toEqual({ x: 0, y: 0, width: 310, height: 20 });
  });
  test('is cut by its frame, and a frame that repeats cuts what is in each', () => {
    const frame = {
      container: true,
      clips: true as const,
      box: { x: 0, y: 0, width: 100, height: 100 },
    };
    const inside = at('in', 80, 0, { parent: thingId('home') });
    const one = drawn(at('home', 0, 0, frame), {
      ...inside,
      box: { ...inside.box, x: 0 },
      repeats: ROWS,
    });
    expect(seenBounds(one, thingId('in'))).toEqual({ x: 0, y: 0, width: 100, height: 45 });
    const two = drawn(
      at('home', 0, 0, { ...frame, repeats: { ...ROWS, across: 2, down: 1 } }),
      inside,
    );
    expect(seenBounds(two, thingId('in'))).toEqual({ x: 80, y: 0, width: 130, height: 20 });
  });
  test('changes with the first one', () => {
    const editor = createEditor(
      {
        pages: [pageOf(at('a', 0, 0), at('b', 0, 200), at('c', 0, 300))],
        kept: undefined,
      },
      { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
    );
    const count = (): number => editor.scene().markOf(thingId('a'))?.children.length ?? 0;
    const before = count();
    editor.edit((page) => withRepeat(page, ['a'], ROWS));
    expect(count()).toBe(6);
    editor.edit((page) => withRepeat(page, ['a'], { ...ROWS, across: 4 }));
    expect(count()).toBe(8);
    editor.edit((page) => withRepeat(page, ['a'], undefined));
    expect(count()).toBe(before);
  });
  test('is in a picture', () => {
    const svg = drawSvg(diagram({ ...ROWS, turn: 10 }), {
      measure: guessed,
    });
    expect(svg).toContain('rotate(50 20 10)');
    // Each of the others only names the first one
    expect(svg.match(/<use /gu)).toHaveLength(5);
    expect(svg).not.toContain('data-thing');
  });
});

describe('a file', () => {
  const all: readonly Repeat[] = [
    ROWS,
    RING,
    { ...ROWS, turn: 15, size: 0.9 },
    { ...RING, upright: true },
  ];
  test.each(['drawio', 'json'] as const)('of the form %s keeps it', async (format) => {
    const back = await Promise.all(
      all.map(async (repeats) => {
        const { pages } = await readDiagram(writeDiagram(diagram(repeats), format));
        return pages.flatMap(shapesOf).map((one) => one.repeats);
      }),
    );
    expect(back).toEqual(all.map((one) => [one]));
  });
});

describe('shapes of their own', () => {
  const begun = (...things: Parameters<typeof pageOf>) => {
    const editor = createEditor(
      { pages: [pageOf(...things)], kept: undefined },
      { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
    );
    editor.select([thingId('a')]);
    return {
      editor,
      commands: createCommands(editor, {
        screen: () => ({ width: 800, height: 600 }),
        newText: () => '',
        visit: () => undefined,
      }),
    };
  };
  test('stand where they were drawn', () => {
    const { editor, commands } = begun(
      at('a', 0, 0, { repeats: { ...ROWS, down: 1, turn: 30, size: 0.5 } }),
    );
    expect(commands.hasRepeat()).toBe(true);
    commands.endRepeat();
    expect(placesOf(editor.page())).toEqual([
      [0, 0, 40, 0],
      [60, 5, 20, 30],
      [115, 7.5, 10, 60],
    ]);
    expect(commands.hasRepeat()).toBe(false);
    expect(editor.selection()).toHaveLength(3);
    editor.undo();
    expect(shapesOf(editor.page())).toHaveLength(1);
  });
  test('take along what lies in them, and stay in their frame', () => {
    const { editor, commands } = begun(
      at('home', 500, 0, { container: true }),
      at('a', 80, 0, { parent: thingId('home'), container: true, repeats: RING }),
      at('in', 5, 5, { parent: thingId('a') }),
    );
    commands.endRepeat();
    const shapes = shapesOf(editor.page());
    expect(shapes).toHaveLength(9);
    expect(shapes.filter(({ parent }) => parent === 'home')).toHaveLength(4);
    expect(boundsOfAll(editor.scene())).toEqual(
      boundsOfAll(
        drawn(at('home', 500, 0, { container: true }), at('a', 580, 0, { repeats: RING })),
      ),
    );
  });
});

test('the gaps grow with what is scaled', () => {
  const page = pageOf(at('a', 0, 0, { repeats: ROWS }));
  const from = { x: 0, y: 0, width: 40, height: 20 };
  const to = { ...from, width: 80, height: 40 };
  const [shape_] = shapesOf(
    scaledWhole(page, sceneOf(page, options), [thingId('a')], { from, to }),
  );
  expect(shape_?.repeats).toEqual({ ...ROWS, gapX: 20, gapY: 10 });
});
