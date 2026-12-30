/** The panel for reading, and the ways that Alt shows on the drawing. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { canvas, clear, click, onScreen, open, pointer, press, thing, tool } from './editorStage';

setupDom();
afterEach(clear);

const pair = drawing([
  made(thingId('a'), [100, 40], {
    parent: thingId('layer'),
    box: { x: 0, y: 0, width: 100, height: 40 },
  }),
  made(thingId('b'), [100, 40], {
    parent: thingId('layer'),
    box: { x: 130, y: 0, width: 100, height: 40 },
  }),
]);
const panel = (): string => one('aside[aria-label="Measures and CSS"]').textContent;
const numbers = (): string[] => all('[data-part="number"]').map((el) => el.textContent);
const over = async (id: string, x: number, y: number, altKey = true): Promise<void> => {
  pointer('pointermove', thing(id), onScreen(x, y), { altKey });
  await flush();
};
const alt = async (name: 'keydown' | 'keyup'): Promise<void> => {
  canvas().dispatchEvent(new KeyboardEvent(name, { key: 'Alt', bubbles: true, cancelable: true }));
  await flush();
};

describe.each([true, false])('read only: %p', (readOnly) => {
  test('the panel has the size and the CSS of what is chosen', async () => {
    const editor = await open({ defaultDiagram: pair, readOnly });
    await tool('Measures and CSS');
    expect(panel()).toContain('Choose a shape');
    await press(thing('a'), 50, 20);
    expect(panel()).toContain('100 px');
    expect(one('pre').textContent).toContain('width: 100px;');
    await press(thing('b'), 180, 20, { shiftKey: true });
    expect(panel()).toContain('Right30 px');
    expect(all('pre')).toHaveLength(0);
    expect(editor.edits()).toBe(0);
  });
  test('Alt over another shape shows how far it is, with the key or with the mouse', async () => {
    await open({ defaultDiagram: pair, readOnly });
    await press(thing('a'), 50, 20);
    await over('b', 180, 20, false);
    expect(numbers()).toEqual([]);
    await alt('keydown');
    expect(numbers()).toEqual(['30']);
    await alt('keyup');
    expect(numbers()).toEqual([]);
    await over('b', 180, 20);
    expect(numbers()).toEqual(['30']);
    await over('a', 50, 20);
    expect(numbers()).toEqual([]);
  });
});

test('the button copies the CSS', async () => {
  const taken: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText(text: string) {
        taken.push(text);
        return Promise.resolve();
      },
    },
  });
  await open({ defaultDiagram: pair });
  await press(thing('a'), 50, 20);
  await tool('Measures and CSS');
  await click('Copy CSS');
  expect(taken).toEqual([one('pre').textContent]);
  await waitFor(() => panel().includes('Copied'));
});
