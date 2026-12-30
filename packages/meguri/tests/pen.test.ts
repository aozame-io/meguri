/** The pen, and the points of what it drew: with the mouse, with the keys and in the panel. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { newDiagram, type Diagram, type Shape } from '../../core/src/model';
import type { Way } from '../../core/src/shapes/knots';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import {
  canvas,
  clear,
  click,
  drag,
  key,
  onScreen,
  open,
  pointer,
  press,
  said,
  thing,
  thingsOf,
} from './editorStage';

setupDom();
afterEach(clear);

const POINTS = '[aria-label="Points of the shape"]';
const only = (diagram: Diagram): Shape => {
  const [shape, more] = thingsOf(diagram);
  if (shape?.kind !== 'shape' || more !== undefined) throw new Error('not one shape');
  return shape;
};
const wayOf = (diagram: Diagram): Way => {
  const { way } = only(diagram);
  if (way === undefined) throw new Error('no points');
  return way;
};
const put = async (...points: [number, number][]): Promise<void> => {
  // oxlint-disable-next-line no-restricted-syntax -- one after the other, as a hand does it
  for (const [x, y] of points) {
    // oxlint-disable-next-line no-await-in-loop -- as above
    await press(canvas(), x, y);
  }
};
const twice = async (target: Element, x: number, y: number): Promise<void> => {
  await press(target, x, y);
  await press(target, x, y);
  const [clientX, clientY] = onScreen(x, y);
  target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX, clientY }));
  await flush();
};
/** A triangle on the page: (100, 100), (200, 100), (200, 180). */
const triangle = async () => {
  const editor = await open({ defaultDiagram: newDiagram() });
  await click('Pen');
  await put([100, 100], [200, 100], [200, 180], [100, 100]);
  return editor;
};

describe('the pen', () => {
  test('a press on the first point closes the form, which is one step to take back', async () => {
    const editor = await triangle();
    expect(editor.edits()).toBe(1);
    const { box, look } = only(editor.now());
    expect(box).toEqual({ x: 100, y: 100, width: 100, height: 80 });
    expect(look.fill).toBe('#ffffff');
    expect(wayOf(editor.now())).toEqual({
      closed: true,
      knots: [{ at: { x: 0, y: 0 } }, { at: { x: 1, y: 0 } }, { at: { x: 1, y: 1 } }],
    });
    expect(one('[aria-label="Select"]').getAttribute('aria-pressed')).toBe('true');
    expect(said()).toContain('Drawn shape');
    await click('Undo');
    expect(thingsOf(editor.now())).toEqual([]);
  });
  test('Enter ends an open one, which is not filled, and a pull bends it', async () => {
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Pen');
    await put([100, 100]);
    await drag(canvas(), [
      [200, 100],
      [220, 100],
      [230, 150],
    ]);
    expect(editor.edits()).toBe(0);
    await key('Enter');
    const { knots, closed } = wayOf(editor.now());
    expect(closed).toBe(false);
    expect(only(editor.now()).look.fill).toBeUndefined();
    expect(knots).toHaveLength(2);
    expect(knots[1]?.before).toBeDefined();
  });
  test('Ctrl+Z takes back the last point, and one point alone is no form', async () => {
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Pen');
    await put([100, 100], [200, 100], [300, 300]);
    await key('z', { ctrlKey: true });
    await key('Escape');
    expect(only(editor.now()).box).toMatchObject({ width: 100, height: 0 });
    await click('Pen');
    await put([400, 400]);
    await key('Escape');
    expect(editor.edits()).toBe(1);
  });
  test('Escape while a point is pulled leaves nothing behind', async () => {
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Pen');
    await put([100, 100]);
    pointer('pointerdown', canvas(), onScreen(200, 100));
    pointer('pointermove', canvas(), onScreen(240, 100));
    await key('Escape');
    pointer('pointerup', canvas(), onScreen(240, 100));
    await flush();
    expect(editor.edits()).toBe(0);
    expect(all('[data-knot]')).toHaveLength(0);
  });
  test('another tool ends it, and Shift goes in one of eight directions', async () => {
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Pen');
    await put([100, 100]);
    await press(canvas(), 200, 110, { shiftKey: true });
    await click('Select');
    expect(only(editor.now()).box.height).toBeCloseTo(0);
  });
  test('two quick presses on the last point end it without a text', async () => {
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Pen');
    await put([100, 100]);
    await twice(canvas(), 200, 100);
    expect(wayOf(editor.now()).knots).toHaveLength(2);
    expect(all('.meguri-field')).toHaveLength(0);
  });
});

