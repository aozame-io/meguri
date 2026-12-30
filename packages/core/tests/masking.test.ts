/** Shapes that cut what stands in front of them: on the page, in pictures and files, and by the commands. */
import { describe, expect, test } from 'bun:test';

import { sceneOf, seenBounds, type Scene } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram, Page, Shape } from '../src/model';
import { scrolledScreen } from '../src/play/scrolling';
import { thingId, thingIds } from './ids';
import { pageOf, shape } from './playSamples';

const at = (id: string, x: number, y: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), 0, { box: { x, y, width: 100, height: 100 }, ...more });
const options = { measure: guessed, live: true };
const drawn = (...things: Parameters<typeof pageOf>): Scene => sceneOf(pageOf(...things), options);
const isCut = (scene: Scene, id: string): boolean =>
  scene.markOf(thingId(id))?.attrs['clip-path'] !== undefined;

describe('a mask', () => {
  test('cuts what stands in front of it in the same thing, and nothing else', () => {
    const scene = drawn(
      at('behind', 0, 0),
      at('mask', 20, 20, { masks: true }),
      at('one', 50, 50),
      at('two', 80, 0),
      at('home', 300, 0, { container: true }),
      at('inside', 0, 0, { parent: thingId('home') }),
    );
    expect(scene.markOf(thingId('mask'))).toBeUndefined();
    expect(isCut(scene, 'behind')).toBe(false);
    expect(['one', 'two', 'home', 'inside'].map((id) => isCut(scene, id))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(seenBounds(scene, thingId('one'))).toEqual({
      x: 50,
      y: 50,
      width: 70,
      height: 70,
    });
    expect(seenBounds(scene, thingId('home'))).toBeUndefined();
  });
  test('in a group it cuts nothing outside of it', () => {
    const scene = drawn(
      at('group', 0, 0, { shape: 'group' }),
      at('mask', 0, 0, { parent: thingId('group'), masks: true }),
      at('one', 50, 50, { parent: thingId('group') }),
      at('after', 50, 50),
    );
    expect([isCut(scene, 'one'), isCut(scene, 'after')]).toEqual([true, false]);
  });
  test('of two the nearest one behind a thing counts', () => {
    const scene = drawn(
      at('a', 0, 0, { masks: true }),
      at('one', 50, 0),
      at('b', 200, 0, { masks: true }),
      at('two', 250, 0),
    );
    expect(seenBounds(scene, thingId('one'))).toMatchObject({ x: 50, width: 50 });
    expect(seenBounds(scene, thingId('two'))).toMatchObject({ x: 250, width: 50 });
  });
  test('with nothing in front of it, or hidden, it is no mask', () => {
    expect(
      drawn(at('one', 0, 0), at('mask', 0, 0, { masks: true })).markOf(thingId('mask')),
    ).toBeDefined();
    const hidden = drawn(at('mask', 0, 0, { masks: true, hidden: true }), at('one', 0, 0));
    expect(isCut(hidden, 'one')).toBe(false);
  });
  test('in a frame that cuts, both count', () => {
    const scene = drawn(
      at('frame', 0, 0, { container: true, clips: true }),
      at('mask', 50, 50, { parent: thingId('frame'), masks: true }),
      at('one', 60, 40, { parent: thingId('frame') }),
    );
    expect(seenBounds(scene, thingId('one'))).toEqual({
      x: 60,
      y: 50,
      width: 40,
      height: 50,
    });
  });
  test('a step of an edit has what the whole page would have', () => {
    const things = [
      at('mask', 0, 0, { masks: true }),
      at('one', 50, 0),
      at('x', 900, 0),
      at('y', 900, 200),
    ];
    const [mask, ...others] = things;
    const before = drawn(...things);
    const page = pageOf({ ...at('mask', 40, 0, { masks: true }) }, ...others);
    const step = sceneOf({ ...page, id: before.page.id, name: before.page.name }, options, before);
    expect(seenBounds(step, thingId('one'))).toMatchObject({ x: 50, width: 90 });
    expect(step.markOf(thingId('one'))).toEqual(sceneOf(page, options).markOf(thingId('one')));
    const off = sceneOf(pageOf({ ...at('mask', 0, 0) }, ...others), options, before);
    expect(isCut(off, 'one')).toBe(false);
    expect(mask?.masks).toBe(true);
    // And the other way around, where nothing was cut before
    const on = sceneOf(page, options, off);
    expect(isCut(on, 'one')).toBe(true);
    expect(on.markOf(thingId('mask'))).toBeUndefined();
  });
  test('while a frame scrolls, it goes along with what it cuts', () => {
    const scene = drawn(
      at('phone', 0, 0, { container: true, clips: true, scrolls: 'down' }),
      at('mask', 0, 150, { parent: thingId('phone'), masks: true }),
      at('one', 0, 200, { parent: thingId('phone') }),
    );
    const still = scrolledScreen(scene, thingId('phone'), () => ({ x: 0, y: 0 }));
    expect(still.seenBox(thingId('one'))).toBeUndefined();
    const down = scrolledScreen(scene, thingId('phone'), () => ({ x: 0, y: 150 }));
    expect(down.seenBox(thingId('one'))).toEqual({ x: 0, y: 50, width: 100, height: 50 });
  });
  test('a picture goes only as far as is seen', () => {
    const page = pageOf(
      at('mask', 0, 0, { masks: true, text: [] }),
      at('one', 50, 50, { text: [] }),
    );
    const picture = drawSvg({ pages: [page], kept: undefined }, { margin: 0, measure: guessed });
    expect(picture).toContain('clip-path');
    expect(picture).toContain('viewBox="0 0 100 100"');
  });
});

test('files keep it', async () => {
  const diagram: Diagram = {
    pages: [pageOf(at('mask', 0, 0, { masks: true }), at('one', 50, 50))],
    kept: undefined,
  };
  const maskIn = ({ pages: [page] }: Diagram): boolean | undefined => {
    const found = page?.things.find(({ id }) => id === 'mask');
    return found?.kind === 'shape' ? found.masks : undefined;
  };
  const drawio = writeDiagram(diagram, 'drawio');
  expect(drawio).toContain('meguriMask=1');
  expect(maskIn(await readDiagram(drawio))).toBe(true);
  expect(maskIn(await readDiagram(writeDiagram(diagram, 'json')))).toBe(true);
});

describe('the commands', () => {
  function editing(page: Page, fixed = false) {
    const editor = createEditor(
      { pages: [page], kept: undefined },
      { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
    );
    if (fixed) editor.set({ fixed: true });
    const commands = createCommands(editor, {
      screen: () => ({ width: 800, height: 600 }),
      newText: () => 'Text',
      visit: () => undefined,
    });
    return { editor, commands };
  }
  test('the one furthest back cuts the others, in a group, and one step takes it back', () => {
    const { editor, commands } = editing(pageOf(at('a', 0, 0), at('b', 50, 50), at('c', 90, 0)));
    const before = editor.page();
    // In whatever order they were chosen
    editor.select(thingIds('c', 'b', 'a'));
    expect([commands.canMask(), commands.hasMask()]).toEqual([true, false]);
    commands.mask();
    const [group] = editor.chosen();
    expect(group).toMatchObject({ kind: 'shape', shape: 'group' });
    expect(editor.page().things.find(({ id }) => id === 'a')).toMatchObject({
      masks: true,
      parent: group?.id,
    });
    expect(['b', 'c'].map((id) => isCut(editor.scene(), id))).toEqual([true, true]);
    editor.undo();
    expect(editor.page().things).toEqual(before.things);
  });
  test('it ends for the chosen group, and for the mask itself', () => {
    const { editor, commands } = editing(pageOf(at('a', 0, 0), at('b', 50, 50)));
    editor.select(thingIds('a', 'b'));
    commands.mask();
    expect(commands.hasMask()).toBe(true);
    commands.unmask();
    expect(commands.hasMask()).toBe(false);
    expect(isCut(editor.scene(), 'b')).toBe(false);
    expect(editor.scene().markOf(thingId('a'))).toBeDefined();
    editor.undo();
    editor.select(thingIds('a'));
    commands.unmask();
    expect(isCut(editor.scene(), 'b')).toBe(false);
  });
  test.each([
    ['one alone', [at('a', 0, 0)]],
    ['a picture furthest back', [at('a', 0, 0, { shape: 'image' }), at('b', 50, 50)]],
    ['a text', [at('a', 0, 0, { shape: 'text' }), at('b', 50, 50)]],
    ['a frame', [at('a', 0, 0, { container: true }), at('b', 50, 50)]],
  ])('not for %s', (_, things) => {
    const { editor, commands } = editing(pageOf(...things));
    editor.select(things.map(({ id }) => id));
    expect(commands.canMask()).toBe(false);
    const before = editor.page();
    commands.mask();
    commands.unmask();
    expect(editor.page()).toBe(before);
  });
  test('nor where nothing may be changed', () => {
    const { editor, commands } = editing(pageOf(at('a', 0, 0), at('b', 50, 50)), true);
    editor.select(thingIds('a', 'b'));
    expect(commands.canMask()).toBe(false);
  });
});
