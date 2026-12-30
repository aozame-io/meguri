/** Telling an AI which part is meant: with the keys, from the menu's comment, and all comments at once. */
import { afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { CommentId, sure } from '../../core/src/brands';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { clear, key, open, press, thing } from './editorStage';

setupDom();
let pair: Diagram;
let held = '';
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
beforeEach(() => {
  held = '';
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText(text: string) {
        held = text;
        return Promise.resolve();
      },
    },
  });
});
afterEach(clear);
const POINT = { code: 'KeyC', ctrlKey: true, shiftKey: true };

test('Ctrl+Shift+C copies what is chosen with its file, also where nothing can be changed', async () => {
  await open({ defaultDiagram: pair, file: 'docs/a.drawio', readOnly: true });
  await press(thing('b'), 350, 70);
  expect(await key('C', POINT)).toBe(true);
  expect(held).toStartWith('docs/a.drawio, page ');
  expect(held).toEndWith('\n- ellipse "Two" id=b\n');
  await waitFor(() => document.body.textContent.includes('Paste it into the chat of the AI'));
});
test('a field of a panel keeps the key', async () => {
  await open({ defaultDiagram: pair });
  document.querySelector<HTMLElement>('input[type="search"], aside input')?.focus();
  expect(await key('C', POINT)).toBe(false);
  expect(held).toBe('');
});
test('the open comments are copied together', async () => {
  const place = { x: 1, y: 0 };
  const said = { by: 'Mika', at: '2026-12-24T09:30:00.000Z', text: 'Larger', place, replies: [] };
  const comments = [
    { ...said, id: sure(CommentId, 'one'), on: thingId('a') },
    { ...said, id: sure(CommentId, 'two'), done: true },
  ];
  const pages = pair.pages.map((page) => ({ ...page, comments }));
  await open({ defaultDiagram: { ...pair, pages }, author: 'Mika', file: 'a.drawio' });
  const button = (name: string): HTMLElement | undefined =>
    all('button').find((el) => (el.getAttribute('aria-label') ?? el.textContent).startsWith(name));
  button('Comments')?.click();
  await flush();
  button('Copy the open ones for the AI')?.click();
  await flush();
  expect(held).toContain('- comment id=one on rectangle "One" id=a\n  Mika: Larger\n');
  expect(held).not.toContain('two');
});
