/** The window of the speaker: what it shows, and that it goes along with the pages. */
import { afterEach, beforeAll, expect, spyOn, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { newSlide } from '../../core/src/editor/slides';
import { newDiagram, type Diagram } from '../../core/src/model';
import { SLIDE_SIZES } from '../../core/src/slide';
import { clear, click, open } from './editorStage';

setupDom();
beforeAll(() => {
  // happy-dom draws no windows
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
});
afterEach(clear);

const NOTES = 'Say hello.\nThen begin.';
const deck: Diagram = {
  ...newDiagram(),
  pages: [
    { ...newSlide('One', SLIDE_SIZES.wide, 'content'), notes: NOTES },
    newSlide('Two', SLIDE_SIZES.wide, 'content'),
  ],
};
const present = async (): Promise<void> => {
  await open({ defaultDiagram: deck });
  await click('File');
  await click('Present the pages');
  await waitFor(() => all('[aria-label="Speaker view"]:not([disabled])').length === 1);
  await flush();
};
const at = (): string =>
  one('dialog[aria-label="Present the pages"] [role="group"] [role="status"]').textContent;

test('it shows the notes and the next page, and turns the pages for all', async () => {
  const page = document.implementation.createHTMLDocument();
  let isClosed = false;
  const other = Object.assign(new EventTarget(), {
    document: page,
    close() {
      isClosed = true;
    },
  });
  const opening = spyOn(globalThis, 'open').mockReturnValue(other as unknown as Window);
  await present();
  await click('Speaker view');
  const said = (): string | undefined => page.querySelector('section')?.textContent;
  await waitFor(() => said() === NOTES);
  expect(page.querySelector('time')?.textContent).toMatch(/^0:0\d$/u);
  expect(page.querySelector('[role="status"]')?.textContent).toBe('1 of 2: One');
  expect(page.querySelectorAll('img[src^="data:image/svg+xml"]')).toHaveLength(2);

  page.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
  await waitFor(() => at() === '2 of 2: Two');
  await waitFor(() => said() === 'No notes for this page.');
  expect(page.body.textContent).toContain('This is the last page.');

  await click('Speaker view');
  await waitFor(() => isClosed);
  opening.mockRestore();
});

test('it says when the browser opens no window', async () => {
  const opening = spyOn(globalThis, 'open').mockReturnValue(null);
  await present();
  await click('Speaker view');
  await waitFor(() => all('[role="alert"]').length === 1);
  expect(one('[role="alert"]').textContent).toContain('Allow pop-ups');
  opening.mockRestore();
});

test('the notes are written in the format panel', async () => {
  const editor = await open({ defaultDiagram: deck });
  const field = one('section[aria-label="Speaker notes"] textarea');
  expect(field).toHaveProperty('value', NOTES);
  Object.assign(field, { value: 'Another' });
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  expect(editor.now().pages[0]?.notes).toBe('Another');
});
