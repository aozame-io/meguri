/** Files of SQL and Mermaid: saved without harm to their text, while the app remembers the rest. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import assert from 'node:assert/strict';

import type { Diagram } from 'meguri/preact';

import { flush, setupDom } from '../../../tests/dom';
import { savedName } from '../src/format';
import { platform } from '../src/platform';
import { createSession } from '../src/session';
import type { Session } from '../src/sessionState';
import { wordsIn } from '../src/words';
import { fakeDisk, fakeFile, fakeShelf, type FakeDisk, type FakeFile } from './fakes';

setupDom();

const SQL = '-- the shop\nCREATE TABLE users (\n  id bigint PRIMARY KEY, -- who\n  name text\n);\n';
let disk: FakeDisk;
let session: Session;
let file: FakeFile;
const start = async (): Promise<void> => {
  disk.held.clear();
  session = createSession(wordsIn('en'), fakeShelf(disk));
  await session.start();
};
const launch = async (): Promise<void> => {
  session.launch(file);
  await Bun.sleep(5);
  await flush();
};
/** Writes another text on the shape that says so, and gives the table a color. */
const renamed = (diagram: Diagram, from: string, to: string): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({
    ...page,
    things: page.things.map((thing) => {
      if (thing.kind !== 'shape') return thing;
      if (thing.text.some(({ text }) => text.includes(from)))
        return { ...thing, text: [{ text: to }] };
      return thing.text.some(({ text }) => text === 'users')
        ? { ...thing, look: { ...thing.look, fill: '#ff0000' } }
        : thing;
    }),
  })),
});
beforeEach(async () => {
  disk = fakeDisk();
  file = fakeFile('shop.sql', SQL);
  await start();
  await launch();
});
afterEach(() => {
  delete platform().showSaveFilePicker;
});

describe('a file of SQL', () => {
  test('belongs to its drawing, and only what was changed is written', async () => {
    expect(session.state()).toMatchObject({ inFile: true, name: 'shop.sql', edited: false });
    session.edit(renamed(session.state().opened, 'name', 'title: text'));
    await session.keep();
    expect(file.text).toBe(SQL);
    await session.save();
    expect(file.text).toBe(SQL.replace('name', 'title'));
    expect(session.state()).toMatchObject({ edited: false, failed: undefined });
  });

  test('has its colors again after a new start, also when another program changed it', async () => {
    session.edit(renamed(session.state().opened, 'name', 'title: text'));
    await session.save();
    file.text = file.text.replace('title text', 'title text,\n  mail text');
    file.changed += 1;
    await start();
    const [entry] = session.state().entries;
    session.resume(entry?.id ?? '');
    await Bun.sleep(5);
    await flush();
    const seen = JSON.stringify(session.state().opened);
    expect(seen).toContain('#ff0000');
    expect(seen).toContain('mail: text');
    expect(session.state().edited).toBeFalse();
  });

  test('is not touched when it has no words for a change', async () => {
    const { opened } = session.state();
    const [page] = opened.pages;
    assert(page);
    session.edit({ ...opened, pages: [{ ...page, things: page.things.slice(0, 1) }] });
    await session.save();
    expect(file.text).toBe(SQL);
    expect(session.state()).toMatchObject({ failed: 'notTold', edited: true });
  });
});

test('a drawing that no text was made into is saved in a form of ours, whatever it is called', async () => {
  const { opened } = session.state();
  expect(savedName('shop.sql', opened)).toBe('shop.sql');
  expect(savedName('shop.sql', { ...opened, pages: [] })).toBe('shop.megu');
});

test('a schema of Drizzle is written back into the code, with all that the drawing does not know', async () => {
  const code = `import { integer, pgTable, text } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: integer().primaryKey(),
  name: text().$defaultFn(() => made()), // who
});
export type User = typeof users.$inferSelect;
`;
  file = fakeFile('schema.ts', code);
  await launch();
  expect(session.state()).toMatchObject({ inFile: true, name: 'schema.ts', edited: false });
  session.edit(renamed(session.state().opened, 'name', 'title: text'));
  await session.save();
  expect(file.text).toBe(code.replace('text().', "text('title')."));
  expect(session.state()).toMatchObject({ edited: false, failed: undefined });
});

test('a design for DynamoDB is saved as the text it was', async () => {
  const text =
    'dynamodb\n\nreads All\n  one: User by id\n\ntable App\n  key: PK\n\nitem User\n  PK = USER#{id}\n  name: S\n';
  file = fakeFile('app.dynamo', text);
  await launch();
  expect(session.state()).toMatchObject({ inFile: true, name: 'app.dynamo', edited: false });
  session.edit(renamed(session.state().opened, 'name: S', 'title: S'));
  await session.save();
  expect(file.text).toBe(text.replace('name: S', 'title: S'));
});

test('a design for MongoDB belongs to its drawing as well', async () => {
  const text =
    'mongodb\n\nreads All\n  one: users by name\n\ncollection users\n  _id: objectId\n  name: string\n  index name\n';
  file = fakeFile('app.mongo', text);
  await launch();
  expect(session.state()).toMatchObject({ inFile: true, name: 'app.mongo', edited: false });
  session.edit(renamed(session.state().opened, 'name: string', 'name: string (required)'));
  await session.save();
  expect(file.text).toBe(text.replace('name: string', 'name: string (required)'));
});
