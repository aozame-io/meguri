/** Drawing by hand: the way of the pointer, a brush, and only with the pen. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { newDiagram, type Diagram, type Shape } from '../../core/src/model';
import type { Way } from '../../core/src/shapes/knots';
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
  thingsOf,
} from './editorStage';

setupDom();
afterEach(clear);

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

const tick = async (name: string): Promise<void> => {
  const label = all('label').find((one_) => one_.textContent.trim() === name);
  if (label === undefined) throw new Error(`no box ${name}`);
  label.click();
  await flush();
};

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
  test('with a brush, it paints wider where the pen is pressed harder', async () => {
    localStorage.clear();
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Freehand');
    await tick('Brush');
    const at = (x: number, y: number, pressure: number): PointerEventInit => {
      const [clientX, clientY] = onScreen(x, y);
      return { clientX, clientY, pressure, pointerType: 'pen', pointerId: 5, bubbles: true };
    };
    const tell = (type: string, init: PointerEventInit): void => {
      canvas().dispatchEvent(new PointerEvent(type, init));
    };
    tell('pointerdown', at(100, 100, 0.1));
    Array.from({ length: 30 }, (_, i) => tell('pointermove', at(100 + 10 * i, 100, (i + 1) / 30)));
    tell('pointerup', at(390, 100, 1));
    await flush();
    const { box, look, way } = only(editor.now());
    expect(look).toMatchObject({ stroke: undefined, fill: '#000000' });
    expect(way?.closed).toBe(true);
    // 8 wide with a pressure of a half, and nearly half as much more with all of it
    expect(box.height).toBeCloseTo(11.4, 0);
    expect(box.width).toBeGreaterThan(290);
    localStorage.clear();
  });
  test('only with the pen, a finger moves the sheet', async () => {
    localStorage.clear();
    const editor = await open({ defaultDiagram: newDiagram() });
    await click('Freehand');
    await tick('Only the pen draws, fingers move the sheet');
    expect(localStorage.getItem('meguri.sketching')).toContain('"onlyPen":true');
    const stroke = async (pointerType: string): Promise<void> => {
      const at = ([x, y]: [number, number]): PointerEventInit => {
        const [clientX, clientY] = onScreen(x, y);
        return { clientX, clientY, pointerType, pointerId: 7, bubbles: true };
      };
      const [target, begin, end] = [canvas(), at([100, 100]), at([200, 180])];
      target.dispatchEvent(new PointerEvent('pointerdown', begin));
      target.dispatchEvent(new PointerEvent('pointermove', end));
      target.dispatchEvent(new PointerEvent('pointerup', end));
      await flush();
    };
    await stroke('touch');
    expect(thingsOf(editor.now())).toEqual([]);
    await stroke('pen');
    expect(thingsOf(editor.now())).toHaveLength(1);
    localStorage.clear();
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
