/** Words, switches and modes in the format panel. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { ModeId, sure } from '../../core/src/brands';
import { plain, type Diagram } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { canvas, clear, click, key, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const HOME = { parent: thingId('layer') };
const PAIR = drawing([
  made(thingId('frame'), [200, 100], { ...HOME, container: true }),
  made(thingId('a'), [80, 40], { parent: thingId('frame'), text: [{ text: 'Buy' }] }),
  made(thingId('b'), [80, 40], {
    ...HOME,
    box: { x: 300, y: 0, width: 80, height: 40 },
    text: [{ text: 'Buy' }],
  }),
]);
const part = (): Element => one('aside section[aria-label="Styles"]');
async function pick(title: string): Promise<void> {
  const item = [...part().querySelectorAll('button')].find((el) => el.textContent.trim() === title);
  if (item === undefined) throw new Error(`no item ${title}`);
  item.click();
  await flush();
}
const field = (
  label: string,
): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | undefined =>
  all('aside section[aria-label="Styles"] label')
    .find((el) => el.textContent.startsWith(label))
    ?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input, select, textarea',
    ) ?? undefined;
async function give(label: string, value: string): Promise<void> {
  const found = field(label);
  if (found === undefined) throw new Error(`no field ${label}`);
  found.value = value;
  found.dispatchEvent(
    new Event(found.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  await flush();
}
const nothing = async (): Promise<void> => {
  canvas().focus();
  await key('Escape');
};
const textsOf = (diagram: Diagram): string[] =>
  ['a', 'b'].map((id) => plain(shape(diagram, id).text));

test('words are made of a shape, given to another one, and changed for both', async () => {
  const editor = await open({ diagram: PAIR });
  await press(thing('b'), 320, 20);
  await pick('Words');
  const [style] = editor.now().styles?.words ?? [];
  expect(style).toMatchObject({ name: 'Words 1', words: 'Buy' });
  await press(thing('a'), 20, 20);
  await give('Words', style?.id ?? '');
  await nothing();
  await give('Words', 'Order\nnow');
  expect(textsOf(editor.now())).toEqual(['Order\nnow', 'Order\nnow']);
  await click('Undo');
  expect(textsOf(editor.now())).toEqual(['Buy', 'Buy']);
  expect(field('Words')?.value).toBe('Buy');
});
test('a switch hides what goes by it', async () => {
  const editor = await open({ diagram: PAIR });
  await press(thing('b'), 320, 20);
  await pick('Shown or hidden');
  await nothing();
  field('Shown')?.click();
  await flush();
  expect(shape(editor.now(), 'b').hidden).toBe(true);
  field('Shown')?.click();
  await flush();
  expect(shape(editor.now(), 'b').hidden).toBe(false);
});
test('a mode has its own values, for the drawing or for one frame', async () => {
  const editor = await open({ diagram: PAIR });
  await press(thing('b'), 320, 20);
  expect(field('Mode in here')).toBeUndefined();
  await pick('Words');
  const id = editor.now().styles?.words?.[0]?.id ?? '';
  await press(thing('a'), 20, 20);
  await give('Words', id);
  await nothing();
  expect(field('Mode')).toBeUndefined();
  await pick('Mode');
  const mode = editor.now().styles?.mode ?? '';
  expect(field('Mode')?.value).toBe(mode);
  expect(part().textContent).toContain('is for “Mode 1”');
  const name = one('input[aria-label="Name of the mode “Mode 1”"]');
  if (!(name instanceof HTMLInputElement)) throw new TypeError('no field');
  name.value = 'German';
  name.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  expect(editor.now().styles?.modes).toEqual([{ id: sure(ModeId, mode), name: 'German' }]);
  await give('Words', 'Kaufen');
  expect(textsOf(editor.now())).toEqual(['Kaufen', 'Kaufen']);
  await give('Mode', '');
  expect(textsOf(editor.now())).toEqual(['Buy', 'Buy']);
  expect(field('Words')?.value).toBe('Buy');
  await press(thing('frame'), 180, 90);
  await give('Mode in here', mode);
  expect(textsOf(editor.now())).toEqual(['Kaufen', 'Buy']);
  await nothing();
  await give('Mode', mode);
  await click('Delete the mode “German”');
  expect(editor.now().styles?.modes).toBeUndefined();
  expect(field('Mode')).toBeUndefined();
  expect(textsOf(editor.now())).toEqual(['Buy', 'Buy']);
});
