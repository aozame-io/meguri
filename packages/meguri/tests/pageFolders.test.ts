/** The groups of pages below the drawing. */
import { afterEach, expect, spyOn, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { newDiagram, newPage } from '../../core/src/model';
import { canvas, clear, click, open, pointer } from './editorStage';

setupDom();
afterEach(clear);

test('a page goes into a new group, which gets a name, is folded, and is broken up', async () => {
  const editor = await open();
  await click('Add a page');
  await click('Put in a new page group');
  const input = one('nav input');
  if (!(input instanceof HTMLInputElement)) throw new TypeError('no field');
  expect(input.value).toBe('Group 1');
  input.value = 'Orders';
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await flush();
  expect(editor.now().pages.map(({ folder }) => folder)).toEqual([undefined, 'Orders']);
  await click('Page 1');
  await click('Orders');
  expect(one('[aria-label="Orders"] [aria-expanded]').getAttribute('aria-expanded')).toBe('false');
  expect(all('[aria-label="Pages"] [data-entry^="page "]')).toHaveLength(1);
  await click('Orders');
  await click('Page 2');
  await click('Break up the page group');
  expect(editor.now().pages.map(({ folder }) => folder)).toEqual([undefined, undefined]);
});

test('a page is dragged beside one of a group, and is in it from then on', async () => {
  const pages = [newPage('Loose'), { ...newPage('Inside'), folder: 'Orders' }];
  const editor = await open({ diagram: { ...newDiagram(), pages } });
  const tab = (name: string): HTMLElement => {
    const found = all('nav [data-entry]').find((el) => el.textContent === name);
    if (found === undefined) throw new Error(`no page ${name}`);
    return found;
  };
  const over = spyOn(document, 'elementFromPoint').mockImplementation(() => tab('Inside'));
  pointer('pointerdown', tab('Loose'), [10, 10]);
  pointer('pointermove', canvas(), [700, 10]);
  await flush();
  // Every element is 800 wide here: that is on its right half
  expect(tab('Inside').dataset['drop']).toBe('after');
  pointer('pointerup', canvas(), [700, 10]);
  await flush();
  over.mockRestore();
  expect(editor.now().pages.map(({ name, folder }) => [name, folder])).toEqual([
    ['Inside', 'Orders'],
    ['Loose', 'Orders'],
  ]);
});
