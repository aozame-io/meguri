/** The menu of the right button, and the one for the page. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { withLook } from '../../core/src/editor/edits';
import type { Diagram } from '../../core/src/model';
import { diagramFromText } from '../../core/src/written/fromText';
import {
  canvas,
  clear,
  click,
  key,
  onScreen,
  open,
  shape,
  textsOf,
  thing,
  titleOf,
} from './editorStage';

setupDom();
beforeAll(() => {
  // happy-dom has no popovers
  ['showPopover', 'hidePopover'].forEach((name) => {
    Object.defineProperty(HTMLElement.prototype, name, {
      value: () => undefined,
      configurable: true,
    });
  });
});
afterEach(clear);

const MENU = '[role="menu"][aria-label="What to do here"]';
/** Those that few look for are in a menu of their own, which the last one opens. */
const CLOSED = '[aria-expanded="false"] + [role="menu"]';
const seen = (): HTMLElement[] =>
  all(`${MENU} [role="menuitem"]`).filter((el) => el.closest(CLOSED) === null);
const items = (): string[] => seen().map(titleOf);
const itemOf = (name: string): HTMLElement | undefined => seen().find((el) => titleOf(el) === name);
async function askMore(): Promise<void> {
  itemOf('More')?.click();
  await flush();
}
async function choose(name: string): Promise<void> {
  if (itemOf(name) === undefined) await askMore();
  const item = itemOf(name);
  if (item === undefined) throw new Error(`no ${name} among ${items().join(', ')}`);
  item.click();
  await flush();
}
async function ask(target: Element, x = 0, y = 0, how: PointerEventInit = {}): Promise<Event> {
  const [clientX, clientY] = onScreen(x, y);
  const event = new PointerEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    button: 2,
    pointerType: 'mouse',
    clientX,
    clientY,
    ...how,
  });
  target.dispatchEvent(event);
  await flush();
  return event;
}
function flow(): { diagram: Diagram; a: string; b: string; line: string } {
  const made = diagramFromText('flowchart LR\n  a --> b');
  const [page] = made.pages;
  const [, a = '', b = '', line = ''] = (page?.things ?? []).map(({ id }) => id);
  if (page === undefined) throw new Error('no page');
  return {
    diagram: { ...made, pages: [withLook(page, [a], { fill: '#ff0000' })] },
    a,
    b,
    line,
  };
}

test('is about the thing that was pressed, which is chosen by that', async () => {
  const { diagram, a, line } = flow();
  await open({ defaultDiagram: diagram });
  const event = await ask(thing(a), 5, 5);
  expect(event.defaultPrevented).toBe(true);
  expect(items()).toContain('Edit its text');
  expect(items()).not.toContain('Turn around');
  expect(items()).not.toContain('Select all shapes');
  await ask(thing(line), 5, 5);
  expect(items()).toContain('Turn around');
  await ask(canvas(), 500, 500);
  expect(items()).not.toContain('Select all shapes');
  await askMore();
  expect(items()).toContain('Select all shapes');
  expect(items()).toContain('Select everything');
  expect(items()).not.toContain('Delete');
});

test('keeps what is chosen when the press is on one of them', async () => {
  const { diagram, a } = flow();
  const editor = await open({ defaultDiagram: diagram });
  await ask(canvas(), 500, 500);
  await choose('Select all shapes');
  await ask(thing(a), 5, 5);
  await choose('Delete');
  expect(textsOf(editor.now())).toEqual([]);
});

test('gives the look of one thing to another', async () => {
  const { diagram, a, b } = flow();
  const editor = await open({ defaultDiagram: diagram });
  await ask(thing(a), 5, 5);
  expect(items()).not.toContain('Paste the look');
  await choose('Copy the look');
  await ask(thing(b), 5, 5);
  await choose('Paste the look');
  expect(shape(editor.now(), b).look.fill).toBe('#ff0000');
});

test('changes the look as a text, and begins again with what is there', async () => {
  const { diagram, a } = flow();
  const editor = await open({ defaultDiagram: diagram });
  const field = (): HTMLTextAreaElement => {
    const found = all('dialog').find(({ textContent }) => textContent.startsWith('Edit the look'));
    const area = found?.querySelector('textarea');
    if (area === null || area === undefined) throw new Error('no field');
    return area;
  };
  await ask(thing(a), 5, 5);
  await choose('Edit the look as text…');
  expect(field().value).toContain('fillColor=#ff0000;');
  field().value = field().value.replace('#ff0000', '#00ff00');
  await click('Change the look');
  expect(shape(editor.now(), a).look.fill).toBe('#00ff00');
});

