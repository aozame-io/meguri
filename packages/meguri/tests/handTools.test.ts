/** The eraser and the lasso on the drawing. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import type { Color } from '../../core/src/brands';
import type { Shape } from '../../core/src/model';
import { LAYER, thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import {
  canvas,
  clear,
  click,
  drag,
  key,
  open,
  press,
  thing,
  thingsOf,
  titleOf,
  type Opened,
} from './editorStage';

setupDom();
afterEach(clear);

const line = (id: string, y: number, more: Partial<Shape> = {}): Shape => {
  const shape = made(thingId(id), [200, 1], {
    parent: LAYER,
    box: { x: 100, y, width: 200, height: 0 },
  });
  return {
    ...shape,
    shape: 'way',
    look: { ...shape.look, fill: undefined },
    way: { knots: [{ at: { x: 0, y: 0 } }, { at: { x: 1, y: 0 } }], closed: false },
    ...more,
  };
};
const box = (id: string, x: number): Shape =>
  made(thingId(id), [60, 60], { parent: LAYER, box: { x, y: 300, width: 60, height: 60 } });
const ringsOf = ({ now }: Opened, id: string): number | undefined => {
  const found = thingsOf(now()).find((one) => one.id === id);
  return found?.kind === 'shape' && found.way !== undefined
    ? 1 + (found.way.starts?.length ?? 0)
    : undefined;
};
const take = async (letter: string, mods?: KeyboardEventInit): Promise<void> => {
  canvas().focus();
  await key(letter, mods);
};
const chosen = (): number => all('.meguri-over [data-part="frame"]').length;

test('the eraser cuts what was drawn, and leaves other shapes alone', async () => {
  const editor = await open({
    defaultDiagram: drawing([line('a', 100), line('b', 200, { locked: true }), box('c', 170)]),
  });
  await take('E', { shiftKey: true });
  expect(canvas().dataset['tool']).toBe('eraser');
  await drag(canvas(), [
    [200, 50],
    [200, 200],
    [200, 400],
  ]);
  expect([ringsOf(editor, 'a'), ringsOf(editor, 'b'), ringsOf(editor, 'c')]).toEqual([
    2,
    1,
    undefined,
  ]);
  // It stays for the next one, and one step brings the line back
  expect(canvas().dataset['tool']).toBe('eraser');
  await key('z', { ctrlKey: true });
  expect(ringsOf(editor, 'a')).toBe(1);
});
test('it takes away from another shape while that is chosen', async () => {
  const editor = await open({ defaultDiagram: drawing([line('a', 100), box('c', 170)]) });
  await take('E', { shiftKey: true });
  await key('Escape');
  await press(thing('c'), 200, 330);
  // With something chosen the letters belong to it, so the menu takes the tool
  await click('More to draw with');
  all('[role="menuitemcheckbox"]')
    .find((el) => titleOf(el) === 'Eraser')
    ?.click();
  await flush();
  await drag(canvas(), [
    [200, 280],
    [200, 380],
  ]);
  expect(ringsOf(editor, 'c')).toBe(2);
  expect(ringsOf(editor, 'a')).toBe(1);
  // The panel says how wide it is
  expect(document.body.textContent).toContain('Width of the eraser');
});
test('the lasso chooses what it goes around, and is put away', async () => {
  await open({ defaultDiagram: drawing([box('a', 100), box('b', 200), box('c', 400)]) });
  await take('q');
  await drag(canvas(), [
    [80, 280],
    [280, 280],
    [280, 380],
    [80, 380],
  ]);
  expect(chosen()).toBe(2);
  expect(canvas().dataset['tool']).toBe('select');
});
test('while points are shown, it chooses those', async () => {
  await open({ defaultDiagram: drawing([line('a', 100)]) });
  await press(thing('a'), 200, 100);
  await key('Enter');
  await key('q');
  await drag(canvas(), [
    [280, 80],
    [320, 80],
    [320, 120],
    [280, 120],
  ]);
  expect(all('[data-knot] [data-part="chosen"], [data-knot][data-part="chosen"]')).toHaveLength(1);
});

const at = (id: string, x: number, y: number, size: number, fill?: Color): Shape => {
  const shape = made(thingId(id), [size, size], {
    parent: LAYER,
    box: { x, y, width: size, height: size },
  });
  return { ...shape, look: { ...shape.look, fill } };
};
const shapes = ({ now }: Opened): Shape[] =>
  thingsOf(now()).flatMap((one) => (one.kind === 'shape' ? [one] : []));
const ids = (editor: Opened): string[] => shapes(editor).map(({ id }) => id);

test('the bucket gives a whole shape its color, and a place between shapes a shape of its own', async () => {
  const editor = await open({
    defaultDiagram: drawing([at('a', 100, 100, 100), at('b', 150, 150, 100)]),
  });
  await take('B', { shiftKey: true });
  await press(canvas(), 175, 175);
  const [between] = shapes(editor);
  // Behind both, as nothing there covers it
  expect(ids(editor).slice(1)).toEqual(['a', 'b']);
  expect(between?.box).toEqual({ x: 150, y: 150, width: 50, height: 50 });
  expect(between?.look).toMatchObject({ fill: '#ffd966', stroke: undefined });
  // The same place again is only colored again
  await press(canvas(), 180, 180);
  expect(shapes(editor)).toHaveLength(3);
  expect(canvas().dataset['tool']).toBe('bucket');
});
test('over a shape that is filled, the place lies above it', async () => {
  const editor = await open({
    defaultDiagram: drawing([at('a', 100, 100, 100, '#ffffff'), at('b', 150, 150, 100)]),
  });
  await take('B', { shiftKey: true });
  await press(canvas(), 120, 120);
  expect(ids(editor)).toHaveLength(3);
  expect([ids(editor)[0], ids(editor)[2]]).toEqual(['a', 'b']);
});
test('one shape alone gets the color itself, and nothing happens beside it', async () => {
  const editor = await open({ defaultDiagram: drawing([at('a', 100, 100, 100)]) });
  await take('B', { shiftKey: true });
  await press(canvas(), 400, 400);
  expect(shapes(editor)[0]?.look.fill).toBeUndefined();
  await press(canvas(), 150, 150);
  expect(shapes(editor).map(({ look }) => look.fill)).toEqual(['#ffd966']);
});

const building = async (): Promise<Opened> => {
  const editor = await open({
    defaultDiagram: drawing([at('a', 100, 100, 100, '#ff0000'), at('b', 150, 150, 100, '#0000ff')]),
  });
  await take('a', { ctrlKey: true });
  await click('Build by drawing over');
  expect(canvas().dataset['tool']).toBe('builder');
  return editor;
};
test('the builder joins the pieces that the stroke goes over', async () => {
  const editor = await building();
  await drag(canvas(), [
    [110, 110],
    [140, 140],
    [175, 175],
  ]);
  // The whole square of the first one, and what is left of the other
  expect(shapes(editor)).toHaveLength(2);
  const [a, b] = shapes(editor);
  expect(a).toMatchObject({ id: 'a', box: { x: 100, y: 100, width: 100, height: 100 } });
  expect(a?.look.fill).toBe('#ff0000');
  expect(b?.way?.knots).toHaveLength(6);
  await press(canvas(), 400, 400);
  expect(canvas().dataset['tool']).toBe('select');
});
test('a press makes a shape of one piece, and with Alt it goes', async () => {
  const editor = await building();
  await press(canvas(), 175, 175);
  expect(shapes(editor).map(({ look, way }) => [look.fill, way?.knots.length])).toEqual([
    ['#ff0000', 6],
    ['#0000ff', 6],
    ['#0000ff', 4],
  ]);
  await press(canvas(), 175, 175, { altKey: true });
  expect(ids(editor)).toEqual(['a', 'b']);
});
