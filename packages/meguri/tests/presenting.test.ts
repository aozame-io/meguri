/** The window that shows the pages to others. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { cells, vertex } from '../../core/tests/samples';
import { clear, click, key, open, press } from './editorStage';

setupDom();
let three: Diagram;
beforeAll(async () => {
  // happy-dom draws no windows
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  const at = 'x="0" y="0" width="100" height="40"';
  const link = `<UserObject id="a" label="To the third" link="data:page/id,p2"><mxCell style="" vertex="1" parent="1"><mxGeometry ${at} as="geometry"/></mxCell></UserObject>`;
  three = await readDrawio(
    `<mxfile>${[link, vertex('b', 'Two', '', at), vertex('c', 'Three', '', at)]
      .map(
        (inside, i) =>
          `<diagram id="p${String(i)}" name="Page ${String(i + 1)}">${cells(inside)}</diagram>`,
      )
      .join('')}</mxfile>`,
  );
});
afterEach(clear);

const WINDOW = 'dialog[aria-label="Present the pages"]';
const present = async (): Promise<void> => {
  await click('File');
  await click('Present the pages');
  await waitFor(() => things().length > 0);
  await flush();
};
const things = (): string[] =>
  all(`${WINDOW} [data-thing]`).map((found) => found.dataset['thing'] ?? '');
const at = (): string => one(`${WINDOW} [role="group"] [role="status"]`).textContent;
const turn = async (name: string, mods: KeyboardEventInit = {}): Promise<string> => {
  await key(name, mods);
  await flush();
  return at();
};

test('turns the pages with the keys and the buttons, from the page that is shown', async () => {
  const editor = await open({ defaultDiagram: three });
  await click('Page 2');
  await present();
  expect(at()).toBe('2 of 3: Page 2');
  expect(things()).toEqual(['b']);
  expect(await turn('ArrowRight')).toBe('3 of 3: Page 3');
  expect(await turn('PageDown')).toBe('3 of 3: Page 3');
  expect(one('[aria-label="Next page"]')).toHaveProperty('disabled', true);
  expect(await turn(' ', { shiftKey: true })).toBe('2 of 3: Page 2');
  expect(await turn('Home')).toBe('1 of 3: Page 1');
  expect(await turn('End')).toBe('3 of 3: Page 3');
  await click('Previous page');
  expect(at()).toBe('2 of 3: Page 2');
  one('[aria-label="Previous page"]').focus();
  expect(await turn('ArrowRight')).toBe('3 of 3: Page 3');
  expect(editor.edits()).toBe(0);
});

test('a press on a link leads to its page, and nothing can be changed', async () => {
  const editor = await open({ defaultDiagram: three, readOnly: true });
  await present();
  await press(one(`${WINDOW} [data-thing="a"]`), 50, 20);
  await waitFor(() => at() === '3 of 3: Page 3');
  expect(things()).toEqual(['c']);
  await key('Delete');
  expect(things()).toEqual(['c']);
  expect(editor.edits()).toBe(0);
});
