/** The window that goes along the lines of the drawing. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, named, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { clear, click, key, open, press, thing, tool } from './editorStage';

setupDom();
afterEach(clear);
beforeAll(() => {
  // happy-dom draws no windows
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
});

const box = (id: string, x: number): string =>
  vertex(id, id, 'html=1;', `x="${String(x)}" y="40" width="100" height="40"`);
const line = (from: string, to: string): string =>
  `<mxCell id="${from}-${to}" style="html=1;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
const three = (): Promise<Diagram> =>
  readDrawio(
    fileOf(
      cells([box('a', 0), box('b', 200), box('c', 400), line('a', 'b'), line('b', 'c')].join('')),
    ),
  );
const near = (): string[] =>
  all('dialog [data-thing]').map((found) => found.dataset['thing'] ?? '');
const shown = async (label: string): Promise<void> => {
  await tool(label);
  await waitFor(() => near().length > 0);
  await flush();
};

test('goes from the chosen shape to the next, further and back, and shows it on the page', async () => {
  const opened = await open({ defaultDiagram: await three() });
  await press(thing('a'), 50, 60);
  await shown('Follow the lines');
  expect(near()).toEqual(['a', 'b', 'a-b']);
  expect(one('dialog [role="status"]').textContent).toBe('a 0 in, 1 out');
  await click('Show more');
  await waitFor(() => near().length === 5);
  expect(named('Show more').hasAttribute('disabled')).toBe(true);
  one('dialog [role="application"]').focus();
  await key('Tab');
  expect(all('dialog[open] [role="status"]').at(-1)?.textContent).toBe('Rectangle “b”, 2 of 5');
  await key('Enter');
  expect(one('dialog [role="status"]').textContent).toBe('b 1 in, 1 out');
  await click('Back');
  expect(one('dialog [role="status"]').textContent).toBe('a 0 in, 1 out');
  await click('Show less');
  await waitFor(() => near().length === 3);
  one('dialog [role="application"]').focus();
  await key('Tab');
  await key('Enter');
  await click('Show on the page');
  await waitFor(() => all('dialog [data-thing]').length === 0);
  expect(all('[role="status"]').at(-1)?.textContent).toBe('Rectangle “b”, 2 of 5');
  expect(opened.edits()).toBe(0);
});
test('shows only where the lines lead, also in a drawing that is only looked at', async () => {
  await open({ defaultDiagram: await three(), readOnly: true });
  await shown('Follow the lines');
  expect(near()).toEqual(['b', 'a', 'c', 'a-b', 'b-c']);
  const way = one('dialog select');
  if (!(way instanceof HTMLSelectElement)) throw new Error('no list');
  way.value = 'out';
  way.dispatchEvent(new Event('change', { bubbles: true }));
  await waitFor(() => near().length === 3);
  expect(near()).toEqual(['b', 'c', 'b-c']);
});
test('there is no button where no line joins two shapes', async () => {
  await open({ defaultDiagram: await readDrawio(fileOf(cells(box('a', 0)))) });
  expect(all('[aria-label="Follow the lines"]')).toEqual([]);
});
