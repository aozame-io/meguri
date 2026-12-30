/** The documents of a project in the folder that is open. */
import { expect, test } from 'bun:test';

import { newProject } from '@meguri-dev/project';

import { beginProject, openProject } from '../src/projectFolder';
import { createSession } from '../src/session';
import { wordsIn } from '../src/words';
import { fakeFile, fakeFolder } from './fakes';

test('a folder without a project is one after its documents were put in', async () => {
  const folder = fakeFolder('在庫', []);
  const before = await openProject(folder);
  expect(before.project).toBeUndefined();
  expect(await beginProject(folder, '在庫')).toBe(true);
  const { project, handles } = await openProject(folder);
  expect(project?.name).toBe('在庫');
  expect([...handles.keys()].toSorted()).toEqual(
    newProject('')
      .map(({ path }) => path)
      .toSorted(),
  );
});

test('what is there already stays as it is', async () => {
  const own = fakeFile('要件一覧.csv', '番号,要件\nREQ-001,見る\n');
  const folder = fakeFolder('在庫', [fakeFolder('01_要件定義', [own])]);
  await beginProject(folder, '在庫');
  expect(own.text).toBe('番号,要件\nREQ-001,見る\n');
  const { project } = await openProject(folder);
  expect(project?.traces.map(({ requirement }) => requirement.title)).toEqual(['見る']);
});

test('nothing is written when the reader does not allow it', async () => {
  const folder = fakeFolder('在庫', []);
  folder.allowed = 'denied';
  expect(await beginProject(folder, '在庫')).toBe(false);
  expect(folder.inside).toEqual([]);
});

test('a table opens at the row of a number, also below a cell with several lines', async () => {
  const table = fakeFile('要件一覧.csv', '番号,要件\nREQ-001,"見る\n探す"\n\nREQ-002,売る\n');
  const folder = fakeFolder('在庫', [
    fakeFile('プロジェクト.md', '# 在庫\n'),
    fakeFolder('01_要件定義', [table]),
  ]);
  const { project } = await openProject(folder);
  const second = project?.traces[1]?.requirement;
  expect(second).toMatchObject({ id: 'REQ-002', line: 5, row: { place: 3 } });
  const session = createSession(wordsIn('ja'));
  session.launch(table, second?.row?.place);
  await Bun.sleep(5);
  expect(session.state().row).toBe(3);
  expect(session.state().opened.pages[0]?.cells?.rows[3]).toEqual(['REQ-002', '売る']);
  // The next file has nothing to do with it
  session.launch(fakeFile('課題.csv', '番号\n'));
  await Bun.sleep(5);
  expect(session.state()).toMatchObject({ name: '課題.csv', row: undefined });
});
