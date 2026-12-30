/** What is held to the sides of a container, when that gets another size. */
import { expect, test } from 'bun:test';

import { withAnchor } from '../src/editor/anchors';
import type { Editor } from '../src/editor/editor';
import { patched } from '../src/editor/edits';
import { STACK } from '../src/editor/newShapes';
import { placedAt } from '../src/editor/sizes';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Shape } from '../src/model';
import { thingId } from './ids';
import { at, drawing, editing, frame, get, HUG, made } from './stackSamples';

const inside = (id: string, change: Partial<Shape>, parent = thingId('frame')): Shape =>
  made(thingId(id), [40, 20], {
    parent,
    box: { x: 20, y: 10, width: 40, height: 20 },
    ...change,
  });
const screen = (change: Partial<Shape> = {}): Shape => frame({ stack: undefined, ...change });
/** Pulls the frame, which is 300 wide and 200 high. */
const pull = (editor: Editor, width: number, height: number, group?: string): void => {
  editor.edit(
    (page) => placedAt(page, new Map([['frame', { x: 100, y: 50, width, height }]])),
    group === undefined ? {} : { group },
  );
};

test('each goes with the side that it is held to, and grows between two', () => {
  const editor = editing([
    screen(),
    inside('start', {}),
    inside('end', { anchors: { x: 'end', y: 'end' } }),
    inside('both', { anchors: { x: 'both', y: 'both' } }),
    inside('center', { anchors: { x: 'center' } }),
    inside('scale', { anchors: { x: 'scale', y: 'scale' } }),
  ]);
  pull(editor, 600, 220);
  expect(at(editor.page(), 'start', 'end', 'both', 'center', 'scale')).toEqual([
    [20, 10, 40, 20],
    [320, 30, 40, 20],
    [20, 10, 340, 40],
    [170, 10, 40, 20],
    [40, 11, 80, 22],
  ]);
  editor.undo();
  expect(at(editor.page(), 'both')).toEqual([[20, 10, 40, 20]]);
});
test('a width that is typed digit by digit does not squeeze things for good', () => {
  const editor = editing([screen(), inside('both', { anchors: { x: 'both' } })]);
  pull(editor, 3, 200, 'width');
  expect(at(editor.page(), 'both')).toEqual([[20, 10, 1, 20]]);
  pull(editor, 35, 200, 'width');
  pull(editor, 350, 200, 'width');
  expect(at(editor.page(), 'both')).toEqual([[20, 10, 90, 20]]);
});
test('containers in containers go along, and stacks in them are put in order', () => {
  const editor = editing([
    screen(),
    inside('bar', { anchors: { x: 'both' }, container: true }),
    inside('close', { anchors: { x: 'end' } }, thingId('bar')),
    inside('row', { anchors: { x: 'both' }, container: true, stack: STACK }),
    inside('wide', { sizing: { width: 'fill' } }, thingId('row')),
    inside('own', { anchors: { x: 'end' }, container: true }, thingId('row')),
    inside('text', { sizing: HUG, anchors: { x: 'both' }, text: [{ text: 'Buy' }] }),
  ]);
  const before = get(editor.page(), 'text').box.width;
  pull(editor, 400, 200);
  const width = 140 - STACK.padding.left - STACK.padding.right;
  expect(at(editor.page(), 'bar', 'close')).toEqual([
    [20, 10, 140, 20],
    [120, 10, 40, 20],
  ]);
  expect(get(editor.page(), 'wide').box.width).toBe(width);
  // A stack finds the places in it, and a text the length of its own side
  expect(get(editor.page(), 'own').box.x).toBe(STACK.padding.left);
  expect(get(editor.page(), 'text').box).toMatchObject({ x: 20, width: before });
});
test('folding a container and moving things in it change nothing else', () => {
  const editor = editing([screen(), inside('end', { anchors: { x: 'end', y: 'end' } })]);
  const fold = (collapsed: boolean, height: number): void => {
    editor.edit((page) =>
      patched(page, ['frame'], (thing) =>
        thing.kind === 'shape' ? { ...thing, collapsed, box: { ...thing.box, height } } : thing,
      ),
    );
  };
  fold(true, 30);
  fold(false, 200);
  expect(at(editor.page(), 'end')).toEqual([[20, 10, 40, 20]]);
  editor.edit((page) =>
    patched(page, ['frame', 'end'], (thing) =>
      thing.kind === 'shape' ? { ...thing, box: { ...thing.box, width: 100 } } : thing,
    ),
  );
  expect(at(editor.page(), 'end')).toEqual([[20, 10, 100, 20]]);
});
test('is chosen for shapes in a container, and kept in both forms of files', async () => {
  const editor = editing([
    screen(),
    inside('a', { sizing: HUG }),
    made(thingId('out'), [9, 9], { parent: thingId('layer') }),
  ]);
  editor.edit((page) => withAnchor(page, ['a', 'out'], 'x', 'both'));
  editor.edit((page) => withAnchor(page, ['a'], 'y', 'end'));
  expect(get(editor.page(), 'a')).toMatchObject({
    anchors: { x: 'both', y: 'end' },
    sizing: { height: 'content' },
  });
  expect(get(editor.page(), 'out').anchors).toBeUndefined();
  const files = (['json', 'drawio'] as const).map((form) => writeDiagram(editor.diagram(), form));
  const again = await Promise.all(files.map((file) => readDiagram(file)));
  again.forEach(({ pages }) => {
    expect(pages[0]?.things.find(({ id }) => id === 'a')).toMatchObject({
      anchors: { x: 'both', y: 'end' },
    });
  });
  editor.edit((page) => withAnchor(withAnchor(page, ['a'], 'x', undefined), ['a'], 'y', undefined));
  expect(get(editor.page(), 'a').anchors).toBeUndefined();
});
test('a copy of another size holds what comes from its component to its own sides', () => {
  const editor = editing(
    drawing([
      screen({ component: { name: 'Bar' } }),
      inside('end', { anchors: { x: 'end' } }),
      screen({
        id: thingId('copy'),
        copyOf: thingId('frame'),
        box: { x: 0, y: 400, width: 300, height: 200 },
      }),
      inside('twin', { anchors: { x: 'end' }, copyOf: thingId('end') }, thingId('copy')),
    ]).pages.flatMap(({ things }) => things.filter((thing) => thing.kind === 'shape')),
  );
  editor.edit((page) =>
    placedAt(page, new Map([['copy', { x: 0, y: 400, width: 500, height: 200 }]])),
  );
  expect(at(editor.page(), 'twin')).toEqual([[220, 10, 40, 20]]);
  editor.edit((page) => ({
    ...page,
    things: [
      ...page.things.map((thing) =>
        thing.id === 'end' && thing.kind === 'shape'
          ? { ...thing, box: { ...thing.box, x: 50 } }
          : thing,
      ),
      inside('new', { anchors: { x: 'both' } }),
    ],
  }));
  expect(at(editor.page(), 'end', 'twin')).toEqual([
    [50, 10, 40, 20],
    [250, 10, 40, 20],
  ]);
  const fresh = editor.page().things.find(({ copyOf }) => copyOf === 'new');
  expect(at(editor.page(), fresh?.id ?? '')).toEqual([[20, 10, 240, 20]]);
  pull(editor, 200, 200);
  // The copy has a width of its own
  expect(at(editor.page(), 'end', 'twin')).toEqual([
    [-50, 10, 40, 20],
    [250, 10, 40, 20],
  ]);
});
