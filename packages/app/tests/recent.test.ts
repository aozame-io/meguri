/** The files that were open last, and saving before another one is opened. */
import { afterEach, beforeEach, expect, test } from 'bun:test';

import { readDrawio } from 'meguri/preact';

import { flush, setupDom } from '../../../tests/dom';
import { platform, type FileHandle } from '../src/platform';
import type { Recent } from '../src/recent';
import { createSession, type Session } from '../src/session';
import { wordsIn } from '../src/words';
import { drawing, fakeFile, type FakeFile } from './fakes';

setupDom();

let session: Session;
let list: readonly FileHandle[];
const recent: Recent = {
  read: async () => list,
  async add(handle) {
    list = [handle, ...list.filter((one) => one !== handle)];
    return list;
  },
  async drop(handle) {
    list = list.filter((one) => one !== handle);
    return list;
  },
};
beforeEach(() => {
  list = [];
  session = createSession(wordsIn('en'), { recent });
});
afterEach(() => {
  delete platform().showOpenFilePicker;
  delete platform().showSaveFilePicker;
});
const names = (): string[] => session.state().recent.map(({ name }) => name);
const launched = async (file: FakeFile): Promise<void> => {
  session.launch(file);
  await flush();
};
const reopened = async (file: FakeFile): Promise<void> => {
  session.reopen(file);
  await flush();
};
const edited = async (): Promise<void> => session.edit(await readDrawio(drawing('Two')));

test('the last file is the first, also at the next start', async () => {
  const [a, b] = [fakeFile('a.drawio', drawing('A')), fakeFile('b.drawio', drawing('B'))];
  await launched(a);
  await launched(b);
  expect(names()).toEqual(['b.drawio', 'a.drawio']);
  session = createSession(wordsIn('en'), { recent });
  await session.restore();
  expect(names()).toEqual(['b.drawio', 'a.drawio']);
  await reopened(a);
  expect(session.state().name).toBe('a.drawio');
  expect(names()).toEqual(['a.drawio', 'b.drawio']);
});
test('a new drawing is there once it is saved', async () => {
  platform().showSaveFilePicker = async () => fakeFile('new.megu', '');
  await edited();
  expect(names()).toEqual([]);
  await session.save();
  await flush();
  expect(names()).toEqual(['new.megu']);
});
test('one that is gone says so, and leaves the list', async () => {
  const file = fakeFile('a.drawio', drawing('A'));
  await launched(file);
  session.create();
  file.gone = true;
  await reopened(file);
  expect(session.state()).toMatchObject({ failed: 'gone', name: undefined });
  expect(names()).toEqual([]);
});
test('one that the reader does not allow is not opened, and stays in the list', async () => {
  const file = fakeFile('a.drawio', drawing('A'));
  await launched(file);
  session.create();
  file.allowed = 'denied';
  await reopened(file);
  expect(session.state()).toMatchObject({ failed: undefined, name: undefined });
  expect(names()).toEqual(['a.drawio']);
});

test('changes can be saved before another file takes their place', async () => {
  const [a, b] = [fakeFile('a.drawio', drawing('A')), fakeFile('b.drawio', drawing('B'))];
  await launched(a);
  await edited();
  await reopened(b);
  expect(session.state().question?.kind).toBe('discard');
  await session.saveFirst();
  await flush();
  expect(a.text).toContain('value="Two"');
  expect(session.state()).toMatchObject({ name: 'b.drawio', edited: false });
});
test('and when they could not be saved, nothing takes their place', async () => {
  const [a, b] = [fakeFile('a.drawio', drawing('A')), fakeFile('b.drawio', drawing('B'))];
  await launched(a);
  await edited();
  a.allowed = 'denied';
  await reopened(b);
  await session.saveFirst();
  await flush();
  expect(session.state()).toMatchObject({ name: 'a.drawio', edited: true, failed: 'notSaved' });
  session.create();
  platform().showSaveFilePicker = async () => {
    throw new DOMException('closed', 'AbortError');
  };
  session.answer(false);
  expect(session.state()).toMatchObject({ name: 'a.drawio', edited: true });
});
