/** What edits, drags and files do with stacks. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { folded, rehomed } from '../src/editor/containers';
import { patched, removed, withText, withTextLook } from '../src/editor/edits';
import { slotted, steppedInStack, withStack, withWay } from '../src/editor/stacks';
import { readDiagram, writeDiagram } from '../src/file/open';
import { richOf, type Page, type Shape } from '../src/model';
import { thingId, thingIds } from './ids';
import { A, at, B, drawing, editing, frame, get, HUG, made } from './stackSamples';

describe('edits', () => {
  test('the order is that of the page, and one that is taken away leaves no gap', () => {
    const editor = editing([frame({ sizing: HUG }), A, B]);
    editor.edit((page) => slotted(page, ['b'], 'frame', 'a'));
    expect(at(editor.page(), 'b', 'a')).toEqual([
      [16, 16, 120, 60],
      [16, 86, 80, 40],
    ]);
    editor.edit((page) => removed(page, thingIds('b')));
    expect(at(editor.page(), 'a', 'frame')).toEqual([
      [16, 16, 80, 40],
      [100, 50, 112, 72],
    ]);
    editor.edit((page) => removed(page, thingIds('a')));
    // An empty one stays as it was
    expect(at(editor.page(), 'frame')).toEqual([[100, 50, 112, 72]]);
  });
  test('an edit that a stack takes back is none, and one elsewhere changes no text in it', () => {
    let edits = 0;
    const text = made(thingId('t'), [33, 11], {
      sizing: HUG,
      text: richOf('From another device'),
    });
    const other = made(thingId('other'), [10, 10], { parent: thingId('layer') });
    const editor = editing([frame(), A, text, other], () => {
      edits += 1;
    });
    editor.edit((page) => withText(page, 'other', richOf('x')));
    expect(get(editor.page(), 't')).toBe(text);
    editor.edit((page) => withStack(page, ['frame'], { gap: 11 }));
    expect(edits).toBe(2);
    const before = editor.page();
    editor.edit((page) =>
      patched(page, ['a'], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, x: 70 } } : thing,
      ),
    );
    expect(editor.page()).toBe(before);
    expect(edits).toBe(2);
  });
  test('arrow keys change the order along the way, and stop at the ends', () => {
    const [page] = drawing([frame(), A, B, made(thingId('c'), [10, 10])]).pages;
    if (page === undefined) throw new Error('no page');
    const order = (ids: ThingId[], y: number): string[] | undefined =>
      steppedInStack(page, ids, { x: 0, y })
        ?.things.slice(2)
        .map(({ id }) => id);
    expect(order(thingIds('b'), -10)).toEqual(['b', 'a', 'c']);
    expect(order(thingIds('a'), 10)).toEqual(['b', 'a', 'c']);
    expect(order(thingIds('b'), 10)).toEqual(['a', 'c', 'b']);
    expect(order(thingIds('a', 'b'), 10)).toEqual(['c', 'a', 'b']);
    expect(steppedInStack(page, thingIds('a'), { x: 0, y: -10 })).toBe(page);
    expect(steppedInStack(page, thingIds('a'), { x: 10, y: 0 })).toBe(page);
    expect(steppedInStack(page, thingIds('frame'), { x: 0, y: 10 })).toBeUndefined();
  });
  test('what is dragged stays at the pointer while its place is kept free', () => {
    const editor = editing([frame({ sizing: HUG }), A, B]);
    editor.edit((page) => withStack(page, ['frame'], { gap: 12 }));
    const drag = (page: Page): Page =>
      patched(slotted(page, ['a'], 'frame'), ['a'], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, x: 37, y: 91 } } : thing,
      );
    editor.draft(drag(editor.page()), ['a']);
    const { draft } = editor.state();
    expect(draft && at(draft, 'a', 'b', 'frame')).toEqual([
      [37, 91, 80, 40],
      [16, 16, 120, 60],
      [100, 50, 152, 144],
    ]);
    editor.edit(drag);
    expect(at(editor.page(), 'a')).toEqual([[16, 88, 80, 40]]);
  });
  test('folded it is as large as it was folded to, and opened as large as what lies in it', () => {
    const editor = editing([frame({ sizing: HUG }), A, B]);
    editor.edit((page) => folded(page, ['frame'], true));
    expect(at(editor.page(), 'frame')).toEqual([[100, 50, 300, 40]]);
    editor.edit((page) => folded(page, ['frame'], false));
    expect(at(editor.page(), 'frame')).toEqual([[100, 50, 152, 142]]);
    expect(get(editor.page(), 'frame').sizing).toBe(HUG);
  });
  test('a shape becomes a stack that leaves things about where they are, and none again', () => {
    const plain = frame({ stack: undefined });
    const place = (shape: Shape, x: number, y: number): Shape => ({
      ...shape,
      box: { ...shape.box, x, y },
    });
    const editor = editing([plain, place(B, 130, 20), place(A, 20, 20)]);
    editor.edit((page) => withWay(page, ['frame'], 'row'));
    expect(get(editor.page(), 'frame').stack).toMatchObject({
      way: 'row',
      gap: 30,
      align: 'start',
    });
    expect(at(editor.page(), 'a', 'b', 'frame')).toEqual([
      [16, 16, 80, 40],
      [126, 16, 120, 60],
      [100, 50, 262, 92],
    ]);
    const before = at(editor.page(), 'a', 'b', 'frame');
    editor.edit((page) => withWay(page, ['frame'], undefined));
    expect(get(editor.page(), 'frame')).toMatchObject({ stack: undefined, sizing: undefined });
    expect(at(editor.page(), 'a', 'b', 'frame')).toEqual(before);
  });
  test('a turned frame grows from the corner where it is seen', () => {
    const editor = editing([frame({ sizing: HUG, rotation: 90 }), A]);
    editor.edit((page) => withTextLook(page, ['frame'], { bold: true }));
    const [box = []] = at(editor.page(), 'frame');
    const [x = 0, y = 0, width = 0, height = 0] = box;
    // Turned by 90 degrees, the upper left corner is seen at the upper right
    expect(x + width / 2 + height / 2).toBeCloseTo(350);
    expect(y + height / 2 - width / 2).toBeCloseTo(0);
  });
  test('one that goes elsewhere takes no room any more', () => {
    const editor = editing([frame({ sizing: HUG }), A, B]);
    editor.edit((page) => rehomed(page, thingIds('b'), undefined));
    expect(at(editor.page(), 'frame')).toEqual([[100, 50, 112, 72]]);
  });
});

test.each(['json', 'drawio'] as const)(
  'a stack is the same again from a file: %s',
  async (form) => {
    const padding = { top: 1, right: 2.5, bottom: 3, left: 4 };
    const stack = { way: 'row', gap: 7, padding, align: 'end', along: 'between' } as const;
    const diagram = drawing([frame({ stack, sizing: HUG }), { ...A, sizing: { width: 'fill' } }]);
    const text = writeDiagram(diagram, form);
    const again = await readDiagram(text);
    const [page] = again.pages;
    if (page === undefined) throw new Error('no page');
    expect(get(page, 'frame')).toMatchObject({ stack, sizing: HUG });
    expect(get(page, 'a').sizing).toEqual({ width: 'fill' });
    expect(writeDiagram(again, form)).toBe(text);
    // Taken away again, nothing is left of it
    const off = { ...again, pages: [withWay(page, ['frame'], undefined)] };
    expect(writeDiagram(off, form)).not.toMatch(/between|meguriStack|meguriGap/u);
  },
);
test('a file that says something else about a stack is refused, or read without it', async () => {
  const text = writeDiagram(drawing([frame()]));
  const bad = readDiagram(text.replace('"way":"column"', '"way":"up"'));
  await expect(bad).rejects.toThrow('stack.way has to be one of row, column');
  const old = writeDiagram(drawing([frame()]), 'drawio').replace(
    'meguriStack=column',
    'meguriStack=up',
  );
  const { pages } = await readDiagram(old);
  const [page] = pages;
  expect(page && get(page, 'frame').stack).toBeUndefined();
});
