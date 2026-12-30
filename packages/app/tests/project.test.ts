/** The documents of a project in the folder that is open. */
import { expect, test } from 'bun:test';

import { newProject } from '@meguri-dev/project';

import { beginProject, openProject } from '../src/projectFolder';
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
