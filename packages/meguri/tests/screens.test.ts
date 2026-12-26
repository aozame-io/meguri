/** Real screens in the editor: what the prop `screens` makes for the data of a shape. */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { BOX, cells, fileOf } from '../../core/tests/samples';
import { canvas, clear, onScreen, open, press, thing, thingsOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const withScreen = (): Promise<Diagram> =>
  readDrawio(
    fileOf(
      cells(
        `<UserObject id="a" label="One" screen="sign-in"><mxCell style="html=1;" vertex="1" parent="1"><mxGeometry ${BOX} as="geometry"/></mxCell></UserObject>`,
      ),
    ),
  );
const screens = (name: string): HTMLElement => {
  const made = document.createElement('p');
  made.textContent = `screen ${name}`;
  return made;
};

/** At a point of the sheet. */
const doubleClick = (x: number, y: number): void => {
  const [clientX, clientY] = onScreen(x, y);
  canvas().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX, clientY }));
};

test.each(['json', 'drawio'] as const)(
  'a saved file (%p) shows the screen of its data',
  async (format) => {
    const diagram = await readDiagram(writeDiagram({ ...(await withScreen()), format }));
    await open({ diagram, screens });
    expect(all('.meguri-screen').map((place) => place.textContent)).toEqual(['screen sign-in']);
  },
);
test('a double click goes into the screen, and types no text', async () => {
  await open({ diagram: await withScreen(), screens });
  await press(thing('a'), 60, 60);
  doubleClick(60, 30);
  await flush();
  expect(one('.meguri-screen').inert).toBe(false);
  expect(all('[role="application"] [role="textbox"]')).toEqual([]);
});
test('a double click on the name beside a screen changes the name', async () => {
  await open({ diagram: await withScreen(), screens });
  await press(thing('a'), 60, 60);
  doubleClick(60, -10);
  await flush();
  expect(one('.meguri-screen').inert).toBe(true);
  expect(all('[role="application"] [role="textbox"]')).toHaveLength(1);
});
test('without the prop there is no screen, and the shape is as usual', async () => {
  await open({ diagram: await withScreen() });
  expect(thing('a').textContent).toContain('One');
  expect(all('.meguri-screens')).toEqual([]);
});

describe('choosing a screen in the panel', () => {
  const screenList = [
    { name: 'sign-in', title: 'Sign in', group: 'Start' },
    { name: 'home', title: 'Home' },
  ];
  beforeAll(() => {
    // happy-dom has no popovers; the list of the field is one
    Object.assign(HTMLElement.prototype, {
      showPopover: () => undefined,
      hidePopover: () => undefined,
    });
  });
  const field = (): HTMLInputElement => {
    const [found] = all('section[aria-label="Screen"] input[role="combobox"]');
    if (!(found instanceof HTMLInputElement)) throw new Error('no field for the screen');
    return found;
  };
  const typed = async (text: string): Promise<void> => {
    field().focus();
    field().value = text;
    field().dispatchEvent(new InputEvent('input', { bubbles: true }));
    await flush();
  };
  const dataNow = ({ now }: Opened): unknown => thingsOf(now()).find(({ id }) => id === 'a')?.data;

  test('shows the title of the screen, and puts another into the shape', async () => {
    const opened = await open({ diagram: await withScreen(), screens, screenList });
    await press(thing('a'), 60, 60);
    expect(field().value).toBe('Sign in');
    await typed('Hom');
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await flush();
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await flush();
    expect(dataNow(opened)).toEqual([{ name: 'screen', value: 'home' }]);
    expect(opened.edits()).toBe(1);
    expect(all('.meguri-screen').map((place) => place.textContent)).toEqual(['screen home']);
  });
  test('an emptied field takes the screen away', async () => {
    const opened = await open({ diagram: await withScreen(), screens, screenList });
    await press(thing('a'), 60, 60);
    await typed('');
    expect(dataNow(opened)).toBeUndefined();
    expect(all('.meguri-screen')).toEqual([]);
  });
  test('says when the app has no such screen, and keeps its name', async () => {
    const opened = await open({ diagram: await withScreen(), screenList: [] });
    await press(thing('a'), 60, 60);
    expect(field().value).toBe('sign-in');
    expect(one('section[aria-label="Screen"]').textContent).toContain('no such screen');
    expect(opened.edits()).toBe(0);
  });
  test('without a list there is no field', async () => {
    await open({ diagram: await withScreen(), screens });
    await press(thing('a'), 60, 60);
    expect(all('section[aria-label="Screen"]')).toEqual([]);
  });
});

describe('trying the screens', () => {
  const button = (name: string): HTMLElement => one(`button[aria-label="${name}"]`);
  const FLOW = JSON.stringify({
    nodes: [
      { id: 'shop', data: { label: 'Shop', stories: [{ id: 'shop' }] } },
      { id: 'cart', data: { label: 'Cart', stories: [{ id: 'cart' }] } },
    ],
    edges: [{ id: 'buy', source: 'shop', target: 'cart', label: 'Buy' }],
  });
  const next = (): HTMLElement[] => all('[role="group"][aria-label="Go on to"] button');

  test('goes from the first screen to the next, and ends with the window', async () => {
    const opened = await open({ diagram: await readDiagram(FLOW), screens });
    button('Try the screens').click();
    await flush();
    const played = (): string | null => one('.meguri-play p').textContent;
    await waitFor(() => all('.meguri-play p').length > 0);
    expect(played()).toBe('screen shop');
    expect(next().map((one_) => one_.textContent)).toEqual(['Buy']);
    next()[0]?.click();
    await flush();
    expect(played()).toBe('screen cart');
    expect(next()).toEqual([]);
    button('Back').click();
    await flush();
    expect(played()).toBe('screen shop');
    const window = one('dialog[open]');
    if (window instanceof HTMLDialogElement) window.close();
    await flush();
    expect(all('.meguri-play')).toEqual([]);
    expect(opened.edits()).toBe(0);
  });
  test('a scenario begins at its own first screen', async () => {
    const node = (id: string, ...scenarios: string[]): object => ({
      id,
      data: { label: id, stories: [{ id }], scenarios },
    });
    const flow = {
      scenarios: [{ id: 'pay', label: 'Pay' }],
      nodes: [node('shop'), node('cart', 'pay'), node('done', 'pay')],
      edges: [
        { id: 'a', source: 'shop', target: 'cart' },
        { id: 'b', source: 'cart', target: 'done' },
      ],
    };
    await open({ diagram: await readDiagram(JSON.stringify(flow)), screens });
    button('Try the screens').click();
    await waitFor(() => all('.meguri-play p')[0]?.textContent === 'screen shop');
    const [list] = all('select[aria-label="Scenario"]');
    if (!(list instanceof HTMLSelectElement)) throw new Error('no list of scenarios');
    expect([...list.options].map((one_) => one_.textContent)).toEqual(['All screens', 'Pay']);
    list.value = 'pay';
    list.dispatchEvent(new Event('change', { bubbles: true }));
    await waitFor(() => all('.meguri-play p')[0]?.textContent === 'screen cart');
    expect(one('.meguri-play p').textContent).toBe('screen cart');
  });
  test('there is no button for a drawing without screens', async () => {
    await open({ diagram: await readDrawio(fileOf(cells(''))) });
    expect(all('button[aria-label="Try the screens"]')).toEqual([]);
  });
});
