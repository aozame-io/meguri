/** Ctrl+K: all that can be done now, found by its name. */
import { afterEach, beforeAll, describe, expect, spyOn, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { canvas, clear, key, open, press, thing, thingsOf, titleOf } from './editorStage';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

const palette = (): HTMLElement => one('dialog:has([role="combobox"])');
const isOpen = (): boolean => all('dialog[open] [role="combobox"]').length === 1;
const names = (): string[] => all('dialog [role="option"]').map(titleOf);
const ask = async (from: HTMLElement = canvas()): Promise<void> => {
  from.focus();
  await key('k', { ctrlKey: true });
};
const write = async (text: string): Promise<void> => {
  const field = one('dialog [role="combobox"]');
  if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  field.focus();
};

describe('what it lists', () => {
  test('buttons, the items of closed menus, shapes, and what the panel has', async () => {
    await open({ diagram: pair });
    await ask();
    expect(isOpen()).toBe(true);
    expect(names()).toContain('Overview');
    expect(names()).toContain('Print or save as PDF…');
    expect(names()).toContain('Rectangle');
    expect(names()).toContain('Page: Grid');
  });
  test('what makes and tries a prototype is found by that word', async () => {
    await open();
    await ask();
    await write('prototype');
    expect(names()).toEqual(['Insert a template']);
  });
  test('what makes a diagram of a text is found by the kinds of text', async () => {
    await open();
    await ask();
    await write('sql');
    expect(names()).toContain('Insert from text');
  });
  test('each name once, and neither itself nor what cannot be pressed', async () => {
    await open({ diagram: pair });
    await ask();
    expect(new Set(names()).size).toBe(names().length);
    expect(names()).not.toContain('Find an action…');
    expect(names()).not.toContain('Undo');
    expect(names().filter((name) => name.trim() === '')).toEqual([]);
  });
  test('opens while a shape is chosen too, where a field waits for its first letter', async () => {
    await open({ diagram: pair });
    await press(thing('a'), 60, 50);
    const { activeElement } = document;
    expect(activeElement?.className).toBe('meguri-waiting');
    activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }),
    );
    await flush();
    expect(isOpen()).toBe(true);
  });
  test('what is done with shapes only while one is chosen', async () => {
    await open({ diagram: pair });
    await ask();
    expect(names()).not.toContain('Duplicate');
    one('dialog [role="combobox"]').closest('dialog')?.close();
    await press(thing('a'), 60, 50);
    await ask();
    expect(names()).toContain('Duplicate');
    expect(names()).toContain('Bring to front');
  });
  test('nothing that changes a drawing that is only looked at', async () => {
    await open({ diagram: pair, readOnly: true });
    await ask();
    expect(names()).toContain('Overview');
    expect(names()).not.toContain('Rectangle');
    expect(names()).not.toContain('Save');
    expect(names().some((name) => name.startsWith('Page: '))).toBe(false);
  });
  test('nothing that is found asks to choose a shape, but not where nothing can be changed', async () => {
    const more = 'Choose a shape or a line';
    await open({ diagram: pair });
    await ask();
    expect(palette().textContent).not.toContain(more);
    await write('gradient');
    expect(names()).toEqual([]);
    expect(palette().textContent).toContain(`0 actions. ${more}`);
    clear();
    await open({ diagram: pair, readOnly: true });
    await ask();
    await write('gradient');
    expect(palette().textContent).toContain('0 actions');
    expect(palette().textContent).not.toContain(more);
  });
  test.each([
    ['ja', '操作', '操作を探す…', '全体図'],
    ['zh-CN', '操作', '查找操作…', '全图'],
  ])('in %s', async (locale, title, field, map) => {
    await open({ diagram: pair, locale });
    await ask();
    expect(palette().textContent).toContain(title);
    expect(one('dialog [role="combobox"]').getAttribute('aria-label')).toBe(field);
    expect(names()).toContain(map);
  });
});

