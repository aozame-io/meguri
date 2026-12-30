/** The editor by the keyboard: typing texts, and going through the shapes and moving them. */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import {
  canvas,
  clear,
  key,
  open,
  press,
  said,
  shape,
  textsOf,
  thing,
  thingsOf,
  type,
} from './editorStage';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

test('the line around the drawing is back when the focus comes back after a press', async () => {
  await open({ diagram: pair });
  await press(thing('a'), 60, 60);
  await key('ArrowRight');
  expect(canvas().dataset['pointer']).toBe('');
  await key('Tab');
  expect(canvas().dataset['pointer']).toBeUndefined();
  await press(thing('a'), 60, 60);
  one('aside button').focus();
  expect(canvas().dataset['pointer']).toBeUndefined();
});

describe('text', () => {
  test('a double click types it, and Escape keeps what was typed', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 60, 60);
    canvas().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await flush();
    expect(one('[role="application"] [role="textbox"]')).toHaveProperty('textContent', 'One');
    // The field stands for the text, which is not drawn under it
    expect(thing('a').textContent).toBe('');
    await type('First\nline');
    await key('Escape');
    expect(all('.meguri-field')).toEqual([]);
    expect(textsOf(editor.now())[0]).toBe('First\nline');
    expect(canvas().contains(document.activeElement)).toBe(true);
  });
  test('Enter of an input method does not end it, and Ctrl+Enter does', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 60, 60);
    await key('F2');
    await type('図');
    await key('Enter', { isComposing: true, ctrlKey: true });
    expect(all('[role="application"] [role="textbox"]')).toHaveLength(1);
    await key('Enter');
    expect(all('[role="application"] [role="textbox"]')).toHaveLength(1);
    await key('Enter', { ctrlKey: true });
    expect(textsOf(editor.now())[0]).toBe('図');
  });
  test('a letter begins it with the field already there', async () => {
    await open({ diagram: pair });
    await press(thing('a'), 60, 60);
    // An input method needs it before the first key. It is not seen, and holds nothing that a search would find twice
    const field = one('.meguri-waiting');
    expect(document.activeElement).toBe(field);
    expect(field.textContent).toBe('');
    expect(field.getAttribute('aria-label')).toBe('Text: One');
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'x', bubbles: true }),
    );
    // Without waiting: the letter itself comes right after
    expect(document.activeElement).toBe(field);
    expect(field.className).toBe('meguri-field');
    expect(field.textContent).toBe('One');
  });
  test('the focus comes back to the field that waits, for what is chosen by then', async () => {
    await open({ diagram: pair });
    await press(thing('a'), 60, 60);
    const field = one('.meguri-waiting');
    // As a menu does: it takes the focus, and gives it back to where that was
    one('aside button').focus();
    await flush();
    expect(field.isConnected).toBe(true);
    expect(canvas().tabIndex).toBe(0);
    canvas().focus();
    await flush();
    expect(document.activeElement).toBe(field);
    await key('Tab');
    expect(document.activeElement?.className).toBe('meguri-waiting');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Text: Two');
    expect(all('.meguri-waiting')).toHaveLength(1);
    await key('Escape');
    expect(document.activeElement).toBe(canvas());
    expect(all('.meguri-waiting')).toEqual([]);
  });
  test('no field waits while the drawing is only read, or while more than one thing is chosen', async () => {
    await open({ diagram: pair });
    await press(thing('a'), 60, 60);
    await key('a', { ctrlKey: true });
    expect(all('.meguri-waiting')).toEqual([]);
    expect(document.activeElement).toBe(canvas());
    expect(canvas().tabIndex).toBe(0);
    clear();
    await open({ diagram: pair, readOnly: true });
    await press(thing('a'), 60, 60);
    expect(all('.meguri-waiting')).toEqual([]);
  });
  test('a double click beside everything adds a text, which goes again when it stays empty', async () => {
    const editor = await open({ diagram: pair });
    await press(canvas(), 600, 300);
    canvas().dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, clientX: 300, clientY: 300 }),
    );
    await flush();
    expect(textsOf(editor.now())).toEqual(['One', 'Two', 'goes', 'Text']);
    await type('');
    await key('Escape');
    expect(textsOf(editor.now())).toEqual(['One', 'Two', 'goes']);
  });
});

describe('the keyboard', () => {
  test('goes through the things and on out of the drawing', async () => {
    await open({ diagram: pair });
    canvas().focus();
    expect(await key('Tab')).toBe(false);
    await key('Enter');
    expect(said()).toStartWith('Rectangle “One”');
    await key('Tab');
    await key('Tab');
    expect(said()).toStartWith('Line “goes”');
    expect(await key('Tab')).toBe(false);
    await key('Tab', { shiftKey: true });
    expect(said()).toStartWith('Ellipse “Two”');
    await key('Escape');
    expect(said()).toBe('');
    expect(await key('Escape')).toBe(false);
  });
  test('arrows move by the grid, with Shift by one, and ten of them are one step', async () => {
    const editor = await open({ diagram: pair });
    canvas().focus();
    await key('Enter');
    await key('ArrowRight');
    await key('ArrowRight');
    await key('ArrowDown');
    await key('ArrowLeft', { shiftKey: true });
    expect(shape(editor.now(), 'a').box).toMatchObject({ x: 59, y: 50 });
    await key('z', { ctrlKey: true });
    expect(shape(editor.now(), 'a').box).toMatchObject({ x: 40, y: 40 });
    await key('z', { ctrlKey: true, shiftKey: true });
    expect(shape(editor.now(), 'a').box).toMatchObject({ x: 59, y: 50 });
  });
  test('Alt+Shift+arrow adds a joined shape, Ctrl+D a second one, Ctrl+A chooses all', async () => {
    const editor = await open({ diagram: pair });
    canvas().focus();
    await key('Enter');
    await key('ArrowDown', { altKey: true, shiftKey: true });
    expect(thingsOf(editor.now())).toHaveLength(5);
    await key('d', { ctrlKey: true });
    expect(thingsOf(editor.now())).toHaveLength(6);
    await key('a', { ctrlKey: true });
    expect(said()).toBe('6 selected');
    await key('Backspace');
    expect(thingsOf(editor.now())).toEqual([]);
  });
  test('Ctrl+S saves where the app has a use for it, and is the browser’s elsewhere', async () => {
    const saved: Diagram[] = [];
    await open({ diagram: pair, onSave: (diagram) => void saved.push(diagram) });
    canvas().focus();
    expect(await key('s', { metaKey: true })).toBe(true);
    expect(saved).toEqual([pair]);
    clear();
    await open({ diagram: pair });
    canvas().focus();
    expect(await key('s', { ctrlKey: true })).toBe(false);
  });
});

test('a letter takes a tool after a press on a button too, but not in a field or while something is chosen', async () => {
  await open({ diagram: pair });
  const letter = async (at: HTMLElement): Promise<void> => {
    at.focus();
    at.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true }));
    await flush();
  };
  await letter(one('aside input'));
  expect(canvas().dataset['tool']).toBe('select');
  await letter(one('button[aria-label="Show everything"]'));
  expect(canvas().dataset['tool']).toBe('rectangle');
  // Escape gives it back
  expect(canvas().contains(document.activeElement)).toBe(true);
  await key('Escape');
  expect(canvas().dataset['tool']).toBe('select');
  await press(thing('a'), 60, 60);
  await letter(one('button[aria-label="Show everything"]'));
  expect(canvas().dataset['tool']).toBe('select');
});
