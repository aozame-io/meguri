/** Documents of a drawing in the open folder: saved there, and renewed there with the words of people in them. */
import { afterEach, beforeEach, expect, test } from 'bun:test';

import { startPwa } from '@okeru/pwa';
import { readDiagram } from 'meguri/preact';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw } from '../../../tests/stage';
import { App, type AppProps } from '../src/app';
import { platform } from '../src/platform';
import { createSession } from '../src/session';
import type { Session } from '../src/sessionState';
import { wordsIn } from '../src/words';
import {
  drawing,
  fakeDisk,
  fakeFile,
  fakeFolder,
  fakeShelf,
  type FakeFile,
  type FakeFolder,
} from './fakes';

setupDom();

let folder: FakeFolder;
let session: Session;
const files = (at: FakeFolder, way = ''): readonly (readonly [string, FakeFile])[] =>
  at.inside.flatMap((one) =>
    'inside' in one ? files(one, `${way}${one.name}/`) : [[way + one.name, one] as const],
  );
const ways = (): string[] => files(folder).map(([way]) => way);
const at = (way: string): FakeFile => {
  const found = files(folder).find(([one]) => one === way)?.[1];
  if (found === undefined) throw new Error(`no ${way}`);
  return found;
};
const button = (text: string): HTMLButtonElement | undefined =>
  all('button').find(
    (el): el is HTMLButtonElement =>
      el instanceof HTMLButtonElement && el.textContent.trim() === text,
  );
const press = async (text: string): Promise<void> => {
  await waitFor(() => button(text)?.disabled === false);
  button(text)?.click();
  await flush();
};
const said = (): string =>
  all('dialog[open] [data-notice]')
    .map((el) => el.textContent)
    .join('\n');
/** Opens the window, and waits until the folder is read. */
async function ask(): Promise<void> {
  all('[role="menuitem"]')
    .find((el) => el.textContent.startsWith('Make a document of the drawing'))
    ?.click();
  await waitFor(() => said() !== '');
}
const save = async (): Promise<void> => {
  await press('Save to the folder');
  await waitFor(() => /Saved: |could not|Another file/u.test(said()));
};
const close = async (): Promise<void> => {
  // The browser of the tests knows no buttons that close a window
  all('dialog[open]').forEach((el) => {
    if (el instanceof HTMLDialogElement) el.close();
  });
  await waitFor(() => all('dialog[open]').length === 0);
  await flush();
};

beforeEach(async () => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { value: 600, configurable: true });
  HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
  folder = fakeFolder('Work', [
    fakeFolder('docs', [fakeFile('plan.drawio', drawing('One')), fakeFile('b.md', 'Only words')]),
  ]);
  platform().showDirectoryPicker = async () => folder;
  const words = wordsIn('en');
  const shelf = fakeShelf(fakeDisk());
  session = createSession(words, shelf);
  draw<AppProps>(App, { language: 'en', words, session, shelf, pwa: startPwa() });
  await flush();
  session.list();
  await waitFor(() => document.title.startsWith('Drawings'));
  await press('Open a folder');
  await waitFor(() => all('main section li').length === 2);
  all('main section li button')
    .find((el) => el.textContent.includes('plan'))
    ?.click();
  await waitFor(() => document.title.startsWith('plan.drawio'));
  await flush();
});
afterEach(() => {
  clear();
  delete platform().showDirectoryPicker;
});

test('it is saved beside the drawing, and renewed there with what somebody wrote', async () => {
  await ask();
  expect(said()).toContain('docs/plan-design.md');
  await save();
  const made = at('docs/plan-design.md');
  expect(made.text).toContain('from:plan.drawio');
  expect(ways().some((way) => /^docs\/plan-design-pictures\/.+\.svg$/u.test(way))).toBe(true);
  await close();

  // Somebody moves it, and writes in it
  const docs = folder.inside.find((one) => one.name === 'docs');
  if (docs === undefined || !('inside' in docs)) throw new Error('no docs');
  docs.inside.splice(docs.inside.indexOf(made), 1);
  const moved = fakeFile(
    'design.md',
    `${made.text.replace('from:plan', 'from:docs/plan')}\nOur own words.\n`,
  );
  folder.inside.push(moved);
  const plan = at('docs/plan.drawio');
  plan.text = plan.text.replace('Page-1', 'Overview');
  plan.changed += 1;
  session.launch(plan);
  await waitFor(() => JSON.stringify(session.state().opened).includes('Overview'));
  await flush();
  await ask();
  expect(said()).toContain('“design.md”');
  // And goes on writing while the window is open
  moved.text += '\nAnd more.\n';
  await save();
  expect(moved.text).toContain('## Overview');
  expect(moved.text).toEndWith('\nOur own words.\n\nAnd more.\n');
  expect(ways()).not.toContain('docs/plan-design.md');
});

test('a file that somebody wrote is not in the way', async () => {
  const docs = folder.inside[0];
  if (docs === undefined || !('inside' in docs)) throw new Error('no docs');
  docs.inside.push(fakeFile('Plan-Design.md', 'By hand'));
  await ask();
  expect(said()).toContain('docs/plan-design-2.md');
  // Another one comes while the window is open
  docs.inside.push(fakeFile('plan-design-2.md', 'By hand too'));
  await save();
  expect(said()).toContain('Another file is there');
  expect(at('docs/plan-design-2.md').text).toBe('By hand too');
  expect(at('docs/Plan-Design.md').text).toBe('By hand');
});

test('nothing is written when the reader does not allow it', async () => {
  await ask();
  folder.allowed = 'denied';
  await save();
  expect(said()).toContain('could not be saved');
  expect(ways()).toEqual(['docs/plan.drawio', 'docs/b.md']);
});

test('one with changes that only the app has is not written', async () => {
  await ask();
  await save();
  await close();
  const text = at('docs/plan-design.md');
  session.launch(text);
  await waitFor(() => document.title.startsWith('plan-design.md'));
  session.edit(await readDiagram(`${text.text}\nNot saved.\n`, { name: 'plan-design.md' }));
  session.launch(at('docs/plan.drawio'));
  await waitFor(() => document.title.startsWith('plan.drawio'));
  await flush();
  await ask();
  expect(said()).toContain('that are not saved');
  expect(button('Save to the folder')?.disabled).toBe(true);
});
