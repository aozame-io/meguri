/** Frames with auto layout in the editor: dragging in, out and around, the panel, the menu and the keys. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import type { ThingId } from '../../core/src/brands';
import { STACK } from '../../core/src/editor/newShapes';
import { newShape } from '../../core/src/file/fresh';
import { newDiagram, type Diagram, type Shape } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import {
  canvas,
  clear,
  click,
  drag,
  key,
  open,
  press,
  shape,
  thing,
  thingsOf,
} from './editorStage';

setupDom();
afterEach(clear);

const made = (id: ThingId, x: number, y: number, change: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', thingId('1'), { x, y, width: 80, height: 40 }),
  id,
  ...change,
});
function drawing(things: readonly Shape[]): Diagram {
  const diagram = newDiagram('One');
  const [first] = diagram.pages;
  if (first === undefined) throw new Error('a new drawing has a page');
  const layers = first.things.map((layer) => ({ ...layer, id: thingId('1') }));
  return { ...diagram, pages: [{ ...first, things: [...layers, ...things] }] };
}
/** A frame with two shapes in it, and one beside it. */
const FRAMED = drawing([
  made(thingId('frame'), 0, 0, {
    box: { x: 0, y: 0, width: 112, height: 122 },
    container: true,
    stack: STACK,
    sizing: { width: 'content', height: 'content' },
  }),
  made(thingId('a'), 16, 16, { parent: thingId('frame') }),
  made(thingId('b'), 16, 66, { parent: thingId('frame') }),
  made(thingId('c'), 300, 20),
]);
const order = (diagram: Diagram): string[] =>
  thingsOf(diagram).flatMap(({ id, parent }) => (parent === 'frame' ? [id] : []));
async function choose(label: string, value: string): Promise<void> {
  const select = all('aside label')
    .find((el) => el.textContent.startsWith(label))
    ?.querySelector('select');
  if (select === null || select === undefined) throw new Error(`no field ${label}`);
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
}

