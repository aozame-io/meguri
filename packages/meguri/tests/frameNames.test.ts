/** The names over the screens: a press chooses the screen, and a double click gives it another name. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { canvas, clear, key, open, press, shape, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

test('the name over a screen is pressed to choose it, and pressed twice for another name', async () => {
  const editor = await open({
    defaultDiagram: drawing([
      made(thingId('home'), [200, 200], {
        parent: thingId('layer'),
        box: { x: 0, y: 40, width: 200, height: 200 },
        container: true,
        clips: true,
        name: 'Home',
      }),
    ]),
  });
  const name = (): HTMLElement => one('[data-name="home"]');
  await press(name(), 10, 34);
  expect(all('[data-handle]')).toHaveLength(8);
  const field = async (value: string): Promise<HTMLInputElement> => {
    name().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await flush();
    const found = one('input.meguri-field');
    if (!(found instanceof HTMLInputElement)) throw new TypeError('no field');
    expect(document.activeElement).toBe(found);
    found.value = value;
    return found;
  };
  const first = await field('Menu');
  expect(first.getAttribute('aria-label')).toBe('Name');
  await key('Enter');
  expect(shape(editor.now(), 'home').name).toBe('Menu');
  expect(canvas().contains(document.activeElement)).toBe(true);
  // Neither Escape nor an empty name changes it
  await field('Cart');
  await key('Escape');
  await field(' ');
  await key('Enter');
  expect(shape(editor.now(), 'home').name).toBe('Menu');
  expect(thingsOf(editor.now())).toHaveLength(1);
  expect(all('input.meguri-field')).toHaveLength(0);
});
