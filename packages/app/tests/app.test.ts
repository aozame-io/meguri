/** The window around the editor. */
import { afterEach, beforeEach, expect, test } from 'bun:test';

import { startPwa, type PwaState } from '@okeru/pwa';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { App, type AppProps } from '../src/app';
import { platform, type FileHandle } from '../src/platform';
import { createSession } from '../src/session';
import { wordsIn } from '../src/words';
import { drawing, fakeFile } from './fakes';

setupDom();

let launch: (files: FileHandle[]) => void;
/** What the app asked of the browser, through okeru. */
let asked: string[];
let tell: (change: Partial<PwaState>) => void;

/** What okeru says of the browser, told by the test. */
function fakePwa(): AppProps['pwa'] {
  let state = startPwa().get();
  let listener: (now: PwaState) => void = () => {};
  asked = [];
  tell = (change) => {
    state = { ...state, ...change };
    listener(state);
  };
  return {
    get: () => state,
    subscribe(given) {
      listener = given;
      given(state);
      return () => {
        listener = () => {};
      };
    },
    async install() {
      asked.push('install');
      tell({ way: undefined });
      return true;
    },
    update: () => void asked.push('update'),
  };
}
beforeEach(async () => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { value: 600, configurable: true });
  HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
  platform().launchQueue = {
    setConsumer(consumer) {
      launch = (files) => consumer({ files });
    },
  };
  const words = wordsIn('en');
  draw<AppProps>(App, { language: 'en', words, session: createSession(words), pwa: fakePwa() });
  await waitFor(() => all('g[transform^="scale"]').length > 0);
  await flush();
});
afterEach(clear);

const button = (text: string): HTMLElement => {
  const found = all('main button, main [role="menuitem"], dialog button').find(
    (el) => el.textContent.trim() === text,
  );
  if (found === undefined) throw new Error(`no button ${text}`);
  return found;
};
const key = async (name: string, more: KeyboardEventInit = {}): Promise<boolean> => {
  const event = new KeyboardEvent('keydown', {
    key: name,
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
    ...more,
  });
  document.body.dispatchEvent(event);
  await flush();
  return event.defaultPrevented;
};
const addShape = async (): Promise<void> => {
  all('button')
    .find((el) => el.getAttribute('aria-label') === 'Rectangle' || el.title === 'Rectangle')
    ?.click();
  await waitFor(() => document.title.startsWith('•'));
};

test('opens the file it was started with, and saves it with the keyboard', async () => {
  const file = fakeFile('plan.drawio', drawing('Hello'));
  launch([]);
  launch([file]);
  await waitFor(() => all('[data-thing="a"]').length > 0);
  expect(document.title).toBe('plan.drawio – meguri');
  expect(one('h1').textContent).toBe('plan.drawio');
  await addShape();
  expect(one('h1 + [role="status"]').textContent).toBe('Edited');
  expect(await key('s')).toBe(true);
  await waitFor(() => !document.title.startsWith('•'));
  expect(file.text.match(/vertex="1"/gu)).toHaveLength(2);
  expect(await key('x')).toBe(false);
  expect(await key('s', { ctrlKey: false })).toBe(false);
});

test('asks before changes are thrown away, also when the window closes', async () => {
  const leaving = (): boolean => {
    const event = new Event('beforeunload', { cancelable: true });
    dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(leaving()).toBe(false);
  await addShape();
  expect(leaving()).toBe(true);
  button('New').click();
  const asks = (): boolean =>
    all('dialog[open]').some((el) => el.textContent.includes('Save your changes?'));
  await waitFor(asks);
  // As the browser does when “Cancel” or Escape closes it
  one('dialog[open]').dispatchEvent(new Event('close'));
  await waitFor(() => !asks());
  expect(document.title.startsWith('•')).toBe(true);
  button('New').click();
  await waitFor(asks);
  button('Don’t save').click();
  await waitFor(() => !document.title.startsWith('•'));
});

test('“Open” in the menu of the editor and the key both choose a file', async () => {
  let times = 0;
  platform().showOpenFilePicker = async () => {
    times += 1;
    throw new Error('broken');
  };
  await key('o');
  all('button')
    .find((el) => el.textContent.trim() === 'File' || el.getAttribute('aria-label') === 'File')
    ?.click();
  await flush();
  all('[role="menuitem"]')
    .find((el) => el.textContent.trim().startsWith('Open'))
    ?.click();
  await waitFor(() => times === 2);
  // The last refusal is told too, before the message is closed
  await flush();
  await waitFor(() => all('[data-notice][role="alert"]').length === 1);
  all('[data-notice][role="alert"] button')[0]?.click();
  await waitFor(() => all('[data-notice][role="alert"]').length === 0);
  delete platform().showOpenFilePicker;
});

test('saves under another name', async () => {
  const names: string[] = [];
  platform().showSaveFilePicker = async ({ suggestedName }) => {
    names.push(suggestedName);
    return fakeFile('b.drawio', '');
  };
  await key('s');
  await waitFor(() => document.title.startsWith('b.drawio'));
  await key('s', { shiftKey: true });
  // Only a file has it: anything else is saved as one
  button('Save as').click();
  await flush();
  expect(names).toEqual(['Untitled.megu', 'b.drawio', 'b.drawio']);
  delete platform().showSaveFilePicker;
});

test('offers to install itself while the browser would', async () => {
  const shown = (): boolean =>
    all('main button').some((el) => el.textContent === 'Install the app');
  expect(shown()).toBe(false);
  tell({ way: 'prompt' });
  await waitFor(shown);
  button('Install the app').click();
  await waitFor(() => !shown());
  expect(asked).toEqual(['install']);
});

test('offers a newer version only while no file and no change would be lost', async () => {
  const shown = (): boolean => all('main button').some((el) => el.textContent === 'Update the app');
  expect(shown()).toBe(false);
  tell({ ready: true });
  await waitFor(shown);
  button('Update the app').click();
  expect(asked).toEqual(['update']);
  await addShape();
  expect(shown()).toBe(false);
});

test('says what a file of Markdown does not keep, until that is closed', async () => {
  launch([fakeFile('plan.md', '```mermaid\ngraph TD\n  a --> b\n```\n')]);
  await waitFor(() => document.body.textContent.includes('only their text is saved'));
  const close = all('button').find((found) => found.getAttribute('aria-label') === 'Close');
  close?.click();
  await flush();
  expect(document.body.textContent).not.toContain('only their text is saved');
  launch([fakeFile('words.md', 'Only words\n')]);
  await waitFor(() => all('article p').some((found) => found.textContent === 'Only words'));
  expect(document.body.textContent).not.toContain('only their text is saved');
});

test('a letter takes a tool at once, with the focus on nothing yet', async () => {
  launch([fakeFile('plan.drawio', drawing('Hello'))]);
  await waitFor(() => all('[data-thing="a"]').length > 0);
  expect(document.activeElement).toBe(document.body);
  expect(await key('r', { ctrlKey: false })).toBe(true);
  expect(one('.meguri-canvas').dataset['tool']).toBe('rectangle');
});
