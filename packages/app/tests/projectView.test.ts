/** The screen with the documents of a project: how far they are, what is missing, and where it is. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { ProjectView, type ProjectViewProps } from '../src/projectView';
import { createSession } from '../src/session';
import type { Session } from '../src/sessionState';
import { wordsIn } from '../src/words';
import { fakeFile, fakeFolder } from './fakes';

setupDom();
afterEach(clear);

const table = (name: string, ...rows: readonly string[]) => fakeFile(name, rows.join('\n'));
const TESTS = '番号,元,確かめること,結果';
const files = [
  fakeFile('プロジェクト.md', '# 在庫\n\n規模: 2\n'),
  // As a Mac may name it
  table('要件一覧.csv'.normalize('NFD'), '番号,要件,状態', 'REQ-001,見る,', 'REQ-002,売る,'),
  fakeFile('設計.md', '## BD-001 画面\n元: REQ-001\n'),
  table(
    'WBS.csv',
    '番号,工程,作業,予定開始,予定終了,実績開始,実績終了,進み',
    'WBS-001,基本設計,書く,2020-01-01,2020-01-02,2020-01-01,2020-01-02,',
    'WBS-002,製造,作る,2020-01-03,2020-01-04,2020-01-03,,50%',
  ),
  table(
    '総合テスト.csv',
    TESTS,
    'ST-001,REQ-001,映る,OK',
    'ST-002,REQ-001,b,対象外',
    'ST-003,REQ-001,c,保留',
  ),
  table('課題.csv', '番号,種類,内容,見つけた工程,状態', 'IS-001,バグ,落ちる,総合テスト,完了'),
];
const opened = async (inside = files): Promise<Session> => {
  const session = createSession(wordsIn('en'));
  draw<ProjectViewProps>(ProjectView, {
    language: 'en',
    title: 'Documents',
    folder: fakeFolder('Stock', inside),
    session,
  });
  await waitFor(() => all('table, [role="alert"], h2').length > 0);
  return session;
};
const show = async (name: string): Promise<void> => {
  all('[role="tab"]')
    .find(({ textContent }) => textContent.startsWith(name))
    ?.click();
  await flush();
};
const rows = (): string[][] =>
  all('tbody tr').map((row) => [...row.children].map(({ textContent }) => textContent.trim()));

test('says how far each step is', async () => {
  await opened();
  expect(one('h1').textContent).toBe('在庫');
  const steps = rows().map(([name, days, progress = '']) => [
    name,
    days,
    /\d+%/u.exec(progress)?.[0],
  ]);
  expect(steps).toEqual([
    ['基本設計', '2020-01-01 – 2020-01-02', '100%'],
    ['製造', '2020-01-03 – 2020-01-04', '50%'],
  ]);
  await waitFor(() => all('[role="img"] svg').length === 1);
  expect(one('[role="img"] svg').textContent).toContain('作る');
});
test('says what is missing, and opens the table at its row', async () => {
  const session = await opened();
  await show('To put right (');
  expect(rows().map(([id, , problem, place]) => [id, problem, place?.normalize('NFC')])).toEqual([
    ['REQ-002', 'No design for this requirement', '要件一覧.csv:3'],
    ['REQ-002', 'No test for this', '要件一覧.csv:3'],
    ['WBS-002', 'Should have been done by 2020-01-04', 'WBS.csv:3'],
  ]);
  one('tbody a').click();
  await waitFor(() => session.state().row === 2);
  expect(session.state().name?.normalize('NFC')).toBe('要件一覧.csv');
});
test('a test that is left out is not one that is still to be run', async () => {
  await opened();
  await show('From requirements');
  const [first, second] = rows();
  expect(first?.slice(1)).toEqual(['BD-001', '', '', '', 'OK 1Held 1', '']);
  expect(second?.slice(1)).toEqual(['None', '', '', '', 'None', '']);
  await show('Tests and bugs');
  expect(rows()[2]).toEqual([
    'System tests',
    '2（1.0 per 1,000 lines）',
    '1',
    '0',
    '1',
    '0',
    '1（0.5 per 1,000 lines）',
  ]);
});
test('a folder that is none yet can be made one', async () => {
  await opened([]);
  const begin = all('button').find(({ textContent }) => textContent === 'Put the documents in');
  begin?.click();
  await waitFor(() => all('[role="tab"]').length === 4);
  expect(one('h1').textContent).toBe('Stock');
});
