/** Looking at all files of a folder, and at a PDF by itself. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { startPwa } from '@okeru/pwa';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { App, type AppProps } from '../src/app';
import { readHandle } from '../src/disk';
import { inField, outOfField } from '../src/fileText';
import { filesIn, insideOf, isFolder } from '../src/folder';
import { copiedFolder } from '../src/folderCopy';
import { platform } from '../src/platform';
import { seenIn } from '../src/seen';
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

const placed = (path: string, text: string): File => {
  const file = new File([text], path.split('/').at(-1) ?? '');
  Object.defineProperty(file, 'webkitRelativePath', { value: path });
  return file;
};

describe('a folder', () => {
  test('has all that is in it, the folders first', async () => {
    const inside = await insideOf(
      fakeFolder('Work', [
        fakeFile('10.txt', ''),
        fakeFile('9.txt', ''),
        fakeFile('.env', ''),
        fakeFolder('src', []),
        fakeFolder('.git', []),
        fakeFolder('docs', []),
      ]),
    );
    expect(inside.map(({ name }) => name)).toEqual(['docs', 'src', '.env', '9.txt', '10.txt']);
  });

  test('that the browser only copies is read in the same way', async () => {
    const folder = copiedFolder([
      placed('Work/plan.drawio', drawing('One')),
      placed('Work/docs/deep/flow.drawio', drawing('Two')),
      placed('Work/docs/spec.pdf', ''),
    ]);
    if (folder === undefined) throw new Error('no folder');
    expect(folder.name).toBe('Work');
    const inside = await insideOf(folder);
    expect(inside.map((one_) => [one_.name, isFolder(one_)])).toEqual([
      ['docs', true],
      ['plan.drawio', false],
    ]);
    const files = await filesIn(folder);
    expect(files.map(({ path }) => path)).toEqual(['plan.drawio', 'docs/deep/flow.drawio']);
    // Nothing can be written back into it
    const [first] = files;
    if (first === undefined) throw new Error('no file');
    const opened = await readHandle(first.handle);
    expect(opened.place).toBeUndefined();
    expect(copiedFolder([])).toBeUndefined();
  });
});

describe('a file is shown', () => {
  const kindOf = async (name: string, content: BlobPart): Promise<string> => {
    const { kind } = await seenIn(new File([content], name));
    return kind;
  };
  test('by its name, and by what is in it', async () => {
    const kinds = await Promise.all([
      kindOf('A.PDF', ''),
      kindOf('photo.JPG', ''),
      kindOf('plan.drawio', drawing('One')),
      kindOf('schema.sql', 'CREATE TABLE users (id bigint);'),
      kindOf('fill.sql', 'INSERT INTO users VALUES (1);'),
      kindOf('broken.drawio', 'not a drawing'),
      kindOf('data.csv', 'a,b\n1,2'),
      kindOf('main.ts', 'const a = 1;'),
      kindOf('data.bin', new Uint8Array([1, 0, 2])),
    ]);
    expect(kinds).toEqual([
      'pdf',
      'picture',
      'drawing',
      'drawing',
      'text',
      'text',
      'drawing',
      'text',
      'none',
    ]);
  });

  test('also when its text is in the old letters of Japanese, or very long', async () => {
    const old = await seenIn(new File([new Uint8Array([0x97, 0x5c, 0x96, 0xf1])], 'old.txt'));
    expect(old).toMatchObject({ kind: 'text', text: '予約', fixed: 'old' });
    // The end of the part falls into a letter
    const long = await seenIn(new File(['あ'.repeat(400_000)], 'long.txt'));
    expect(long).toMatchObject({ kind: 'text', fixed: 'cut' });
    if (long.kind === 'text') expect(new Set(long.text)).toEqual(new Set('あ'));
  });
});

describe('a text that was changed', () => {
  test('goes back with its mark at the start and with the ends of its lines', () => {
    const before = '\uFEFFa\r\nb\nc\r\n\r\nd';
    expect(inField(before)).toBe('a\nb\nc\n\nd');
    expect(outOfField(before, inField(before))).toBe(before);
    expect(outOfField(before, 'a\nb\nnew\nc\n\nd')).toBe('\uFEFFa\r\nb\nnew\r\nc\r\n\r\nd');
    expect(outOfField(before, 'a\nb\nc\n\nd\ne\n')).toBe('\uFEFFa\r\nb\nc\r\n\r\nd\r\ne\r\n');
    expect(outOfField(before, '')).toBe('\uFEFF');
    expect(outOfField('', 'a\nb')).toBe('a\nb');
    expect(outOfField('x\rx\rx\r', 'x\nx\n')).toBe('x\rx\r');
  });

  test('is what was typed, whatever that was', () => {
    const parts = ['a', 'b', '\r\n', '\n', '\r', '\uFEFF', ''];
    const some = (from: number): string =>
      Array.from({ length: 9 }, (_, at) => parts[Math.floor(from / (at * 5 + 1)) % 7]).join('');
    Array.from({ length: 3000 }, (_, at) => at * 7919).forEach((from) => {
      const before = some(from);
      const typed = inField(some(from + 31));
      expect(inField(outOfField(before, typed))).toBe(
        before.startsWith('\uFEFF') ? typed : inField(typed),
      );
      expect(outOfField(before, inField(before))).toBe(before);
    });
  });
});

describe('in the app', () => {
  let session: Session;
  let folder: FakeFolder;
  beforeEach(async () => {
    folder = fakeFolder('Work', [
      fakeFolder('docs', [fakeFile('plan.drawio', drawing('One'))]),
      fakeFile('main.ts', 'const a = 1;'),
    ]);
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      value: 600,
      configurable: true,
    });
    HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
    platform().showDirectoryPicker = async () => folder;
    const words = wordsIn('en');
    const shelf = fakeShelf(fakeDisk());
    session = createSession(words, shelf);
    draw<AppProps>(App, { language: 'en', words, session, shelf, pwa: startPwa() });
    await flush();
    session.list();
    await waitFor(() => document.title.startsWith('Drawings'));
  });
  afterEach(() => {
    clear();
    delete platform().showDirectoryPicker;
  });
  const press = (text: string): void => {
    const found = all('main button').find((el) => el.textContent === text);
    if (found === undefined) throw new Error(`no button: ${text}`);
    found.click();
  };
  const field = (): HTMLTextAreaElement => {
    const found = one('textarea');
    if (!(found instanceof HTMLTextAreaElement)) throw new Error('no field');
    return found;
  };
  const typeIn = async (text: string): Promise<void> => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  const has = (text: string): boolean => all('main button').some((el) => el.textContent === text);
  const openText = async (): Promise<FakeFile> => {
    press('Open a folder');
    await waitFor(() => all('main section li').length === 1);
    press('All files');
    await waitFor(() => rows().length === 2);
    row('main.ts');
    await waitFor(() => all('textarea').length === 1);
    const file = folder.inside[1];
    if (file === undefined || 'inside' in file) throw new Error('no file');
    return file;
  };
  const rows = () => all('[role="treeitem"]');
  const row = (text: string): void => {
    rows()
      .find((el) => el.textContent === text)
      ?.click();
  };

  test('a folder is opened in the tree, a text is shown, and a drawing goes on into the editor', async () => {
    press('Open a folder');
    await waitFor(() => all('main section li').length === 1);
    press('All files');
    await waitFor(() => rows().length === 2);
    row('main.ts');
    await waitFor(() => all('textarea').length === 1);
    expect(field().value).toBe('const a = 1;');
    row('docs');
    await waitFor(() => rows().length === 3);
    row('plan.drawio');
    await waitFor(() => all('main button').some((el) => el.textContent === 'Edit'));
    press('Edit');
    await waitFor(() => document.title.startsWith('plan.drawio'));
    expect(session.state()).toMatchObject({ over: undefined, inFile: true });
  });

  test('a text is changed and saved, and is not lost on the way', async () => {
    const file = await openText();
    expect(has('Save')).toBe(false);
    await typeIn('const a = 2;');
    expect(rows().at(-1)?.textContent).toBe('main.ts •');
    // As it was: there is nothing to save
    await typeIn('const a = 1;');
    expect(has('Save')).toBe(false);
    await typeIn('const a = 3;');
    row('docs');
    await waitFor(() => rows().length === 3);
    row('plan.drawio');
    await waitFor(() => has('Edit'));
    row('main.ts •');
    await waitFor(() => all('textarea').length === 1);
    expect(field().value).toBe('const a = 3;');
    dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
    await waitFor(() => !has('Save'));
    expect(file.text).toBe('const a = 3;');
    expect(field().value).toBe('const a = 3;');
  });

  test('a file that another program changed is only replaced after a question', async () => {
    const file = await openText();
    await typeIn('mine');
    file.text = 'theirs';
    file.changed = 9;
    press('Save');
    await waitFor(() => all('dialog button').some((el) => el.textContent === 'Replace'));
    expect(file.text).toBe('theirs');
    all('dialog button')
      .find((el) => el.textContent === 'Replace')
      ?.click();
    await waitFor(() => file.text === 'mine');
    await waitFor(() => !has('Save'));
    // Without a draft, what the others write is shown
    file.text = 'theirs again';
    file.changed = 20;
    dispatchEvent(new Event('focus'));
    await waitFor(() => field().value === 'theirs again');
  });

  test('leaving asks about a draft, and one that cannot be saved stays', async () => {
    const file = await openText();
    await typeIn('mine');
    file.allowed = 'denied';
    const answer = async (text: string): Promise<void> => {
      press(back);
      await waitFor(() => all('dialog button').some((el) => el.textContent === text));
      all('dialog button')
        .find((el) => el.textContent === text)
        ?.click();
      await flush();
    };
    const back = one('main section[aria-label] header button').textContent;
    await answer('Save');
    await waitFor(() => all('[role="alert"]').length === 1);
    expect(field().value).toBe('mine');
    expect(session.state().over).toBe('files');
    await answer('Don’t save');
    await waitFor(() => session.state().over !== 'files');
    expect(file.text).toBe('const a = 1;');
  });
});

test('a PDF is only looked at: the drawing below stays', async () => {
  const session = createSession(wordsIn('en'));
  session.launch(fakeFile('plan.drawio', drawing('One')));
  await flush();
  const { opened } = session.state();
  session.launch(fakeFile('spec.pdf', '%PDF-'));
  await flush();
  expect(session.state()).toMatchObject({ name: 'plan.drawio', opened, over: 'files' });
  expect(session.state().alone?.name).toBe('spec.pdf');
  session.lay(undefined);
  expect(session.state()).toMatchObject({ over: undefined, alone: undefined });
});
