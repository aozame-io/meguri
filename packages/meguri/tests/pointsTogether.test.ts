/** Several points of a form at once, and what the panel makes of a form. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { drawnShape } from '../../core/src/editor/ways';
import type { Diagram, Shape } from '../../core/src/model';
import type { Way } from '../../core/src/shapes/knots';
import { thingId } from '../../core/tests/ids';
import { drawing } from '../../core/tests/stackSamples';
import { canvas, clear, click, drag, key, open, press, thing, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

const SQUARE: Way = {
  closed: true,
  knots: [
    { at: { x: 100, y: 100 } },
    { at: { x: 200, y: 100 } },
    { at: { x: 200, y: 200 } },
    { at: { x: 100, y: 200 } },
  ],
};
const BENT: Way = {
  closed: false,
  knots: [{ at: { x: 100, y: 100 } }, { at: { x: 150, y: 140 } }, { at: { x: 200, y: 100 } }],
};
const POINTS = '[aria-label="Points of the shape"]';
const shapes = (diagram: Diagram): Shape[] =>
  thingsOf(diagram).flatMap((found) => (found.kind === 'shape' ? [found] : []));
const shaping = async (way: Way = SQUARE) => {
  const editor = await open({
    defaultDiagram: drawing([{ ...drawnShape(way, thingId('layer')), id: thingId('form') }]),
  });
  await press(thing('form'), 150, 150);
  await click('Edit points');
  return editor;
};
const say = async (value: string): Promise<void> => {
  const field = one(`${POINTS} [role="group"] input`);
  if (!(field instanceof HTMLInputElement)) throw new Error('no field');
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const boxOf = (diagram: Diagram) => shapes(diagram)[0]?.box;
const chosen = (): number => all('[data-knot] [data-part="chosen"]').length;

describe('several points', () => {
  test('Shift adds one, and a drag of one moves all', async () => {
    const editor = await shaping();
    await press(one('[data-knot="1"]'), 200, 100);
    await press(one('[data-knot="2"]'), 200, 200, { shiftKey: true });
    expect(chosen()).toBe(2);
    await drag(one('[data-knot="2"]'), [
      [200, 200],
      [220, 200],
      [250, 200],
    ]);
    expect(boxOf(editor.now())).toEqual({ x: 100, y: 100, width: 150, height: 100 });
    expect(chosen()).toBe(2);
    await press(one('[data-knot="2"]'), 250, 200, { shiftKey: true });
    expect(chosen()).toBe(1);
    await press(one('[data-knot="0"]'), 100, 100);
    expect(chosen()).toBe(1);
  });
  test('a frame around them chooses them, and the arrow keys and Delete are for all', async () => {
    const editor = await shaping();
    await drag(canvas(), [
      [60, 60],
      [150, 100],
      [260, 150],
    ]);
    expect(chosen()).toBe(2);
    expect(one(POINTS).textContent).toContain('2 points');
    await key('ArrowUp');
    expect(boxOf(editor.now())).toMatchObject({ y: 90, height: 110 });
    await drag(canvas(), [
      [60, 160],
      [100, 200],
      [150, 260],
    ]);
    expect(chosen()).toBe(1);
    await key('a', { ctrlKey: true });
    expect(chosen()).toBe(4);
    await click('Undo');
    await press(one('[data-knot="0"]'), 100, 100);
    await press(one('[data-knot="1"]'), 200, 100, { shiftKey: true });
    await click('Remove the points');
    expect(shapes(editor.now())[0]?.way?.knots).toHaveLength(2);
  });
  test('a press beside the form ends it', async () => {
    await shaping();
    await press(canvas(), 400, 400);
    expect(all('[data-knot]')).toHaveLength(0);
    expect(all(POINTS)).toHaveLength(0);
  });
});

describe('the panel', () => {
  test('grows and shrinks, and says when nothing would be left', async () => {
    const editor = await shaping();
    await say('10');
    await click('Grow');
    expect(boxOf(editor.now())).toEqual({ x: 90, y: 90, width: 120, height: 120 });
    await say('80');
    await click('Shrink');
    expect(boxOf(editor.now())).toMatchObject({ width: 120 });
    expect(one(`${POINTS} [role="status"]`).textContent).toContain('Nothing would be left');
  });
  test('says when there is no point too many', async () => {
    await shaping();
    await click('Fewer points');
    expect(one(`${POINTS} [role="status"]`).textContent).toContain('needs all of its points');
  });
  test('cuts a line in two and joins it again', async () => {
    const editor = await shaping(BENT);
    await press(one('[data-knot="1"]'), 150, 140);
    await click('Cut here');
    expect(shapes(editor.now())).toHaveLength(2);
    await press(canvas(), 400, 400);
    await key('a', { ctrlKey: true });
    await click('Join the ends');
    expect(shapes(editor.now()).map(({ way }) => way?.knots.length)).toEqual([3]);
  });
  test('makes the line a shape', async () => {
    const editor = await shaping(BENT);
    await click('Make the line a shape');
    const [form] = shapes(editor.now());
    expect(form?.way?.closed).toBe(true);
    expect([form?.look.fill, form?.look.stroke]).toEqual(['#000000', undefined]);
  });
});
