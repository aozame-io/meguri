/** The list of the drawings, in place of the editor. */
import { afterEach, beforeEach, expect, test } from 'bun:test';

import { startPwa } from '@okeru/pwa';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { App, type AppProps } from '../src/app';
import { createSession } from '../src/session';
import type { Entry } from '../src/shelf';
import { wordsIn } from '../src/words';
import { drawing, fakeDisk, fakeShelf, type FakeDisk } from './fakes';

setupDom();

let disk: FakeDisk;
const entryFor = (id: string, more: Partial<Entry> = {}): Entry => ({
  id,
  name: id,
  used: 1,
  picture: '<svg xmlns="http://www.w3.org/2000/svg"/>',
  place: undefined,
  unsaved: false,
  ...more,
});
beforeEach(async () => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { value: 600, configurable: true });
  HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
  disk = fakeDisk();
  const shelf = fakeShelf(disk);
  await shelf.write(entryFor('First'), drawing('One'));
  await shelf.write(entryFor('Second', { name: undefined }), drawing('Two'));
  const words = wordsIn('en');
  const session = createSession(words, shelf);
  await session.start();
  draw<AppProps>(App, { language: 'en', words, session, shelf, pwa: startPwa() });
  await flush();
});
afterEach(clear);

const names = (): string[] =>
  all('main li > button').map((el) => el.querySelector('img + *, span + span')?.textContent ?? '');
const cardOf = (name: string): HTMLElement => {
  const found = all('main li').find((el) => el.textContent.includes(name));
  if (found === undefined) throw new Error(`no card ${name}`);
  return found;
};
const pick = async (name: string, item: string): Promise<void> => {
  [...cardOf(name).querySelectorAll<HTMLElement>('[role="menuitem"]')]
    .find((el) => el.textContent.includes(item))
    ?.click();
  await flush();
};
const press = async (text: string, within = 'main'): Promise<void> => {
  all(`${within} button`)
    .find((el) => el.textContent === text || el.title === text)
    ?.click();
  await flush();
};

test('shows what the app keeps, and opens the one that is chosen', async () => {
  expect(one('h1').textContent).toBe('Drawings');
  expect(all('main li')).toHaveLength(2);
  expect(all('main li')[0]?.textContent).toContain('Untitled');
  cardOf('First').querySelector('button')?.click();
  await waitFor(() => all('[data-thing="a"]').length > 0);
  expect(document.title).toBe('First – meguri');
  expect(one('h1 + [role="status"]').textContent).toBe('Kept automatically');
  await press('All drawings');
  await waitFor(() => all('main li').length === 2);
});

test('gives a drawing another name, copies it, and deletes it after a yes', async () => {
  await pick('First', 'Rename');
  // On a slow machine the window opens later than one wait
  await waitFor(() => all('dialog[open] input').length > 0);
  const field = one('dialog[open] input');
  if (!(field instanceof HTMLInputElement)) throw new Error('no field');
  field.value = 'Plan';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  one('dialog[open] form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await waitFor(() => names().includes('Plan'));
  await pick('Plan', 'Duplicate');
  await waitFor(() => names().includes('Copy of Plan'));
  await pick('Copy of Plan', 'Delete');
  await waitFor(() => all('dialog[open] button').length > 0);
  expect(disk.entries.size).toBe(3);
  await press('Delete', 'dialog[open]');
  await waitFor(() => all('main li').length === 2);
  expect(names()).not.toContain('Copy of Plan');
});

test('leaves alone what another window has open', async () => {
  disk.held.add('First');
  await pick('First', 'Duplicate');
  await waitFor(() => all('[role="alert"]').length === 1);
  expect(one('[role="alert"]').textContent).toContain('another window');
  expect(disk.entries.size).toBe(2);
});

test('puts all of them in one archive', async () => {
  const saved: string[] = [];
  const blobs: Blob[] = [];
  URL.createObjectURL = (blob: Blob) => {
    blobs.push(blob);
    return 'blob:1';
  };
  HTMLAnchorElement.prototype.click = function save(this: HTMLAnchorElement) {
    saved.push(this.download);
  };
  await press('Save all as files (.zip)');
  await waitFor(() => saved.length === 1);
  Reflect.deleteProperty(HTMLAnchorElement.prototype, 'click');
  expect(saved[0]).toMatch(/^meguri-\d{4}-\d\d-\d\d\.zip$/u);
  const text = await blobs[0]?.text();
  expect(text).toContain('First.drawio');
  expect(text).toContain('Untitled.drawio');
});

test('with many drawings one is found by its name or its text', async () => {
  expect(all('main input[type="search"]')).toHaveLength(0);
  const shelf = fakeShelf(disk);
  await Promise.all(
    ['Trip', 'Home', 'Shop', 'Team', 'Road'].map((name) =>
      shelf.write(entryFor(name, { picture: `<svg><text>in ${name}</text></svg>` }), drawing(name)),
    ),
  );
  // The list is read again
  await pick('First', 'Duplicate');
  await waitFor(() => all('main li').length === 8);
  const field = one('main input[type="search"]');
  if (!(field instanceof HTMLInputElement)) throw new Error('no field');
  const type = async (text: string): Promise<void> => {
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  await type('inhome');
  expect(names()).toEqual(['Home']);
  await type('nowhere');
  expect(names()).toEqual([]);
  expect(one('main').textContent).toContain('No drawing has this in its name or its text.');
  await type('');
  expect(names()).toHaveLength(8);
});
