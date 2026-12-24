/** The list of what is on the page, in the panel on the left. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { richOf } from '../../core/src/model';
import { drawing, frame, made } from '../../core/tests/stackSamples';
import { clear, click, open, press, shape, thing, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

const page = () =>
  drawing([
    made('back', [80, 40], { parent: 'layer', text: richOf('Back') }),
    frame({ stack: undefined }),
    made('in', [80, 40], { text: richOf('Inside\nmore') }),
  ]);
const names = (): string[] => all('[data-entry]').map((line) => line.textContent.trim());
const chosen = (): number => all('[data-part="frame"]').length;
const contents = async (): Promise<void> => {
  all('[role="tab"]')
    .find((tab) => tab.textContent === 'Contents')
    ?.click();
  await flush();
};
const lineOf = (id: string): HTMLElement => {
  const line = one(`[data-entry="${id}"]`).closest<HTMLElement>('[role="treeitem"]');
  if (line === null) throw new Error('no line');
  return line;
};
const keyOn = async (id: string, key: string, altKey = false): Promise<void> => {
  lineOf(id).dispatchEvent(new KeyboardEvent('keydown', { key, altKey, bubbles: true }));
  await flush();
};

test('things are chosen in the list, and what is chosen on the drawing is opened there', async () => {
  await open({ defaultDiagram: page() });
  await contents();
  expect(names()).toEqual(['Rectangle', 'Back']);
  await click('Back');
  expect(chosen()).toBe(1);
  await press(thing('in'), 110, 60);
  expect(names()).toEqual(['Rectangle', 'Inside', 'Back']);
  expect(lineOf('in').getAttribute('aria-selected')).toBe('true');
});

test('a line is hidden and locked, and can then not be chosen', async () => {
  const editor = await open({ defaultDiagram: page() });
  await contents();
  await click('Back');
  await click('Lock “Back”');
  expect(shape(editor.now(), 'back').locked).toBe(true);
  expect(chosen()).toBe(0);
  await click('Back');
  expect(chosen()).toBe(0);
  await click('Lock “Back”');
  await click('Hide “Back”');
  expect(shape(editor.now(), 'back')).toMatchObject({ locked: false, hidden: true });
  await click('Hide “Back”');
  await click('Back');
  expect(chosen()).toBe(1);
});

test('the keys go through the list, choose, and change the order', async () => {
  const editor = await open({ defaultDiagram: page() });
  await contents();
  await keyOn('frame', 'ArrowRight');
  expect(names()).toEqual(['Rectangle', 'Inside', 'Back']);
  await keyOn('in', 'Enter');
  expect(lineOf('in').getAttribute('aria-selected')).toBe('true');
  await keyOn('frame', 'ArrowDown', true);
  expect(thingsOf(editor.now()).map(({ id }) => id)).toEqual(['frame', 'back', 'in']);
  await keyOn('frame', 'ArrowDown', true);
  expect(editor.edits()).toBe(1);
});