test('a shape goes into the place where it is let go, and the frame grows', async () => {
  const editor = await open({ diagram: FRAMED });
  await drag(thing('c'), [
    [340, 40],
    [200, 60],
    [60, 60],
  ]);
  expect(order(editor.now())).toEqual(['a', 'c', 'b']);
  expect(shape(editor.now(), 'c')).toMatchObject({ parent: 'frame', box: { x: 16, y: 66 } });
  expect(shape(editor.now(), 'frame').box.height).toBe(172);
  await click('Undo');
  expect(order(editor.now())).toEqual(['a', 'b']);
});
test('dragged past its neighbor it changes places, and just beside its place nothing happens', async () => {
  const editor = await open({ diagram: FRAMED });
  await drag(thing('a'), [
    [50, 30],
    [50, 34],
    [50, 38],
  ]);
  expect(editor.edits()).toBe(0);
  await drag(thing('a'), [
    [50, 30],
    [50, 80],
    [50, 100],
  ]);
  expect(order(editor.now())).toEqual(['b', 'a']);
  expect(shape(editor.now(), 'a').box).toMatchObject({ x: 16, y: 66 });
  await drag(thing('b'), [
    [50, 30],
    [150, 200],
    [250, 200],
  ]);
  expect(shape(editor.now(), 'b').parent).toBe(thingId('1'));
  expect(shape(editor.now(), 'frame').box).toMatchObject({ width: 112, height: 72 });
});
test('arrow keys go through the order, and a copy comes right after what it was made from', async () => {
  const editor = await open({ diagram: FRAMED });
  await press(thing('a'), 50, 30);
  await key('ArrowDown');
  expect(order(editor.now())).toEqual(['b', 'a']);
  await key('ArrowUp');
  expect(order(editor.now())).toEqual(['a', 'b']);
  await key('d', { ctrlKey: true });
  const [first, copy, last] = order(editor.now());
  expect([first, last]).toEqual(['a', 'b']);
  expect(shape(editor.now(), copy ?? '').box).toMatchObject({ x: 16, y: 66 });
});
test('Shift+A puts a frame around what is chosen, where it stands', async () => {
  const diagram = drawing([
    made(thingId('x'), 200, 100),
    made(thingId('y'), 100, 100),
    made(thingId('z'), 0, 300),
  ]);
  const editor = await open({ diagram });
  await press(thing('x'), 240, 120);
  await press(thing('y'), 140, 120, { shiftKey: true });
  await key('A', { shiftKey: true });
  const frame = thingsOf(editor.now()).find((one) => one.kind === 'shape' && one.container);
  expect(frame).toMatchObject({
    box: { x: 84, y: 84, width: 212, height: 72 },
    stack: { way: 'row', gap: 20 },
  });
  expect(shape(editor.now(), 'y').box).toMatchObject({ x: 16, y: 16 });
  expect(shape(editor.now(), 'x').box).toMatchObject({ x: 116, y: 16 });
  // It is chosen, and the same again puts a frame around the frame
  await click('Frame with auto layout');
  const outer = thingsOf(editor.now()).filter((one) => one.kind === 'shape' && one.container);
  expect(outer).toHaveLength(2);
  expect(shape(editor.now(), frame?.id ?? '').parent).not.toBe('1');
});
test('the panel turns the frame, and lets a shape fill it', async () => {
  const editor = await open({ diagram: FRAMED });
  await press(thing('frame'), 5, 5);
  await choose('Direction', 'row');
  expect(shape(editor.now(), 'b').box).toMatchObject({ x: 106, y: 16 });
  await choose('Along', 'between');
  expect(shape(editor.now(), 'frame').stack?.along).toBe('between');
  await press(thing('b'), 120, 30);
  await choose('Width by', 'fill');
  expect(shape(editor.now(), 'b').sizing).toEqual({ width: 'fill' });
  expect(shape(editor.now(), 'frame').sizing).toEqual({ height: 'content' });
  await press(thing('frame'), 5, 5);
  await choose('Direction', 'none');
  expect(shape(editor.now(), 'frame').stack).toBeUndefined();
});
test('a frame from the list takes in what is dropped on it', async () => {
  const editor = await open({ diagram: newDiagram() });
  await click('Frame, auto layout');
  const [frame] = thingsOf(editor.now());
  expect(frame).toMatchObject({ container: true, box: { width: 200, height: 200 } });
  canvas().focus();
  await key('Escape');
  await click('Rectangle');
  // Put in the middle of what is seen, and there is the frame
  expect(thingsOf(editor.now())[1]?.parent).toBe(frame?.id);
  expect(shape(editor.now(), frame?.id ?? '').box).toMatchObject({ width: 152, height: 92 });
});
test('the panel says to which sides a shape in a plain container holds', async () => {
  const screen = made(thingId('frame'), 0, 0, {
    box: { x: 0, y: 0, width: 200, height: 160 },
    container: true,
  });
  const editor = await open({
    defaultDiagram: drawing([
      screen,
      made(thingId('a'), 100, 60, { parent: thingId('frame') }),
      made(thingId('c'), 300, 20),
    ]),
  });
  await press(thing('c'), 340, 40);
  expect(all('aside [aria-label="With the container"]')).toHaveLength(0);
  await press(thing('a'), 140, 80);
  await choose('Hold sideways', 'end');
  await choose('Hold up and down', 'both');
  expect(shape(editor.now(), 'a').anchors).toEqual({ x: 'end', y: 'both' });
  await press(thing('frame'), 10, 150);
  const field = all('aside[aria-label="Format"] label')
    .find((el) => el.textContent.startsWith('Width'))
    ?.querySelector('input');
  if (!field) throw new Error('no width');
  ['3', '30', '300'].forEach((typed) => {
    field.value = typed;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flush();
  expect(shape(editor.now(), 'a').box).toEqual({ x: 200, y: 60, width: 80, height: 40 });
});
test('the panel lets a frame wrap, and limits the sides that go by something', async () => {
  const editor = await open({ defaultDiagram: FRAMED });
  await press(thing('frame'), 5, 5);
  const label = (name: string): HTMLElement | undefined =>
    all('aside label').find((el) => el.textContent.startsWith(name));
  expect(label('Wrap into several lines')).toBeUndefined();
  await choose('Direction', 'row');
  label('Wrap into several lines')?.querySelector('input')?.click();
  await flush();
  const type = async (name: string, value: string): Promise<void> => {
    const field = label(name)?.querySelector('input');
    if (!field) throw new Error(`no field ${name}`);
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  // Most sides have no limits, so the fields come when they are asked for
  expect(label('Max. width')).toBeUndefined();
  const limits = async (): Promise<void> => {
    label('Limit how small and large it gets')?.querySelector('input')?.click();
    await flush();
  };
  await limits();
  await type('Max. width', '150');
  await type('Gap between lines', '20');
  expect(shape(editor.now(), 'frame')).toMatchObject({
    stack: { way: 'row', wraps: true, lineGap: 20 },
    sizing: { width: 'content', mostWidth: 150 },
    box: { width: 150, height: 132 },
  });
  await type('Max. width', '0');
  expect(shape(editor.now(), 'frame').sizing?.mostWidth).toBeUndefined();
  await type('Max. width', '150');
  await limits();
  expect(label('Max. width')).toBeUndefined();
  expect(shape(editor.now(), 'frame').sizing).toEqual({ width: 'content', height: 'content' });
});
test('in a column no arrow lies over the next one, and Shift+Enter goes out to the frame', async () => {
  const editor = await open({ defaultDiagram: FRAMED });
  await press(thing('a'), 50, 30);
  const sides = (): (string | undefined)[] => all('[data-side]').map((el) => el.dataset['side']);
  expect(sides()).toEqual(['e', 'w']);
  await key('Enter', { shiftKey: true });
  expect(sides()).toEqual(['n', 'e', 's', 'w']);
  expect(all('aside label').some((el) => el.textContent.startsWith('Gap'))).toBe(true);
  expect(editor.now()).toBe(FRAMED);
});
test('a frame that is to scroll cuts off what reaches beyond it too', async () => {
  const editor = await open({ defaultDiagram: FRAMED });
  await press(thing('frame'), 5, 5);
  await choose('Scrolls when tried', 'down');
  expect(shape(editor.now(), 'frame')).toMatchObject({ clips: true, scrolls: 'down' });
  await choose('Scrolls when tried', 'none');
  expect(shape(editor.now(), 'frame').clips).toBe(true);
  expect(shape(editor.now(), 'frame').scrolls).toBeUndefined();
});
