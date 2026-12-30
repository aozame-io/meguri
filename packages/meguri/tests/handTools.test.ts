/** The eraser and the lasso on the drawing. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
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