describe('the points', () => {
  const shaping = async () => {
    const editor = await triangle();
    await key('Enter');
    expect(all('[data-knot]')).toHaveLength(3);
    return editor;
  };
  test('a double click shows them, one is dragged, and the others stay', async () => {
    const editor = await triangle();
    await twice(thing(only(editor.now()).id), 150, 100);
    await drag(one('[data-knot="2"]'), [
      [200, 180],
      [210, 200],
      [260, 220],
    ]);
    expect(editor.edits()).toBe(2);
    expect(only(editor.now()).box).toEqual({ x: 100, y: 100, width: 160, height: 120 });
    expect(wayOf(editor.now()).knots[1]).toEqual({ at: { x: 0.625, y: 0 } });
    await click('Undo');
    expect(only(editor.now()).box.height).toBe(80);
  });
  test('the dot in the middle of a piece adds one, Alt and a press make it round', async () => {
    const editor = await shaping();
    await drag(one('[data-divide="0"]'), [
      [150, 100],
      [150, 80],
      [150, 60],
    ]);
    expect(wayOf(editor.now()).knots).toHaveLength(4);
    await press(one('[data-knot="1"]'), 150, 60, { altKey: true });
    expect(wayOf(editor.now()).knots[1]?.before).toBeDefined();
    expect(all('[data-pull]')).toHaveLength(2);
    const { x, y } = wayOf(editor.now()).knots[1]?.after ?? { x: 0, y: 0 };
    const { box } = only(editor.now());
    const from: [number, number] = [box.x + x * box.width, box.y + y * box.height];
    await drag(one('[data-pull="after"]'), [from, [200, 40], [200, 20]]);
    expect(only(editor.now()).box.y).not.toBe(box.y);
  });
  test('the keys go through them, move one, take it away, and leave', async () => {
    const editor = await shaping();
    await key('Tab');
    expect(said()).toContain('Point 1');
    await key('ArrowLeft');
    await key('ArrowLeft');
    expect(only(editor.now()).box).toMatchObject({ x: 80, width: 120 });
    await key('Tab', { shiftKey: true });
    expect(all('[data-knot]')).toHaveLength(0);
    await key('Enter');
    await key('Tab');
    await key('Delete');
    expect(wayOf(editor.now()).knots).toHaveLength(2);
    await key('Tab');
    await key('Delete');
    expect(thingsOf(editor.now())).toEqual([]);
  });
  test('a press elsewhere ends it', async () => {
    await shaping();
    await press(canvas(), 400, 400);
    expect(all('[data-knot]')).toHaveLength(0);
  });
  test('the panel has the chosen one in numbers, and opens the form', async () => {
    const editor = await shaping();
    await key('Tab');
    const fields = all(`${POINTS} input[type="number"]`);
    expect(fields.map((field) => (field instanceof HTMLInputElement ? field.value : ''))).toEqual([
      '100',
      '100',
    ]);
    const [closed] = all(`${POINTS} input[type="checkbox"]`);
    closed?.click();
    await flush();
    expect(wayOf(editor.now()).closed).toBe(false);
    await click('Add a point after it');
    expect(wayOf(editor.now()).knots).toHaveLength(4);
    await click('Remove the point');
    expect(wayOf(editor.now()).knots).toHaveLength(3);
    await click('Edit points');
    expect(all('[data-knot]')).toHaveLength(0);
  });
  test('a rectangle gets points of its own, and stays where it is', async () => {
    const editor = await open({
      defaultDiagram: drawing([made(thingId('box'), [80, 40], { parent: thingId('layer') })]),
    });
    await press(thing('box'), 10, 10);
    await click('Edit points');
    const { box, way, text } = only(editor.now());
    expect(way?.knots).toHaveLength(4);
    expect(box).toMatchObject({ width: 80, height: 40 });
    expect(text).toEqual([]);
    expect(all('[data-knot]')).toHaveLength(4);
  });
});

describe('the freehand tool', () => {
  const ring = Array.from({ length: 41 }, (_, i): [number, number] => [
    200 + 60 * Math.cos((i / 40) * 2 * Math.PI),
    200 + 60 * Math.sin((i / 40) * 2 * Math.PI),
  ]);
  test('draws the way that the pointer goes, with few points, and stays for the next', async () => {
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Freehand');
    await drag(canvas(), ring);
    const { box, look } = only(editor.now());
    expect(box.width).toBeCloseTo(120, 0);
    expect(box.height).toBeCloseTo(120, 0);
    // What lies in the ring is still seen
    expect(look.fill).toBeUndefined();
    const { knots, closed } = wayOf(editor.now());
    expect(closed).toBe(true);
    expect(knots.length).toBeLessThan(25);
    await drag(canvas(), [
      [300, 100],
      [340, 100],
      [380, 100],
      [380, 180],
    ]);
    expect(thingsOf(editor.now())).toHaveLength(2);
    expect(thingsOf(editor.now())[1]).toMatchObject({
      way: { closed: false, knots: [{ at: { x: 0, y: 0 } }, { at: { x: 1, y: 0 } }, {}] },
    });
    await click('Undo');
    expect(thingsOf(editor.now())).toHaveLength(1);
  });
  test('a click draws nothing, and Escape takes the stroke back and then the tool', async () => {
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Freehand');
    await press(canvas(), 100, 100);
    pointer('pointerdown', canvas(), onScreen(100, 100));
    pointer('pointermove', canvas(), onScreen(200, 150));
    await key('Escape');
    pointer('pointerup', canvas(), onScreen(200, 150));
    await flush();
    expect(thingsOf(editor.now())).toEqual([]);
    await key('Escape');
    expect(canvas().dataset['tool']).toBe('select');
  });
});
