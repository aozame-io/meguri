/** Frames that can be seen through: behind the others, and around what is chosen. */
import { expect, test } from 'bun:test';

import { NO_THING } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { partThings } from '../src/iconSet';
import type { Shape } from '../src/model';
import { familyOf, placeOf } from '../src/shapes/place';
import { thingId, thingIds } from './ids';
import { drawing, made } from './stackSamples';

const frame = (): readonly Shape[] =>
  partThings(
    {
      kind: 'frame',
      id: 'zone',
      name: 'Zone',
      group: '',
      color: '#1f5fbf',
      width: 300,
      height: 200,
    },
    [],
    { layer: NO_THING, route: 'around' },
  ).filter((thing) => thing.kind === 'shape');
function open(shapes: Shape[]) {
  const editor = createEditor(drawing(shapes), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const shape = (id: string): Shape => {
    const found = editor.page().things.find((thing) => thing.id === id);
    if (found?.kind !== 'shape') throw new Error(`no ${id}`);
    return found;
  };
  const chosen = (): Shape => shape(editor.selection()[0] ?? '');
  const placeIn = (id: string) => placeOf(familyOf(editor.page().things), shape(id)).box;
  const order = (): string[] =>
    editor.page().things.flatMap(({ id, kind }) => (kind === 'shape' ? [id] : []));
  return { editor, commands, shape, chosen, placeIn, order };
}
const at = (id: string, x: number, y: number, more: Partial<Shape> = {}): Shape =>
  made(thingId(id), [60, 60], {
    parent: thingId('layer'),
    box: { x, y, width: 60, height: 60 },
    ...more,
  });

test('goes around the chosen shapes, which stay where they are and lie in it', () => {
  const { editor, commands, shape, chosen, placeIn, order } = open([
    at('a', 100, 100),
    at('b', 500, 200),
    at('c', 900, 100),
  ]);
  editor.select(thingIds('a', 'b'));
  commands.addFrame(frame());
  const { id, box } = chosen();
  expect([shape('a').parent, shape('b').parent, shape('c').parent]).toEqual([
    id,
    id,
    thingId('layer'),
  ]);
  expect(placeIn('a')).toMatchObject({ x: 100, y: 100 });
  expect(placeIn('b')).toMatchObject({ x: 500, y: 200 });
  expect(box.x).toBeLessThan(100);
  expect(box.y).toBeLessThan(70);
  expect(box.x + box.width).toBeGreaterThan(560);
  expect(box.y + box.height).toBeGreaterThan(280);
  expect(order()[0]).toBe(id);
  // In one step
  editor.undo();
  expect(order()).toEqual(['a', 'b', 'c']);
});
test('around a single one it keeps its usual size', () => {
  const { editor, commands, shape, chosen, placeIn } = open([at('a', 100, 100)]);
  editor.select(thingIds('a'));
  commands.addFrame(frame());
  expect(chosen().box).toMatchObject({ width: 300, height: 200 });
  expect(shape('a').parent).toBe(chosen().id);
  expect(placeIn('a')).toMatchObject({ x: 100, y: 100 });
});
test('stays in the frame that the chosen shapes lie in', () => {
  const [outer] = frame();
  if (outer === undefined) throw new Error('no frame');
  const box = { x: 50, y: 50, width: 700, height: 500 };
  const { editor, commands, shape, chosen, placeIn } = open([
    { ...outer, id: thingId('outer'), parent: thingId('layer'), box },
    at('a', 200, 200, { parent: thingId('outer') }),
    at('b', 300, 200, { parent: thingId('outer') }),
  ]);
  editor.select(thingIds('a', 'b'));
  commands.addFrame(frame());
  expect(chosen().parent).toBe(thingId('outer'));
  expect(shape('a').parent).toBe(chosen().id);
  expect(placeIn('a')).toMatchObject({ x: 250, y: 250 });
});
test('goes into a chosen frame instead of around it', () => {
  const [outer] = frame();
  if (outer === undefined) throw new Error('no frame');
  const { editor, commands, chosen } = open([
    {
      ...outer,
      id: thingId('outer'),
      parent: thingId('layer'),
      box: { x: 50, y: 50, width: 700, height: 500 },
    },
  ]);
  editor.select(thingIds('outer'));
  commands.addFrame(frame());
  expect(chosen().parent).toBe(thingId('outer'));
});
test.each([
  ['nothing is chosen', []],
  ['one of them is locked', [thingId('a'), thingId('locked')]],
])('is empty when %s, and lies behind what is there', (_, ids) => {
  const { editor, commands, shape, chosen, order } = open([
    at('a', 100, 100),
    at('locked', 300, 100, { locked: true }),
  ]);
  editor.select(ids);
  commands.addFrame(frame());
  expect(shape('a').parent).toBe(thingId('layer'));
  expect(order()[0]).toBe(chosen().id);
});
test('a shape with a fill still comes in front', () => {
  const { commands, chosen, order } = open([at('a', 100, 100)]);
  commands.addToMiddle('swimlane');
  expect(order().at(-1)).toBe(chosen().id);
});
