/** The rows of the panel for a frame with columns, and for a shape that takes no part in the auto layout. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import type { ThingId } from '../../core/src/brands';
import { STACK } from '../../core/src/editor/newShapes';
import { newShape } from '../../core/src/file/fresh';
import { newDiagram, type Diagram, type Shape } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { clear, click, drag, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const made = (id: ThingId, change: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', thingId('1'), { x: 0, y: 0, width: 80, height: 40 }),
  id,
  ...change,
});
function drawing(...things: readonly Shape[]): Diagram {
  const diagram = newDiagram('One');
  const [first] = diagram.pages;
  if (first === undefined) throw new Error('a new drawing has a page');
  const layers = first.things.map((layer) => ({ ...layer, id: thingId('1') }));
  return { ...diagram, pages: [{ ...first, things: [...layers, ...things] }] };
}
const FRAMED = drawing(
  made(thingId('frame'), {
    box: { x: 0, y: 0, width: 332, height: 200 },
    container: true,
    stack: { ...STACK, along: 'start', align: 'start' },
  }),
  ...['a', 'b', 'c', 'd'].map((id) =>
    made(thingId(id), { parent: thingId('frame'), sizing: { width: 'fill' } }),
  ),
);
const field = (label: string): HTMLInputElement | HTMLSelectElement | undefined =>
  all('aside label')
    .find((el) => el.textContent.startsWith(label))
    ?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select') ?? undefined;
async function give(label: string, value: string): Promise<void> {
  const found = field(label);
  if (found === undefined) throw new Error(`no field ${label}`);
  found.value = value;
  found.dispatchEvent(
    new Event(found.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  await flush();
}
const tick = async (label: string): Promise<void> => {
  field(label)?.click();
  await flush();
};
const optionsOf = (label: string): string[] =>
  [...(field(label)?.querySelectorAll('option') ?? [])].map(({ value }) => value);

test('a frame becomes a grid, gets other columns, and goes back', async () => {
  const editor = await open({ diagram: FRAMED });
  await press(thing('frame'), 4, 150);
  expect(field('Columns of the grid')).toBeUndefined();
  await give('Direction', 'grid');
  expect(shape(editor.now(), 'frame').stack).toMatchObject({ way: 'row', columns: 3 });
  expect(field('Direction')?.value).toBe('grid');
  // It wraps by itself, and has a gap between its lines
  expect(field('Wrap into')).toBeUndefined();
  expect(optionsOf('Along')).not.toContain('between');
  await give('Columns of the grid', '2');
  expect(shape(editor.now(), 'frame').stack?.columns).toBe(2);
  expect(shape(editor.now(), 'c').box.x).toBe(shape(editor.now(), 'a').box.x);
  await give('Direction', 'column');
  expect(shape(editor.now(), 'frame').stack).toMatchObject({ way: 'column', columns: undefined });
  await click('Undo');
  expect(shape(editor.now(), 'frame').stack?.columns).toBe(2);
});
test('a shape goes over some of the columns', async () => {
  const editor = await open({ diagram: FRAMED });
  await press(thing('frame'), 4, 150);
  await give('Direction', 'grid');
  const { width } = shape(editor.now(), 'b').box;
  await press(thing('a'), 30, 30);
  await give('Goes over columns', '2');
  expect(shape(editor.now(), 'a').span).toBe(2);
  expect(shape(editor.now(), 'a').box.width).toBeCloseTo(width * 2 + STACK.gap);
  await give('Goes over columns', '1');
  expect(shape(editor.now(), 'a').span).toBeUndefined();
});
test('one that is placed freely stays where it is dropped', async () => {
  const editor = await open({ diagram: FRAMED });
  await press(thing('a'), 30, 30);
  expect(field('Goes over columns')).toBeUndefined();
  await tick('Place freely');
  expect(shape(editor.now(), 'a')).toMatchObject({ floats: true, sizing: undefined });
  const { x, y } = shape(editor.now(), 'a').box;
  await drag(thing('a'), [
    [30, 30],
    [60, 60],
    [110, 90],
  ]);
  const { box, parent } = shape(editor.now(), 'a');
  expect(parent).toBe(thingId('frame'));
  expect(Math.abs(box.x - x - 80)).toBeLessThan(10);
  expect(Math.abs(box.y - y - 60)).toBeLessThan(10);
  await tick('Place freely');
  expect(shape(editor.now(), 'a').floats).toBeUndefined();
  expect(shape(editor.now(), 'a').box.y).toBe(STACK.padding.top);
});
test('only shapes side by side can stand on the line of their texts', async () => {
  const editor = await open({ diagram: FRAMED });
  await press(thing('frame'), 4, 150);
  await give('Direction', 'column');
  expect(optionsOf('Across')).toEqual(['start', 'center', 'end']);
  await give('Direction', 'row');
  await give('Across', 'baseline');
  expect(shape(editor.now(), 'frame').stack?.align).toBe('baseline');
});
