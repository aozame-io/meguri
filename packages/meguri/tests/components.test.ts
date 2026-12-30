/** Components in the editor: the menu, the list, the panel and the keys. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { ThingId } from '../../core/src/brands';
import { richOf, type Shape } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import {
  canvas,
  clear,
  click,
  key,
  open,
  press,
  said,
  shape,
  thing,
  thingsOf,
} from './editorStage';

setupDom();
afterEach(clear);

const BUTTON: Shape = made(thingId('buy'), [80, 40], {
  parent: thingId('layer'),
  text: richOf('Buy'),
});
const copies = (things: readonly { id: string; copyOf?: string | undefined }[]): string[] =>
  things.flatMap(({ id, copyOf }) => (copyOf === undefined ? [] : [id]));

async function turnShadow(): Promise<void> {
  all('aside label')
    .find((el) => el.textContent.trim() === 'Shadow')
    ?.querySelector('input')
    ?.click();
  await flush();
}

test('a component from the menu, copies from the list, and a change that goes to them', async () => {
  const editor = await open({ defaultDiagram: drawing([BUTTON]) });
  expect(all('[aria-label="Components"]')).toHaveLength(0);
  await press(thing('buy'), 40, 20);
  await click('Order and groups');
  await click('Make a component');
  expect(shape(editor.now(), 'buy').component).toEqual({ name: '' });
  expect(said()).toContain('Component');
  const entry = one('[aria-label="Components"] li button');
  expect(entry.title).toBe('Buy');
  entry.click();
  await flush();
  const [copy = ''] = copies(thingsOf(editor.now()));
  expect(said()).toContain('Copy of “Buy”');
  await click('Show the component');
  expect(said()).toContain('1 of 2');
  await turnShadow();
  expect(shape(editor.now(), copy).look.shadow).toBe(true);
  const { x, y } = shape(editor.now(), copy).box;
  await press(thing(copy), x + 20, y + 20);
  await turnShadow();
  expect(shape(editor.now(), copy).look.shadow).toBe(false);
  await click('Undo its own changes');
  expect(shape(editor.now(), copy).look.shadow).toBe(true);
  await click('Detach the copy');
  expect(copies(thingsOf(editor.now()))).toEqual([]);
});

test('the name is written in the panel, and the keys make a component and end it', async () => {
  const editor = await open({ defaultDiagram: drawing([BUTTON]) });
  await press(thing('buy'), 40, 20);
  await key('k', { code: 'KeyK', ctrlKey: true, altKey: true });
  const field = one('aside [aria-label="Component"] input');
  if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
  field.value = 'Main button';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await waitFor(() => all('[aria-label="Components"] button[title="Main button"]').length === 1);
  canvas().focus();
  await key('b', { code: 'KeyB', ctrlKey: true, altKey: true });
  expect(shape(editor.now(), 'buy').component).toBeUndefined();
  expect(all('[aria-label="Components"]')).toHaveLength(0);
});

test('a variant is added below, and a copy is switched to it in the panel', async () => {
  const editor = await open({ defaultDiagram: drawing([BUTTON]) });
  await press(thing('buy'), 40, 20);
  await key('k', { code: 'KeyK', ctrlKey: true, altKey: true });
  await click('Add a variant');
  const variant = thingsOf(editor.now()).find(({ id }) => id !== 'buy')?.id ?? '';
  expect(shape(editor.now(), variant).component).toMatchObject({ name: 'Buy', kind: 'Variant 2' });
  await turnShadow();
  expect(all('[aria-label="Components"] li')).toHaveLength(1);
  one('[aria-label="Components"] li button').click();
  await flush();
  const [copy = ''] = copies(thingsOf(editor.now()));
  const select = one('aside section[aria-label="Component"] select');
  if (!(select instanceof HTMLSelectElement)) throw new TypeError('no field');
  expect([...select.options].map((option) => option.text)).toEqual(['Default', 'Variant 2']);
  select.value = variant;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(shape(editor.now(), copy)).toMatchObject({ copyOf: variant, look: { shadow: true } });
  await press(thing(variant), 5, 5);
  const row = all('aside section[aria-label="Component"] label').find(({ textContent }) =>
    textContent.startsWith('When pressed'),
  );
  const turns = row?.querySelector('select');
  if (!turns) throw new Error('no field');
  turns.value = 'buy';
  turns.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(shape(editor.now(), variant).component?.press).toBe(thingId('buy'));
  await click('Try the screens');
  // The window draws the screens a moment after it is open
  await waitFor(() => all('.meguri-play button').length > 0);
  expect(one('.meguri-play button').getAttribute('aria-label')).toBe('Buy');
});

const field = (label: string): HTMLInputElement => {
  const found = one(`aside section[aria-label="Component"] input[aria-label="${label}"]`);
  if (!(found instanceof HTMLInputElement)) throw new TypeError('no field');
  return found;
};
const write = async (label: string, text: string): Promise<void> => {
  const into = field(label);
  into.value = text;
  into.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};

test('a property is added to the variants, and a copy has a list for each', async () => {
  const editor = await open({ defaultDiagram: drawing([BUTTON]) });
  await press(thing('buy'), 40, 20);
  await key('k', { code: 'KeyK', ctrlKey: true, altKey: true });
  expect(all('aside input[aria-label="New property, like Size"]')).toHaveLength(0);
  await click('Add a variant');
  const variant = thingsOf(editor.now()).find(({ id }) => id !== 'buy')?.id ?? '';
  await click('Add a property');
  expect(one('section[aria-label="Component"]').textContent).toContain(
    'Type a name that no other property has.',
  );
  await write('New property, like Size', 'Size');
  await click('Add a property');
  await write('Size', 'Large');
  await write('Name of the property “Variant”', 'State');
  expect(shape(editor.now(), 'buy').component).toMatchObject({
    kindName: 'State',
    also: [{ name: 'Size', value: 'Default' }],
  });
  one('[aria-label="Components"] li button').click();
  await flush();
  const [copy = ''] = copies(thingsOf(editor.now()));
  const lists = all('aside section[aria-label="Component"] select');
  expect(lists).toHaveLength(2);
  const [, size] = lists;
  if (!(size instanceof HTMLSelectElement)) throw new TypeError('no field');
  size.value = 'Large';
  size.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(shape(editor.now(), copy).copyOf).toBe(thingId(variant));
  await press(thing(variant), 5, 5);
  await click('Remove the property “State”');
  expect(shape(editor.now(), variant).component).toMatchObject({ kind: 'Large', kindName: 'Size' });
});

test('components have their names over them, in short where there is no room, and not to a reader', async () => {
  const kind = (id: ThingId, name: string): Shape => ({
    ...BUTTON,
    id,
    component: { name: 'Button', set: thingId('s'), kind: name },
  });
  const main: Shape = { ...BUTTON, id: thingId('card'), component: { name: '' } };
  const things = [
    main,
    kind(thingId('a'), 'On'),
    kind(thingId('b'), 'Pressed for a long time'),
    BUTTON,
  ];
  const names = (): string[] =>
    all('[data-part="component"]').map((sign) => sign.textContent.trim());
  await open({ defaultDiagram: drawing(things) });
  expect(names()).toEqual(['Buy', 'Button: On', 'Pressed for…']);
  clear();
  // In a frame the name would lie on what is above it
  const frame: Shape = { ...BUTTON, id: thingId('frame'), container: true };
  await open({ defaultDiagram: drawing([frame, { ...main, parent: thingId('frame') }]) });
  expect(names()).toEqual(['']);
  clear();
  await open({ defaultDiagram: drawing(things), readOnly: true });
  expect(names()).toEqual([]);
});
