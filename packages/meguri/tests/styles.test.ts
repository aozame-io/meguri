/** Styles in the format panel: made of a shape, used by another, and changed for both. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { canvas, clear, click, key, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

test('a style of a text is used by another shape, and changed for both', async () => {
  const editor = await open({
    defaultDiagram: drawing([
      made(thingId('a'), [80, 40], { parent: thingId('layer') }),
      made(thingId('b'), [80, 40], {
        parent: thingId('layer'),
        box: { x: 200, y: 0, width: 80, height: 40 },
      }),
    ]),
  });
  await press(thing('a'), 20, 20);
  const item = [...one('aside section[aria-label="Styles"]').querySelectorAll('button')].find(
    (el) => el.textContent.trim() === 'Text',
  );
  item?.click();
  await flush();
  const { texts = [] } = editor.now().styles ?? {};
  expect(texts.map(({ name }) => name)).toEqual(['Text 1']);
  // Its name is there to be typed over
  await new Promise((resolve) => {
    setTimeout(resolve, 5);
  });
  const field = one('aside section[aria-label="Styles"] input');
  if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
  expect(document.activeElement).toBe(field);
  field.value = 'Heading';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  expect(editor.now().styles?.texts.map(({ name }) => name)).toEqual(['Heading']);
  await press(thing('b'), 220, 20);
  const select = one('aside section[aria-label="Styles"] select');
  if (!(select instanceof HTMLSelectElement)) throw new TypeError('no field');
  select.value = texts[0]?.id ?? '';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  canvas().focus();
  await key('Escape');
  const bold = one('aside [role="group"][aria-label="Heading"] button[aria-label="Bold"]');
  bold.click();
  await flush();
  expect(['a', 'b'].map((id) => shape(editor.now(), id).textLook.bold)).toEqual([true, true]);
  const add = async (kind: string): Promise<void> => {
    const kinds = [...one('aside section[aria-label="Styles"]').querySelectorAll('button')];
    kinds.find((el) => el.textContent.trim() === kind)?.click();
    await flush();
  };
  await add('Length');
  expect(editor.now().styles?.lengths).toMatchObject([{ name: 'Length 1', length: 16 }]);
  await add('Color');
  expect(editor.now().styles?.colors).toHaveLength(1);
  await click('Delete the style “Heading”');
  expect(editor.now().styles?.texts).toEqual([]);
  expect(all('aside [role="group"][aria-label="Heading"]')).toHaveLength(0);
});
