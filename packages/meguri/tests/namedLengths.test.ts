/** Numbers of the panel that go by a length with a name. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const two = drawing([
  made(thingId('a'), [80, 40], { parent: thingId('layer') }),
  made(thingId('b'), [90, 40], {
    parent: thingId('layer'),
    box: { x: 200, y: 0, width: 90, height: 40 },
  }),
]);

test('a width gets a name beside its field, and another shape goes by it until it is typed over', async () => {
  const editor = await open({ defaultDiagram: two });
  const styled = (id: string) => shape(editor.now(), id).styled?.width;
  await press(thing('a'), 20, 20);
  const place = (): HTMLElement => one('aside section[aria-label="Position and size"]');
  const choose = async (title: string): Promise<void> => {
    const menu = place().querySelectorAll('details')[0];
    const item = [...(menu?.querySelectorAll('button') ?? [])].find((el) =>
      el.textContent.startsWith(title),
    );
    if (item === undefined) throw new Error(`no ${title}`);
    item.click();
    await flush();
  };
  expect(
    [...place().querySelectorAll('summary')].map((el) => el.getAttribute('aria-label')),
  ).toEqual(['Length for “Width”', 'Length for “Height”']);
  await choose('Make a style');
  const [length] = editor.now().styles?.lengths ?? [];
  expect(length).toMatchObject({ name: 'Length 1', length: 80 });
  await press(thing('b'), 220, 20);
  await choose('Length 1');
  expect(shape(editor.now(), 'b').box.width).toBe(80);
  expect(styled('b')).toBe(length?.id);
  const field = place().querySelector('details')?.parentElement?.querySelector('input');
  if (!field) throw new Error('no field');
  field.value = '100';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  expect([styled('a'), styled('b')]).toEqual([length?.id, undefined]);
});
