/** `meguri project`: a folder is begun, looked through, and its days are drawn. */
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { readDiagram } from '@meguri-dev/core';

import { onProject } from '../src/project';

let folder = '';
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'meguri-project-'));
});
afterEach(() => rm(folder, { recursive: true }));

test('begins one, and keeps what is there', async () => {
  const list = join(folder, '01_要件定義', '要件一覧.csv');
  await Bun.write(list, '番号,要件\nREQ-001,見る\n');
  const { text } = await onProject(['new', folder, 'Our', 'shop'], undefined);
  expect(text).toContain(`kept  ${list}`);
  expect(await Bun.file(list).text()).toBe('番号,要件\nREQ-001,見る\n');
  const told = await onProject([folder], undefined);
  expect(told.isSound).toBe(true);
  expect(told.text).toStartWith('Our shop on ');
  expect(told.text).toContain('not begun: Basic design, ');
  expect(told.text).toEndWith('nothing is missing');
});
test('says where something is missing', async () => {
  await onProject(['new', folder], undefined);
  await Bun.write(join(folder, '課題.csv'), '番号,内容,関係\nIS-001,"a\nb",REQ-009\n');
  const { text, isSound } = await onProject([folder], undefined);
  expect(isSound).toBe(false);
  expect(text).toEndWith('課題.csv:2 IS-001 a\nb: There is no REQ-009');
});
test('names of files can have their letters in parts, as on a Mac', async () => {
  await Bun.write(join(folder, 'プロジェクト.md'.normalize('NFD')), '# 在庫\n');
  await Bun.write(join(folder, 'テスト.csv'.normalize('NFD')), '番号,結果\nUT-001,たぶん\n');
  // Some systems put them together by themselves
  const inside = await readdir(folder);
  expect(inside.map((name) => name.normalize('NFC'))).toContain('プロジェクト.md');
  const { text } = await onProject([folder], undefined);
  expect(text).toContain('テスト.csv:2 UT-001');
});
test('the days of the tasks are a chart, also in a file', async () => {
  await onProject(['new', folder], undefined);
  await expect(onProject(['schedule', folder], undefined)).rejects.toThrow('no task has a day');
  await Bun.write(
    join(folder, 'WBS.csv'),
    '番号,工程,作業,予定開始,予定終了\nWBS-901,製造,作る,2027-02-01,2027-02-02\n',
  );
  const out = join(folder, 'plan.mmd');
  const { text } = await onProject(['schedule', folder], out);
  expect(text).toBe(out);
  expect(await Bun.file(out).text()).toContain('作る :');
});
test('the table from the requirements to the tests is a workbook, or Markdown', async () => {
  await onProject(['new', folder, '在庫'], undefined);
  const out = join(folder, 'rtm.xlsx');
  await expect(onProject(['rtm', folder], out)).rejects.toThrow('no requirements yet');
  await Bun.write(join(folder, '01_要件定義', '要件一覧.csv'), '番号,要件\nREQ-001,見る\n');
  const made = await onProject(['rtm', folder], out);
  expect(made.text).toBe(out);
  const { pages } = await readDiagram(new File([await Bun.file(out).bytes()], 'rtm.xlsx'));
  expect(pages[0]?.cells?.rows[1]?.slice(0, 2)).toEqual(['REQ-001', '見る']);
  const { text } = await onProject(['rtm', folder], undefined, 'en');
  expect(text).toContain('| Requirement ID | Requirement |');
  await expect(onProject(['rtm', folder], join(folder, 'a.pdf'))).rejects.toThrow('.xlsx or .md');
});
test('a folder without one, or none at all, is refused', async () => {
  await expect(onProject([], undefined)).rejects.toThrow('name the folder');
  await expect(onProject([folder], undefined)).rejects.toThrow('has no プロジェクト.md');
  await expect(onProject([join(folder, 'gone')], undefined)).rejects.toThrow('no folder');
  await expect(onProject(['make', folder], undefined)).rejects.toThrow(
    'new, rtm, schedule or a folder',
  );
});
