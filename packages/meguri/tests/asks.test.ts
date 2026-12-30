/** The panel of a component that says what its copies can change, and that of a copy. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { ThingId } from '../../core/src/brands';
import { plain, richOf, type Shape } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, click, open, press, shape, thing } from './editorStage';

setupDom();
afterEach(clear);

const says = (
  id: string,
  parent: ThingId,
  text: string,
  y: number,
  change: Partial<Shape> = {},
): Shape =>
  made(thingId(id), [60, 20], {
    parent,
    text: richOf(text),
    box: { x: 10, y, width: 60, height: 20 },
    ...change,
  });
const at = (x: number): Partial<Shape> => ({
  parent: thingId('layer'),
  container: true,
  box: { x, y: 0, width: 200, height: 150 },
});
const CARDS = drawing([
  says('star', thingId('layer'), 'S', 200, { component: { name: 'Star' } }),
  says('heart', thingId('layer'), 'H', 240, { component: { name: 'Heart' } }),
  made(thingId('card'), [200, 150], { ...at(0), component: { name: 'Card' } }),
  says('label', thingId('card'), 'Go', 10),
  says('icon', thingId('card'), 'S', 40, { copyOf: thingId('star') }),
  made(thingId('copy'), [200, 150], { ...at(300), copyOf: thingId('card') }),
  says('own-label', thingId('copy'), 'Go', 10, { copyOf: thingId('label') }),
  says('own-icon', thingId('copy'), 'S', 40, { copyOf: thingId('icon') }),
]);
const field = (part: string, label: string): HTMLInputElement | HTMLSelectElement | undefined =>
  all(`aside section[aria-label="${part}"] label`)
    .find((el) => el.textContent.startsWith(label))
    ?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select') ?? undefined;
async function give(part: string, label: string, value: string): Promise<void> {
  const found = field(part, label);
  if (found === undefined) throw new Error(`no field ${label}`);
  found.value = value;
  found.dispatchEvent(
    new Event(found.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  await flush();
}
async function tick(part: string, label: string): Promise<void> {
  field(part, label)?.click();
  await flush();
}
const ASKS = 'What copies can change';

test('names that are typed in the component are fields in its copies', async () => {
  const editor = await open({ diagram: CARDS });
  await press(thing('label'), 20, 15);
  await give(ASKS, 'Its words, as', 'Label');
  await give(ASKS, 'Show or hide it, as', 'With a label');
  expect(field(ASKS, 'Another component here')).toBeUndefined();
  await press(thing('icon'), 20, 45);
  await give(ASKS, 'Another component here', 'Icon');
  await press(thing('copy'), 480, 130);
  await give('Component', 'Label', 'Buy');
  await give('Component', 'Icon', 'heart');
  expect(plain(shape(editor.now(), 'own-label').text)).toBe('Buy');
  expect(plain(shape(editor.now(), 'own-icon').text)).toBe('H');
  expect(plain(shape(editor.now(), 'icon').text)).toBe('S');
  await tick('Component', 'With a label');
  expect(shape(editor.now(), 'own-label').hidden).toBe(true);
  expect(shape(editor.now(), 'label').hidden).toBe(false);
  await click('Undo');
  expect(shape(editor.now(), 'own-label').hidden).toBe(false);
  // An empty name asks for nothing
  await press(thing('label'), 20, 15);
  await give(ASKS, 'Its words, as', '');
  await press(thing('copy'), 480, 130);
  expect(field('Component', 'Label')).toBeUndefined();
});
test('a frame in a component can be a place that copies fill', async () => {
  const [page] = CARDS.pages;
  if (page === undefined) throw new Error('no page');
  const place = says('place', thingId('card'), '', 80, { container: true });
  const editor = await open({
    diagram: { ...CARDS, pages: [{ ...page, things: [...page.things, place] }] },
  });
  await press(thing('place'), 20, 85);
  await tick(ASKS, 'Copies put in here');
  expect(shape(editor.now(), 'place').asks?.slot).toBe(true);
  await tick(ASKS, 'Copies put in here');
  expect(shape(editor.now(), 'place').asks).toBeUndefined();
  await press(thing('star'), 20, 205);
  expect(field(ASKS, 'Copies put in here')).toBeUndefined();
});
test('a component explains itself to those who use its copies, with a link that leads to a page', async () => {
  await open({ diagram: CARDS });
  const link = (): Element | null =>
    one('aside section[aria-label="Component"]').querySelector('a');
  await press(thing('card'), 180, 130);
  await give('Component', 'Description', 'For the shop');
  await give('Component', 'Web page about it', 'https://example.com/card');
  await press(thing('copy'), 480, 130);
  expect(one('aside section[aria-label="Component"]').textContent).toContain('For the shop');
  expect(link()?.getAttribute('href')).toBe('https://example.com/card');
  await press(thing('card'), 180, 130);
  // oxlint-disable-next-line no-script-url -- リンクにならないことを確かめる
  await give('Component', 'Web page about it', 'javascript:alert(1)');
  await press(thing('copy'), 480, 130);
  expect(link()).toBeNull();
});
