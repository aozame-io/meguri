/** The drawings that the app keeps by itself, and what it keeps of a file. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { readDrawio } from 'meguri/preact';

import { flush, setupDom } from '../../../tests/dom';
import { platform } from '../src/platform';
import { createSession } from '../src/session';
import type { Session } from '../src/sessionState';
import { copied, renamed } from '../src/shelf';
import { wordsIn } from '../src/words';
import { drawing, fakeDisk, fakeFile, fakeShelf, type FakeDisk, type FakeFile } from './fakes';

setupDom();

let disk: FakeDisk;
let session: Session;
/** Another window of the app, or the next start. */
const opened = async (id?: string, asked?: 'last'): Promise<Session> => {
  const next = createSession(wordsIn('en'), fakeShelf(disk));
  await next.start(id, asked);
  return next;
};
beforeEach(async () => {
  disk = fakeDisk();
  session = await opened();
});
afterEach(() => {
  delete platform().showOpenFilePicker;
  delete platform().showSaveFilePicker;
});
const editTo = async (text: string, by = session): Promise<void> => {
  by.edit(await readDrawio(drawing(text)));
};
const launched = async (file: FakeFile): Promise<void> => {
  session.launch(file);
  await flush();
};
const textIn = ({ state }: Session): string => JSON.stringify(state().opened);
const stored = (): string => [...disk.texts.values()].join('\n');
/** The window is closed: the browser lets go of what it had. */
const ended = async (): Promise<void> => {
  await session.keep();
  disk.held.clear();
};

describe('a drawing without a file', () => {
  test('comes into the list with its first change, and is kept without a word', async () => {
    expect(session.state()).toMatchObject({ atList: false, current: undefined });
    await session.keep();
    expect(disk.entries.size).toBe(0);
    await editTo('One');
    expect(session.state()).toMatchObject({ edited: true, inFile: false });
    expect(await session.keep()).toBe(true);
    expect(session.state()).toMatchObject({ edited: false, kept: true });
    expect(stored()).toContain('One');
    const [entry] = disk.entries.values();
    expect(entry?.picture).toStartWith('<svg');
  });

  test('is kept a moment after an edit', async () => {
    await editTo('One');
    await Bun.sleep(900);
    expect(stored()).toContain('One');
  });

  test('another one takes its place without a question, and the first stays in the list', async () => {
    await editTo('One');
    session.create();
    await flush();
    expect(session.state()).toMatchObject({ question: undefined, current: undefined });
    await editTo('Two');
    session.list();
    await flush();
    expect(session.state()).toMatchObject({ atList: true, current: undefined });
    expect(session.state().entries).toHaveLength(2);
    const first = session
      .state()
      .entries.find(({ id }) => disk.texts.get(id)?.includes('One') === true);
    session.resume(first?.id ?? '');
    await flush();
    expect(session.state()).toMatchObject({ atList: false, current: first?.id, edited: false });
    expect(textIn(session)).toContain('One');
  });

  test('is there again when the page is loaded anew, and on a phone at the next start', async () => {
    await editTo('One');
    await session.keep();
    const id = session.state().current;
    await ended();
    expect(textIn(await opened(id))).toContain('One');
    disk.held.clear();
    expect(textIn(await opened(undefined, 'last'))).toContain('One');
    disk.held.clear();
    const plain = await opened();
    expect(plain.state().atList).toBe(true);
  });

  test('is open in one window only', async () => {
    await editTo('One');
    await session.keep();
    const other = await opened(session.state().current);
    expect(other.state()).toMatchObject({ atList: true, current: undefined });
    other.resume(session.state().current ?? '');
    await flush();
    expect(other.state()).toMatchObject({ failed: 'elsewhere', atList: true });
    session.create();
    await flush();
    other.resume(other.state().entries[0]?.id ?? '');
    await flush();
    expect(textIn(other)).toContain('One');
  });

  test('has the name that it is given', async () => {
    await editTo('One');
    session.rename(' Plan ');
    await flush();
    expect(session.state().name).toBe('Plan');
    expect([...disk.entries.values()][0]?.name).toBe('Plan');
    session.rename(' ');
    expect(session.state().name).toBeUndefined();
  });

  test('is not thrown away without a yes where nothing can be kept', async () => {
    disk.isFull = true;
    await editTo('One');
    session.create();
    await flush();
    expect(session.state()).toMatchObject({ kept: false, edited: true });
    expect(session.state().question?.kind).toBe('discard');
    session.answer(false);
    expect(session.state()).toMatchObject({ edited: true, question: undefined });
    const file = fakeFile('new.megu', '');
    platform().showSaveFilePicker = async () => file;
    session.create();
    await flush();
    session.instead();
    await flush();
    expect(file.text).toContain('One');
    expect(session.state()).toMatchObject({ name: undefined, edited: false });
  });
});