test('new shapes look like the one that was chosen for that, until it is taken back', async () => {
  const { diagram, a } = flow();
  const editor = await open({ defaultDiagram: diagram });
  const added = async (): Promise<string | undefined> => {
    await click('Ellipse');
    const last = editor.now().pages[0]?.things.at(-1);
    return last?.kind === 'shape' ? last.look.fill : 'no shape';
  };
  await ask(thing(a), 5, 5);
  await choose('Use this look for new ones');
  expect(await added()).toBe('#ff0000');
  await ask(canvas(), 500, 500);
  await choose('Reset the look of new ones');
  expect(await added()).not.toBe('#ff0000');
});

test('a picture that cannot be copied says where to download it', async () => {
  const { diagram, a } = flow();
  await open({ defaultDiagram: diagram });
  await ask(thing(a), 5, 5);
  await choose('Copy as a picture');
  await waitFor(() => all('[role="alert"]').length > 0);
  expect(one('[role="alert"]').textContent).toContain('File menu');
});

test('says so when the browser keeps the clipboard to itself', async () => {
  const { diagram, a } = flow();
  const editor = await open({ defaultDiagram: diagram });
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  await ask(thing(a), 5, 5);
  await choose('Cut');
  expect(one('[role="alert"]').textContent).toContain('Ctrl+C');
  expect(editor.edits()).toBe(0);
});

test('puts what was copied where the menu was asked for', async () => {
  const { diagram, b } = flow();
  const editor = await open({ defaultDiagram: diagram });
  let kept = '';
  const clipboard = {
    writeText: (text: string): Promise<void> => {
      kept = text;
      return Promise.resolve();
    },
    readText: (): Promise<string> => Promise.resolve(kept),
  };
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
  await ask(thing(b), 5, 5);
  await choose('Copy');
  await ask(canvas(), 300, 200);
  await choose('Paste here');
  await flush();
  const { things } = editor.now().pages[0] ?? {};
  const made = things?.at(-1);
  if (made?.kind !== 'shape') throw new Error('no copy');
  const { x, y, width, height } = made.box;
  expect(Math.abs(x + width / 2 - 300)).toBeLessThanOrEqual(10);
  expect(Math.abs(y + height / 2 - 200)).toBeLessThanOrEqual(10);
});

test('with the keyboard it is about what is chosen', async () => {
  const { diagram, b } = flow();
  await open({ defaultDiagram: diagram });
  canvas().focus();
  await key('Enter');
  await ask(canvas(), 0, 0, { button: 0, pointerType: '' });
  expect(items()).toContain('Edit its text');
  // Never on what the pointer happens to be over
  expect(document.querySelector(`[data-thing="${b}"]`)).not.toBeNull();
});

test('only looks where nothing can be changed', async () => {
  const { diagram, a } = flow();
  await open({ defaultDiagram: diagram, readOnly: true });
  await ask(thing(a), 5, 5);
  expect(items()).toEqual([
    'Copy',
    'Copy as a picture',
    'Copy “here” for the AI',
    'Show everything',
    'Find an action…',
  ]);
});

test('a page is duplicated behind itself, and moved', async () => {
  const { diagram } = flow();
  const editor = await open({ defaultDiagram: diagram });
  const names = (): string[] => editor.now().pages.map(({ name }) => name);
  await click('Duplicate this page');
  expect(names()).toEqual(['Page-1', 'Page-1 (copy)']);
  expect(textsOf(editor.now())).toEqual(['a', 'b', '']);
  await click('Move to the left');
  expect(names()).toEqual(['Page-1 (copy)', 'Page-1']);
  await click('Move to the right');
  expect(names()).toEqual(['Page-1', 'Page-1 (copy)']);
});

test('a shape of a tree gets another one under it and beside it, and the first one does not', async () => {
  const { diagram, a, b } = flow();
  const editor = await open({ defaultDiagram: diagram });
  const count = (): number => editor.now().pages[0]?.things.length ?? 0;
  const before = diagram.pages[0]?.things.length ?? 0;
  await ask(thing(a), 5, 5);
  expect(items()).not.toContain('Add a shape under it');
  await ask(thing(b), 5, 5);
  await choose('Add a shape under it');
  expect(count()).toBe(before + 2);
  await ask(thing(b), 5, 5);
  await choose('Add a shape beside it');
  expect(count()).toBe(before + 4);
});
