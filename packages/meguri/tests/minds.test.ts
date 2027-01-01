/** A mind map from an empty page, by the keys, and by a finger. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import { newDiagram } from '../../core/src/model';
import { canvas, clear, click, key, open, textsOf, type } from './editorStage';

setupDom();
afterEach(clear);

const field = (): Element | null => document.querySelector('.meguri-field');

test('it begins on an empty page, and goes on without the pointer', async () => {
  const editor = await open({ defaultDiagram: newDiagram() });
  await click('Make a mind map');
  await type('Trip');
  expect(await key('Enter')).toBe(true);
  expect(field()).toBeNull();
  expect(await key('Tab')).toBe(true);
  await type('Food');
  await key('Enter');
  expect(await key('Enter')).toBe(true);
  await type('Money');
  // From the field a new one comes from this one at once
  await key('Tab');
  await type('Train');
  await key('Enter');
  expect(textsOf(editor.now()).filter((text) => text !== '')).toEqual([
    'Trip',
    'Food',
    'Money',
    'Train',
  ]);
});
test('one that nothing was written in goes again with Escape', async () => {
  const editor = await open({ defaultDiagram: newDiagram() });
  await click('Make a mind map');
  await type('Trip');
  await key('Enter');
  await key('Tab');
  await key('Escape');
  expect(field()).toBeNull();
  expect(textsOf(editor.now())).toEqual(['Trip']);
});
test('the panel has the same as the keys', async () => {
  const editor = await open({ defaultDiagram: newDiagram() });
  await click('Make a mind map');
  await type('Trip');
  await key('Enter');
  const part = one('section[aria-label="Mind map"]');
  const names = Array.from(part.querySelectorAll('button'), (button) => button.textContent);
  expect(names).toEqual(['Add a branch (Tab)']);
  await key('Tab');
  await type('Food');
  await key('Enter');
  expect(textsOf(editor.now())).toContain('Food');
});
test('the mouse that a browser makes of a tap leaves the field open for letters', async () => {
  await open({ defaultDiagram: newDiagram() });
  await click('Make a mind map');
  const down = (target: Element | null): boolean => {
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    target?.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(down(canvas())).toBe(true);
  expect(down(field())).toBe(false);
  await type('Trip');
  await key('Enter');
  expect(down(canvas())).toBe(false);
});
test('who goes through the page with Tab gets through it, and adds nothing', async () => {
  const editor = await open({ defaultDiagram: newDiagram() });
  await click('Make a mind map');
  await type('Trip');
  await key('Enter');
  const before = document.createElement('button');
  document.body.prepend(before);
  before.focus();
  await key('Tab');
  canvas().focus();
  // The only shape is the last one, so the browser has the key
  expect(await key('Tab')).toBe(false);
  expect(textsOf(editor.now())).toEqual(['Trip']);
  // Another key says that they stay
  await key('ArrowRight');
  expect(await key('Tab')).toBe(true);
  before.remove();
});
