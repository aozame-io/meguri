/** Another program changes the file that is open. */
import { expect, test } from 'bun:test';

import { createSession } from '../src/session';
import { wordsIn } from '../src/words';
import { drawing, fakeFile } from './fakes';

const textsIn = (session: ReturnType<typeof createSession>): string => session.text();
async function openedFile() {
  const file = fakeFile('plan.drawio', drawing('Before'));
  const session = createSession(wordsIn('en'));
  session.launch(file);
  await Bun.sleep(20);
  return { file, session };
}

test('its change comes in by itself, and nothing has to be saved', async () => {
  const { file, session } = await openedFile();
  Object.assign(file, { text: drawing('After'), changed: 5 });
  await session.look();
  expect(textsIn(session)).toContain('After');
  expect(session.state()).toMatchObject({ edited: false, outside: 'taken' });
});

test('a file that is half written is left until it is whole', async () => {
  const { file, session } = await openedFile();
  Object.assign(file, { text: drawing('After').slice(0, 60), changed: 5 });
  await session.look();
  expect(textsIn(session)).toContain('Before');
  file.text = drawing('After');
  await session.look();
  expect(textsIn(session)).toContain('After');
});

test('what was changed here stays, and saving does not ask', async () => {
  const { file, session } = await openedFile();
  const { opened } = session.state();
  const pages = opened.pages.map((page) => ({ ...page, name: 'Mine' }));
  session.edit({ ...opened, pages });
  Object.assign(file, { text: drawing('After'), changed: 5 });
  await session.look();
  expect(session.state()).toMatchObject({ edited: true, outside: 'taken' });
  await session.save();
  expect(session.state().question).toBeUndefined();
  expect(file.text).toContain('After');
  expect(file.text).toContain('Mine');
});

test('what it changed can be looked at until it was seen, also when it goes on', async () => {
  const { file, session } = await openedFile();
  const { opened } = session.state();
  expect(session.state().before).toBeUndefined();
  Object.assign(file, { text: drawing('After'), changed: 5 });
  await session.look();
  Object.assign(file, { text: drawing('Later'), changed: 6 });
  await session.look();
  expect(session.state()).toMatchObject({ before: opened, reviews: false });
  session.review(true);
  expect(session.state()).toMatchObject({ before: opened, reviews: true });
  session.review(false);
  expect(session.state()).toMatchObject({ before: undefined, reviews: false });
});