describe('a drawing of a file', () => {
  test('is in the list, and only “Save” writes to the file', async () => {
    const file = fakeFile('plan.drawio', drawing('One'));
    await launched(file);
    expect([...disk.entries.values()]).toMatchObject([{ name: 'plan.drawio', unsaved: false }]);
    expect(disk.texts.size).toBe(0);
    await editTo('Two');
    await session.keep();
    expect(session.state().edited).toBe(true);
    expect(file.text).toContain('One');
    expect(stored()).toContain('Two');
    await session.save();
    expect(file.text).toContain('Two');
    expect(disk.texts.size).toBe(0);
  });

  test('has its unsaved changes at the next start, and still saves to the same file', async () => {
    const file = fakeFile('plan.drawio', drawing('One'));
    await launched(file);
    await editTo('Two');
    const id = session.state().current;
    await ended();
    const next = await opened(id);
    expect(next.state()).toMatchObject({ name: 'plan.drawio', edited: true, inFile: true });
    file.changed = 9;
    await next.save();
    expect(next.state().question?.kind).toBe('overwrite');
    next.answer(true);
    await flush();
    expect(file.text).toContain('Two');
    expect(next.state().edited).toBe(false);
  });

  test.each([true, false])('asks which one when it is opened again: the file %p', async (yes) => {
    const file = fakeFile('plan.drawio', drawing('One'));
    await launched(file);
    await editTo('Two');
    session.create();
    await flush();
    await launched(file);
    expect(session.state().question?.kind).toBe('leftover');
    if (yes) session.answer(true);
    else session.instead();
    await flush();
    expect(session.state().edited).toBe(!yes);
    expect(textIn(session)).toContain(yes ? 'One' : 'Two');
    expect(disk.entries.size).toBe(1);
  });

  test('leaves the list when the file is gone', async () => {
    const file = fakeFile('plan.drawio', drawing('One'));
    await launched(file);
    session.list();
    await flush();
    file.gone = true;
    session.resume(session.state().entries[0]?.id ?? '');
    await flush();
    expect(session.state()).toMatchObject({ failed: 'gone', atList: true, entries: [] });
  });

  test('takes the place of the drawing that is saved into it', async () => {
    const file = fakeFile('plan.drawio', drawing('One'));
    await launched(file);
    session.create();
    await flush();
    await editTo('Two');
    platform().showSaveFilePicker = async () => file;
    await session.save();
    expect([...disk.entries.values()]).toMatchObject([{ name: 'plan.drawio', unsaved: false }]);
  });
});

test('a copy and a new name keep the kind of the file', async () => {
  const shelf = fakeShelf(disk);
  const entry = { id: 'a', name: 'plan.drawio', used: 1, picture: undefined, place: undefined };
  await shelf.write({ ...entry, unsaved: false }, 'text');
  await copied(shelf, { ...entry, unsaved: false }, (name) => `Copy of ${name ?? ''}`);
  await renamed(shelf, { ...entry, unsaved: false }, 'other');
  const all = [...disk.entries.values()].map(({ id, name }) => [name, disk.texts.get(id)]);
  expect(all).toEqual([
    ['Copy of plan.drawio', 'text'],
    ['other.drawio', 'text'],
  ]);
});
