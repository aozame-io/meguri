/** The part of the panel that gives a shape another form. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { plain } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { clear, click, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const PART = '[aria-label="Format"] section[aria-label="Shape"]';
const forms = (): string[] =>
  all(`${PART} button[title]`)
    .map((button) => button.getAttribute('aria-label') ?? '')
    // Of the field itself
    .filter((name) => name !== 'Clear');
const look = async (words: string): Promise<void> => {
  const field = one(`${PART} input`);
  if (!(field instanceof HTMLInputElement)) throw new Error('no field');
  field.value = words;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const pair = async () => open({ defaultDiagram: await readDrawio(fileOf(cells(PAIR))) });

test('finds a form by its name and gives it to the shape, with its text, place and lines', async () => {
  const { now } = await pair();
  const before = shape(now(), 'a');
  await press(thing('a'), 100, 70);
  await click('Change the shape');
  expect(forms().length).toBeGreaterThan(50);
  // What holds others is no form for one shape
  expect(forms()).not.toContain('Container');
  await look('cylin');
  expect(forms()).toEqual(['Cylinder']);
  one(`${PART} button[aria-label="Cylinder"]`).click();
  await flush();
  const after = shape(now(), 'a');
  expect(after.shape).toBe('cylinder');
  expect([plain(after.text), after.box]).toEqual([plain(before.text), before.box]);
  expect(now().pages[0]?.things.find(({ id }) => id === 'l')).toMatchObject({
    from: { thing: 'a' },
  });
});
test('says so when no form has that name, and has them all again the next time', async () => {
  await pair();
  await press(thing('a'), 100, 70);
  await click('Change the shape');
  await look('no such form');
  expect(forms()).toEqual([]);
  expect(one(`${PART} [role="status"]`).textContent).not.toBe('');
  await click('Change the shape');
  expect(all(`${PART} input`)).toHaveLength(0);
  await click('Change the shape');
  expect(forms().length).toBeGreaterThan(50);
});
test('is not there for a line, which has no form', async () => {
  await pair();
  await press(thing('l'), 230, 70);
  expect(all(PART)).toHaveLength(0);
});
