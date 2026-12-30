/** Paints that are made of another shape: on the page, in pictures and files, and by the commands. */
import { describe, expect, test } from 'bun:test';

import type { Mark } from '../src/canvas/marks';
import { sceneOf, type Scene } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { copyOf } from '../src/editor/copies';
import { createEditor } from '../src/editor/editor';
import { patched } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { LOOK } from '../src/look';
import type { Page, Shape } from '../src/model';
import { soundPaints, type Paint } from '../src/paint';
import { LAYER, thingId } from './ids';
import { pageOf, shape } from './playSamples';

const STAR = thingId('star one');
const PAINT: Paint = { as: 'shape', stops: [{ at: 0, color: '#000000' }], from: STAR };
const star = (more: Partial<Shape> = {}): Shape =>
  shape(STAR, 0, { box: { x: 300, y: 0, width: 20, height: 10 }, text: [], ...more });
const wall = (paint: Partial<Paint> = {}, more: Partial<Shape> = {}): Shape =>
  shape(thingId('wall'), 0, {
    box: { x: 0, y: 0, width: 100, height: 50 },
    text: [],
    look: { ...LOOK, paints: [{ ...PAINT, ...paint }] },
    ...more,
  });
const options = { measure: guessed, live: true };
const all = (of: Mark | undefined, tag: string): Mark[] =>
  of === undefined
    ? []
    : [
        ...(of.tag === tag ? [of] : []),
        ...of.children.flatMap((child) => (typeof child === 'string' ? [] : all(child, tag))),
      ];
const usesIn = (scene: Scene): string[] =>
  all(scene.markOf(thingId('wall')), 'use').map(({ attrs }) => String(attrs['transform']));
const drawn = (...things: Parameters<typeof pageOf>): string[] =>
  usesIn(sceneOf(pageOf(...things), options));

describe('a pattern of another shape', () => {
  test('covers the shape from its corner', () => {
    const uses = drawn(star(), wall());
    expect(uses.slice(0, 3)).toEqual(['translate(0 0)', 'translate(20 0)', 'translate(40 0)']);
    expect(uses).toContain('translate(80 40)');
  });
  test('has room between, another size, and rows that stand further', () => {
    const uses = drawn(star(), wall({ scale: 2, gap: 10, gapDown: 5, offset: 'rows' }));
    expect(uses).toContain('translate(50 0)');
    expect(uses).toContain('translate(-25 25)');
    expect(drawn(star(), wall({ offset: 'columns' }))).toContain('translate(20 -5)');
  });
  test('is nothing without that shape, and never more than can be drawn', () => {
    expect(drawn(wall())).toEqual([]);
    expect(drawn(star({ hidden: true }), wall())).toEqual([]);
    const tiny = star({ box: { x: 0, y: 0, width: 0.1, height: 0.1 } });
    expect(drawn(tiny, wall()).length).toBeLessThan(1300);
    expect(drawn(star({ box: { x: 0, y: 0, width: 0, height: 0 } }), wall())).toEqual([]);
  });
  test('goes along with the shape, and is the same as long as that is', () => {
    const editor = createEditor(
      { pages: [pageOf(star(), wall())], kept: undefined },
      { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
    );
    const before = editor.scene().markOf(thingId('wall'));
    editor.edit((page) =>
      patched(page, [STAR], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, width: 50 } } : thing,
      ),
    );
    expect(usesIn(editor.scene())).toContain('translate(50 0)');
    editor.undo();
    expect(editor.scene().markOf(thingId('wall'))).toEqual(before);
  });
  test('can be made of a group, of itself without that paint, and be over a line', () => {
    const inside = shape(thingId('in'), 0, {
      parent: STAR,
      box: { x: 0, y: 0, width: 5, height: 5 },
    });
    const scene = sceneOf(pageOf(star({ container: true }), inside, wall()), options);
    const [pattern] = all(scene.markOf(thingId('wall')), 'defs');
    expect(all(pattern, 'path').length).toBeGreaterThan(1);
    expect(drawn(wall({ from: thingId('wall') })).length).toBeGreaterThan(0);
    const lined = wall({}, { look: { ...LOOK, border: { paints: [PAINT] }, strokeWidth: 9 } });
    expect(drawn(star(), lined).length).toBeGreaterThan(0);
  });
  test('is in a picture, where nothing of it can be pressed', () => {
    const svg = drawSvg({ pages: [pageOf(star(), wall())], kept: undefined }, options);
    expect(svg).toContain('meguri-tiles-wall-1');
    expect(svg).not.toContain('data-tiles');
    expect(svg).not.toContain('data-thing');
  });
});

const paintsOf = (page: Page | undefined, id?: string): readonly Paint[] | undefined => {
  const things = page?.things ?? [];
  const found = things.findLast(
    (thing) =>
      thing.kind === 'shape' &&
      (id === undefined ? thing.look.paints !== undefined : thing.id === id),
  );
  return found?.kind === 'shape' ? found.look.paints : undefined;
};
test.each(['drawio', 'json'] as const)('files keep it: %s', async (format) => {
  const more = { gap: 3, gapDown: 4, scale: 0.5, offset: 'rows' } as const;
  const text = writeDiagram({ pages: [pageOf(star(), wall(more))], kept: undefined }, format);
  const back = await readDiagram(text);
  expect(paintsOf(back.pages[0])).toEqual(soundPaints([{ ...PAINT, ...more }]));
});

describe('a copy', () => {
  test('is made of the same shape, or of the copy of it that comes along', () => {
    const page = pageOf(star(), wall());
    const one = copyOf(page, [thingId('wall')], { x: 9, y: 9 }, LAYER);
    expect(paintsOf(one.page, one.ids[0])?.[0]?.from).toBe(STAR);
    const both = copyOf(page, [STAR, thingId('wall')], { x: 9, y: 9 }, LAYER);
    expect(paintsOf(both.page, both.ids[1])?.[0]?.from).toBe(both.ids[0]);
  });
});

test('a press on the drawing can say which one is meant', () => {
  const editor = createEditor(
    { pages: [pageOf(star(), wall())], kept: undefined },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => '',
    visit: () => undefined,
  });
  commands.pickThing(() => undefined);
  expect(commands.isPicking()).toBe(true);
  commands.endPicking();
  expect(commands.isPicking()).toBe(false);
});