describe('what it does', () => {
  test('a part of the name and Enter press the button, and the window is gone', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 60, 50);
    await ask();
    await write('DUPLIC');
    expect(names()).toEqual(['Duplicate', 'Duplicate this page']);
    await key('Enter');
    expect(thingsOf(editor.now())).toHaveLength(4);
    expect(editor.edits()).toBe(1);
    expect(isOpen()).toBe(false);
  });
  test('an item of a menu that is closed is pressed too', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 60, 50);
    await ask();
    await write('bring to front');
    await key('Enter');
    expect(editor.now().pages[0]?.things.at(-1)?.id).toBe(thingId('a'));
  });
  test('a check in the panel is turned', async () => {
    const editor = await open({ diagram: pair });
    const before = editor.now().pages[0]?.grid;
    await ask();
    await write('page: grid');
    await key('Enter');
    expect(editor.now().pages[0]?.grid).toBe(before !== true);
  });
  test('nothing is done when nothing has that name, and it says so', async () => {
    const editor = await open({ diagram: pair });
    await ask();
    await write('make me a cake');
    expect(names()).toEqual([]);
    expect(palette().textContent).toContain('0 actions');
    await key('Enter');
    expect(editor.edits()).toBe(0);
    expect(isOpen()).toBe(true);
  });
});

describe('the parts of the format panel', () => {
  test.each([
    ['variable', 'Styles'],
    ['gradient', 'Paints over the fill'],
    ['shadow', 'Effects and mixing'],
    ['animation', 'Motion'],
    ['resize', 'Position and size'],
    // What is in it says it too
    ['multiply', 'Effects and mixing'],
    ['tooltip', 'Link and data'],
  ])('%s finds %s', async (text, part) => {
    await open({ diagram: pair });
    await press(thing('a'), 60, 50);
    await ask();
    await write(text);
    expect(names()).toContain(part);
  });
  test('the variables of the page are found with nothing chosen', async () => {
    await open({ diagram: pair });
    await ask();
    await write('variable');
    expect(names()).toEqual(['Styles']);
  });
  test('one that is closed opens, stays open for the next shape, and has the keyboard', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 60, 50);
    const isShown = (): boolean =>
      one('section[aria-label="Motion"] details').matches('details[open]');
    expect(isShown()).toBe(false);
    const seen = spyOn(HTMLElement.prototype, 'scrollIntoView');
    await ask();
    await write('animation');
    await key('Enter');
    expect(isShown()).toBe(true);
    // It was left out until now
    await waitFor(() => document.activeElement === one('section[aria-label="Motion"] summary'));
    expect(seen).toHaveBeenCalled();
    seen.mockRestore();
    // Asked for again it does not close
    await ask();
    await write('animation');
    await key('Enter');
    expect(isShown()).toBe(true);
    await press(thing('b'), 60, 50);
    expect(isShown()).toBe(true);
    expect(editor.edits()).toBe(0);
  });
  test('one that is always open has its first field ready', async () => {
    await open({ diagram: pair });
    await press(thing('a'), 60, 50);
    await ask();
    await write('resize');
    await key('Enter');
    const { activeElement } = document;
    expect(activeElement?.closest('section')?.getAttribute('aria-label')).toBe('Position and size');
  });
});

describe('the key', () => {
  test('works from a button beside the drawing, with ⌘ too, and is not left to the browser', async () => {
    await open({ diagram: pair });
    one('[aria-label="Show everything"]').focus();
    expect(await key('k', { metaKey: true })).toBe(true);
    // On a slow machine it is drawn after the wait of `key`
    await waitFor(isOpen);
  });
  test('is left to a field, to other keys with it, and to a letter alone', async () => {
    await open({ diagram: pair });
    canvas().focus();
    await key('k');
    await key('k', { ctrlKey: true, shiftKey: true });
    await key('k', { ctrlKey: true, altKey: true });
    expect(isOpen()).toBe(false);
    one('aside input[type="search"]').focus();
    expect(await key('k', { ctrlKey: true })).toBe(false);
    expect(isOpen()).toBe(false);
  });
  test('again in the window opens nothing more', async () => {
    await open({ diagram: pair });
    await ask();
    const show = spyOn(HTMLDialogElement.prototype, 'showModal');
    one('dialog [role="combobox"]').focus();
    await key('k', { ctrlKey: true });
    expect(show).not.toHaveBeenCalled();
    show.mockRestore();
  });
  test('the menu of the right button opens it too', async () => {
    await open({ diagram: pair });
    const item = all('[role="menuitem"]').find((el) => titleOf(el) === 'Find an action…');
    item?.click();
    await flush();
    expect(isOpen()).toBe(true);
  });
});
