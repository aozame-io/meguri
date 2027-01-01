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
  await show('Traceability');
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

const WBS = '番号,工程,作業,予定開始,予定終了\r\n"WBS-001",製造,"作る, 直す",2027/2/1,2027/2/3\r\n';
const barNow = (): string | null | undefined =>
  all('button[data-fixed]')[0]?.getAttribute('aria-label');
const chartOf = async (text = WBS) => {
  const wbs = fakeFile('WBS.csv', text);
  await opened([fakeFile('プロジェクト.md', '# 在庫\n'), wbs]);
  await waitFor(() => all('button[data-fixed]').length > 0);
  return wbs;
};
const press = async (key: string, shiftKey = false): Promise<void> => {
  one('button[data-fixed]').dispatchEvent(
    new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }),
  );
  await flush();
};
test('a bar moves the days of its task in the table, and back again', async () => {
  const wbs = await chartOf();
  await press('ArrowRight');
  await press('ArrowRight', true);
  expect(barNow()).toBe('WBS-001 作る, 直す 2027-02-02 – 2027-02-05');
  expect(wbs.text).toBe(WBS);
  one('button[data-fixed]').click();
  await waitFor(() => wbs.text !== WBS);
  expect(wbs.text).toBe(
    WBS.replace('"WBS-001"', 'WBS-001').replace('2/1,2027/2/3', '2/2,2027/2/5'),
  );
  await waitFor(() => all('button').some(({ textContent }) => textContent === 'Take it back'));
  all('button')
    .find(({ textContent }) => textContent === 'Take it back')
    ?.click();
  await waitFor(() => wbs.text.includes('2027/2/1,2027/2/3'));
});
test('Escape leaves the days as they were, and a task keeps one day', async () => {
  const wbs = await chartOf();
  await press('ArrowRight');
  await press('Escape');
  expect(barNow()).toContain('2027-02-01 – 2027-02-03');
  await Array.from({ length: 5 }).reduce<Promise<void>>(async (before) => {
    await before;
    await press('ArrowLeft', true);
  }, Promise.resolve());
  expect(barNow()).toContain('2027-02-01 – 2027-02-01');
  expect(wbs.text).toBe(WBS);
});
test('days that another program changed are not written over', async () => {
  const wbs = await chartOf();
  wbs.text = WBS.replace('2027/2/3', '2027/2/9');
  wbs.changed += 1;
  await press('ArrowRight');
  one('button[data-fixed]').click();
  await waitFor(() => all('[role="alert"]').length > 0);
  expect(one('[role="alert"]').textContent).toContain('something else by now');
  await waitFor(() => barNow()?.includes('2027-02-09') === true);
  expect(wbs.text).toContain('2027/2/1,2027/2/9');
});
test('nothing is written without a yes, and a copy cannot be written at all', async () => {
  const wbs = await chartOf();
  wbs.allowed = 'denied';
  await press('ArrowRight');
  one('button[data-fixed]').click();
  await waitFor(() => all('[role="alert"]').length > 0);
  expect(wbs.text).toBe(WBS);
  expect(barNow()).toContain('2027-02-01');
  clear();
  const copy = Object.assign(fakeFile('WBS.csv', WBS), { isCopy: true as const });
  await opened([fakeFile('プロジェクト.md', '# 在庫\n'), copy]);
  await waitFor(() => all('button[data-fixed="true"]').length > 0);
  await press('ArrowRight');
  expect(barNow()).toContain('2027-02-01');
});

const LIST = '番号,要件\nREQ-001,見る\nREQ-002,売る\n';
const matrix = async () => {
  const design = fakeFile('設計.md', '## BD-001 画面\n\n元: REQ-001\n\n## BD-002 表\n');
  const runs = fakeFile('総合.csv', `${TESTS}\r\nST-001,REQ-001,"映る, 速く",OK\r\nST-002\r\n`);
  await opened([fakeFile('プロジェクト.md', '# 在庫\n'), fakeFile('要件.csv', LIST), design, runs]);
  await show('Traceability');
  return { design, runs };
};
const buttonOf = (label: string): HTMLElement => one(`button[aria-label="${label}"]`);
const choose = async (id: string): Promise<void> => {
  const box = all('dialog li').find(({ textContent }) => textContent.startsWith(id));
  box?.querySelector('input')?.click();
  await flush();
};
const pressed = async (name: string): Promise<void> => {
  all('button, [role="switch"], label')
    .findLast(({ textContent }) => textContent.trim() === name)
    ?.click();
  await flush();
};
test('a requirement is linked to a design and a test in their own files', async () => {
  const { design, runs } = await matrix();
  buttonOf('Link REQ-002: Basic design').click();
  await flush();
  await choose('BD-001');
  await choose('BD-002');
  await pressed('Save');
  await waitFor(() => design.text.includes('BD-002 表\n\n元: REQ-002\n'));
  expect(design.text).toStartWith('## BD-001 画面\n\n元: REQ-001, REQ-002\n\n## BD-002 表\n');
  await waitFor(() => rows()[1]?.[1]?.startsWith('BD-001') === true);
  buttonOf('Link REQ-002: System tests').click();
  await flush();
  await choose('ST-002');
  await pressed('Save');
  await waitFor(() => runs.text.includes('ST-002,REQ-002'));
  expect(runs.text).toContain('ST-001,REQ-001,"映る, 速く",OK\r\n');
  await waitFor(() => rows()[1]?.[5] === 'Not run 1');
});
test('a link is let go, and nothing is written over what another program changed', async () => {
  const { runs } = await matrix();
  const before = runs.text;
  buttonOf('System tests of REQ-001').click();
  await flush();
  await choose('ST-001');
  runs.text = before.replace('REQ-001', 'REQ-002');
  runs.changed += 1;
  await pressed('Save');
  await waitFor(() => all('[role="alert"]').length > 0);
  expect(runs.text).toBe(before.replace('REQ-001', 'REQ-002'));
  await waitFor(() => rows()[1]?.[5] === 'OK 1');
  buttonOf('System tests of REQ-002').click();
  await flush();
  await choose('ST-001');
  await pressed('Save');
  await waitFor(() => runs.text.includes('ST-001,,'));
});
test('only what is left is shown, also as trees whose boxes open their files', async () => {
  await matrix();
  await pressed('Only what is left to do');
  expect(rows().map(([name]) => name)).toEqual(['REQ-002 売る']);
  await pressed('Only what is left to do');
  all('input[type="radio"]').at(-1)?.click();
  await waitFor(() => all('[role="group"] svg').length === 2);
  const boxes = all('[role="group"] button').map((box) => box.getAttribute('aria-label'));
  expect(boxes).toEqual(['REQ-001 見る', 'BD-001 画面', 'ST-001 映る, 速く', 'REQ-002 売る']);
});
