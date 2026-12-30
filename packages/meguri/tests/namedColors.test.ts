/** Colors with a name in the fields for colors, and what the keys do beside the drawing. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, open, press, shape, thing, thingsOf, titleOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const two = (): Promise<Opened> =>
  open({
    defaultDiagram: drawing([
      made(thingId('a'), [80, 40], { parent: thingId('layer') }),
      made(thingId('b'), [80, 40], {
        parent: thingId('layer'),
        box: { x: 200, y: 0, width: 80, height: 40 },
      }),
    ]),
  });
const look = (): HTMLElement => one('aside section[aria-label="Look"]');
const COLORS = '[role="group"][aria-label="Styles"]';
/** Presses a button among the colors for the fill, which are the first there. */
async function choose(name: string): Promise<void> {
  const popover = look().querySelector('[popover]');
  popover?.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState: 'open' }));
  await flush();
  const found = [...one(COLORS).querySelectorAll('button')];
  const button = found.find((el) => titleOf(el) === name || el.textContent.trim() === name);
  if (button === undefined) throw new Error(`no button ${name}`);
  button.click();
  await flush();
}

test('a fill gets a name where it is chosen, and another shape goes by that name', async () => {
  const editor = await two();
  await press(thing('a'), 20, 20);
  await choose('Make a style');
  const [style] = editor.now().styles?.colors ?? [];
  expect(style?.name).toBe('Color 1');
  await press(thing('b'), 220, 20);
  await choose('Color 1');
  expect(shape(editor.now(), 'b').styled?.fill).toBe(style?.id);
  expect(look().textContent).toContain('Color 1');
  await choose('Color 1');
  expect(shape(editor.now(), 'b').styled?.fill).toBeUndefined();
});

describe('after a press on a button of a panel', () => {
  const keyOn = async (target: Element, name: string): Promise<void> => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    await flush();
  };
  test('Delete and Escape mean what is chosen', async () => {
    const editor = await two();
    await press(thing('a'), 20, 20);
    await keyOn(one('aside section button'), 'Delete');
    expect(thingsOf(editor.now())).toHaveLength(1);
    await press(thing('b'), 220, 20);
    await keyOn(one('aside section button'), 'Escape');
    expect(document.querySelector('aside section[aria-label="Look"]')).toBeNull();
  });
  test('in a field they are its own', async () => {
    const editor = await two();
    await press(thing('a'), 20, 20);
    await keyOn(one('aside section input[type="number"]'), 'Delete');
    expect(thingsOf(editor.now())).toHaveLength(2);
  });
});
