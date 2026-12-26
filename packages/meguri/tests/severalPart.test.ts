/** The panel and the menu for several things at once. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { plain } from '../../core/src/model';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, click, key, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const place = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="80" height="40"`;
const opened = async (): Promise<Opened> =>
  open({
    defaultDiagram: await readDrawio(
      fileOf(
        cells(
          vertex('a', 'One', 'fillColor=#ff0000;', place(0, 0)) +
            vertex('b', 'Two', '', place(100, 0)) +
            vertex('c', 'Three', 'fillColor=#ff0000;', place(300, 10)),
        ),
      ),
    ),
  });
const field = (label: string): HTMLInputElement | HTMLTextAreaElement => {
  const row = all('label').find((one) => one.querySelector('span')?.textContent.trim() === label);
  const found = row?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
  if (found === null || found === undefined) throw new Error(`no field ${label}`);
  return found;
};
async function give(label: string, value: string): Promise<void> {
  const to = field(label);
  to.value = value;
  to.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
}
const chooseAll = async (): Promise<void> => {
  canvas().focus();
  await key('a', { ctrlKey: true });
};
const PART = 'section[aria-label="Text and names of all"]';

test('one gap for all: the field is empty while they differ', async () => {
  const { now } = await opened();
  await chooseAll();
  expect(field('Gap across').value).toBe('');
  expect(all('label').some(({ textContent }) => textContent.includes('Gap down'))).toBe(false);
  await give('Gap across', '30');
  expect(['a', 'b', 'c'].map((id) => shape(now(), id).box.x)).toEqual([0, 110, 220]);
  expect(field('Gap across').value).toBe('30');
});
test('one text for all, that a step back takes away again', async () => {
  const { now } = await opened();
  await chooseAll();
  const text = field('Text');
  expect([text.value, text.getAttribute('placeholder')]).toEqual(['', 'They differ']);
  await give('Text', 'Same');
  expect(['a', 'b', 'c'].map((id) => plain(shape(now(), id).text))).toEqual([
    'Same',
    'Same',
    'Same',
  ]);
  await click('Undo');
  await waitFor(() => field('Text').value === '');
  expect(plain(shape(now(), 'b').text)).toBe('Two');
});
test('names in a row, once the button is pressed', async () => {
  const { now, edits } = await opened();
  await chooseAll();
  await give('Names', 'Card ##');
  expect(edits()).toBe(0);
  await click('Give names');
  expect(['a', 'b', 'c'].map((id) => shape(now(), id).name)).toEqual([
    'Card 01',
    'Card 02',
    'Card 03',
  ]);
});
test('is there for several things only', async () => {
  await opened();
  await press(thing('a'), 40, 20);
  expect(all(PART)).toHaveLength(0);
  await chooseAll();
  expect(all(PART)).toHaveLength(1);
});
test('the menu chooses all that have the same fill', async () => {
  await opened();
  await press(thing('a'), 40, 20);
  await click('Order and groups');
  await click('Select all with this fill');
  expect(all('[data-part="frame"]')).toHaveLength(2);
  expect(all(PART)).toHaveLength(1);
});
