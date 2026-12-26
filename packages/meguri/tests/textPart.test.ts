/** What a text does beyond how its letters look, in the format panel. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { TextLook } from '../../core/src/model';
import { BOX, cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, key, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const opened = async (value = 'One', style = ''): Promise<() => TextLook> => {
  const { now } = await open({
    defaultDiagram: await readDrawio(fileOf(cells(vertex('a', value, `html=1;${style}`, BOX)))),
  });
  await press(thing('a'), 60, 30);
  return () => shape(now(), 'a').textLook;
};
const PART = 'section[aria-label="Text"]';
async function give(label: string, value: string): Promise<void> {
  const row = all(`${PART} label`).find((it) => it.textContent.trim().startsWith(label));
  const to = row?.querySelector('input, select');
  if (!(to instanceof HTMLInputElement || to instanceof HTMLSelectElement))
    throw new TypeError(`no field ${label}`);
  to.value = value;
  const kind = to instanceof HTMLSelectElement ? 'change' : 'input';
  to.dispatchEvent(new Event(kind, { bubbles: true }));
  await flush();
}
const lines = (): (string | null)[] =>
  [...thing('a').querySelectorAll('tspan')].map((it) => it.getAttribute('text-decoration'));
/** Those that are shapes of their own. */
const shapes = (): number => thing('a').querySelectorAll('path[fill="none"]').length;

test('a kind of underline comes with the line, and the usual one leaves it', async () => {
  const look = await opened();
  await give('Kind of underline', 'wavy');
  expect(look()).toMatchObject({ underline: true, underlineAs: 'wavy' });
  expect([lines(), shapes()]).toEqual([[null], 1]);
  await give('Kind of underline', 'plain');
  expect(look().underline).toBe(true);
  expect(look().underlineAs).toBeUndefined();
  expect([lines(), shapes()]).toEqual([['underline'], 0]);
  canvas().focus();
  await key('z', { ctrlKey: true });
  await key('z', { ctrlKey: true });
  expect(look().underline).toBe(false);
});
test('where one word has a line already, the others get none', async () => {
  const look = await opened('One &lt;u&gt;two&lt;/u&gt;');
  await give('Kind of underline', 'double');
  expect(look()).toMatchObject({ underline: false, underlineAs: 'double' });
  expect(shapes()).toBe(1);
});
test('the field for writing has the same line', async () => {
  await opened('One', 'fontStyle=4;meguriUnderline=dotted;');
  canvas().focus();
  await key('F2');
  const field = one('[role="application"] [role="textbox"]');
  const span = field.querySelector<HTMLElement>('[data-letters]');
  expect(span?.style.textDecoration).toBe('underline dotted');
});
test('case and the room between paragraphs are as usual again with their first values', async () => {
  const look = await opened('one');
  await give('Case', 'upper');
  await give('Paragraph spacing', '8');
  expect(look()).toMatchObject({ letterCase: 'upper', paragraphGap: 8 });
  expect(thing('a').textContent).toContain('ONE');
  await give('Case', 'typed');
  await give('Paragraph spacing', '0');
  expect([look().letterCase, look().paragraphGap]).toEqual([undefined, undefined]);
});
test('a cut text is asked for its lines, and no other one', async () => {
  const look = await opened();
  const isAsked = (): boolean => one(PART).textContent.includes('Most lines');
  expect(isAsked()).toBe(false);
  await give('Without room', 'cut');
  await give('Most lines', '2');
  expect(look()).toMatchObject({ long: 'cut', maxLines: 2 });
  await give('Without room', 'shrink');
  expect([look().long, look().maxLines, isAsked()]).toEqual(['shrink', undefined, false]);
});
