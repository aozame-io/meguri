/** The list of what is on the page, in the panel on the left. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { contentsOf } from '../../core/src/editor/outline';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { richOf } from '../../core/src/model';
import { LAYER, thingId, thingIds } from '../../core/tests/ids';
import { drawing, frame, made } from '../../core/tests/stackSamples';
import { linesOf, nearIn } from '../src/nearLines';
import { clear, click, open, press, shape, thing, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

const page = () =>
  drawing([
    made(thingId('back'), [80, 40], { parent: thingId('layer'), text: richOf('Back') }),
    frame({ stack: undefined }),
    made(thingId('in'), [80, 40], { text: richOf('Inside\nmore') }),
  ]);
const names = (): string[] =>
  all('[role="treeitem"] [data-entry]').map((line) => line.textContent.trim());
const chosen = (): number => all('[data-part="frame"]').length;
const contents = async (): Promise<void> => {
  all('[role="tab"]')
    .find((tab) => tab.textContent === 'Layers')
    ?.click();
  await flush();
};
const lineOf = (id: string): HTMLElement => {
  const line = one(`[data-entry="${id}"]`).closest<HTMLElement>('[role="treeitem"]');
  if (line === null) throw new Error('no line');
  return line;
};
const keyOn = async (id: string, key: string, altKey = false): Promise<void> => {
  lineOf(id).dispatchEvent(new KeyboardEvent('keydown', { key, altKey, bubbles: true }));
  await flush();
};

test('the up and down arrows go through the tabs at the edge', async () => {
  await open({ defaultDiagram: page() });
  await contents();
  expect(one('[role="tablist"]').getAttribute('aria-orientation')).toBe('vertical');
  const [layers, shapes] = all('[role="tab"]');
  layers?.focus();
  layers?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await waitFor(() => document.activeElement === shapes);
});

test('things are chosen in the list, and what is chosen on the drawing is opened there', async () => {
  await open({ defaultDiagram: page() });
  await contents();
  expect(names()).toEqual(['Rectangle', 'Back']);
  await click('Back');
  expect(chosen()).toBe(1);
  await press(thing('in'), 110, 60);
  // It opens in an effect and is drawn once more: on a busy machine that is later than one wait
  await waitFor(() => names().length > 2);
  expect(names()).toEqual(['Rectangle', 'Inside', 'Back']);
  expect(lineOf('in').getAttribute('aria-selected')).toBe('true');
});

test('a line has its name also where the id of the thing has a space in it', async () => {
  const spaced = drawing([
    made(thingId('at the back'), [80, 40], { parent: LAYER, text: richOf('Back') }),
  ]);
  await open({ defaultDiagram: spaced });
  await contents();
  const by = lineOf('at the back').getAttribute('aria-labelledby') ?? '';
  // A space parts the ids there
  expect(by.split(' ').map((id) => one(`[id="${id}"]`).textContent)).toEqual(['Back']);
});

test('a line is hidden and locked, and can then not be chosen', async () => {
  const editor = await open({ defaultDiagram: page() });
  await contents();
  await click('Back');
  await click('Lock “Back”');
  expect(shape(editor.now(), 'back').locked).toBe(true);
  expect(chosen()).toBe(0);
  await click('Back');
  expect(chosen()).toBe(0);
  await click('Lock “Back”');
  await click('Hide “Back”');
  expect(shape(editor.now(), 'back')).toMatchObject({ locked: false, hidden: true });
  await click('Hide “Back”');
  await click('Back');
  expect(chosen()).toBe(1);
});

test('the keys go through the list, choose, and change the order', async () => {
  const editor = await open({ defaultDiagram: page() });
  await contents();
  await keyOn('frame', 'ArrowRight');
  expect(names()).toEqual(['Rectangle', 'Inside', 'Back']);
  await keyOn('in', 'Enter');
  expect(lineOf('in').getAttribute('aria-selected')).toBe('true');
  await keyOn('frame', 'ArrowDown', true);
  expect(thingsOf(editor.now()).map(({ id }) => id)).toEqual(thingIds('frame', 'back', 'in'));
  await keyOn('frame', 'ArrowDown', true);
  expect(editor.edits()).toBe(1);
});

test('a line gets a name of its own, which files keep', async () => {
  const editor = await open({ defaultDiagram: page() });
  await contents();
  const typed = async (key: string, name: string): Promise<void> => {
    // On a busy machine the field comes later than one wait
    await waitFor(() => all('[data-entry] input').length > 0);
    const field = one('[data-entry] input');
    if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
    field.value = name;
    field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await flush();
  };
  await keyOn('frame', 'F2');
  await typed('Enter', 'Card');
  expect(names()).toEqual(['Card', 'Back']);
  await keyOn('back', 'F2');
  await typed('Escape', 'Gone');
  expect(names()).toEqual(['Card', 'Back']);
  const kept = await Promise.all(
    (['json', 'drawio'] as const).map((form) => readDiagram(writeDiagram(editor.now(), form))),
  );
  expect(kept.map((diagram) => shape(diagram, 'frame').name)).toEqual(['Card', 'Card']);
  one('[data-entry="frame"] button').dispatchEvent(
    new MouseEvent('click', { bubbles: true, detail: 2 }),
  );
  await flush();
  await typed('Enter', '');
  expect(names()).toEqual(['Rectangle', 'Back']);
  expect(shape(editor.now(), 'frame').name).toBeUndefined();
});

test('of a long list only the lines near what is seen are made, and the keys go through all', async () => {
  const many = Array.from({ length: 2000 }, (_, i) =>
    made(thingId(`t${String(i)}`), [80, 40], {
      parent: LAYER,
      text: richOf(i === 700 ? 'Zebra' : `Step ${String(i)}`),
    }),
  );
  await open({ defaultDiagram: drawing(many) });
  await contents();
  const count = (): number => all('[role="treeitem"]').length;
  expect(count()).toBeGreaterThan(20);
  expect(count()).toBeLessThan(150);
  // The front is first
  const first = lineOf('t1999');
  expect(first.getAttribute('aria-setsize')).toBe('2000');
  first.focus();
  await keyOn('t1999', 'End');
  await waitFor(() => document.activeElement === all('[data-item="t0"]')[0]);
  expect(lineOf('t0').getAttribute('aria-posinset')).toBe('2000');
  await keyOn('t0', 'z');
  await waitFor(() => document.activeElement === all('[data-item="t700"]')[0]);
  await keyOn('t700', 'ArrowDown');
  await waitFor(() => document.activeElement === all('[data-item="t699"]')[0]);
  expect(count()).toBeLessThan(150);
});

test('a line far away is made with what it lies in, and the rest is counted', () => {
  const [first] = page().pages;
  if (first === undefined) throw new Error('no page');
  const lines = linesOf(contentsOf(first), new Set(['frame']));
  expect(lines.map(({ entry }) => entry.id)).toEqual(thingIds('frame', 'in', 'back'));
  const near = nearIn(lines, { from: 2, to: 3 }, ['in']);
  expect([...near.ids]).toEqual(['back', 'in', 'frame']);
  expect(nearIn(lines, { from: 2, to: 3 }, [])).toMatchObject({ above: 2, below: 0 });
});

test('a long list is narrowed down by name, with what the found ones lie in, and is as before after that', async () => {
  const many = Array.from({ length: 12 }, (_, i) =>
    made(thingId(`more${String(i)}`), [80, 40], {
      parent: LAYER,
      text: richOf(`More ${String(i)}`),
    }),
  );
  const [first] = page().pages;
  await open({ defaultDiagram: drawing([...(first?.things.slice(1) ?? []), ...many]) });
  await contents();
  const before = names();
  const field = one('input[aria-label="Find by name"]');
  if (!(field instanceof HTMLInputElement)) throw new Error('no field');
  const find = async (words: string): Promise<void> => {
    field.value = words;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  await find('INSIDE');
  expect(names()).toEqual(['Rectangle', 'Inside']);
  await find('nothing like it');
  expect(names()).toEqual([]);
  expect(one('[role="tabpanel"]:not([hidden])').textContent).toContain('Nothing has such a name.');
  await find('');
  expect(names()).toEqual(before);
});
