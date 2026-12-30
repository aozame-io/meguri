/** What the files of a project say, and what is missing between them. */
import { describe, expect, test } from 'bun:test';

import { readPlan } from '../../core/src/written/plans';
import {
  dayAfter,
  dayLike,
  decoded,
  findingsOf,
  newProject,
  PROJECT_FILE,
  readProject,
  scheduleOf,
  waitingFor,
  type ProjectFile,
} from '../src/index';
import { rowsOf, tableText } from '../src/table';

const DAY = '2027-02-25';
const requirements = (...rows: readonly string[]): ProjectFile => ({
  path: '01/要件一覧.csv',
  text: ['番号,要件,状態', ...rows].join('\n'),
});
const design = (text: string): ProjectFile => ({ path: '02/設計.md', text });
const tests = (...rows: readonly string[]): ProjectFile => ({
  path: '05/テスト.csv',
  text: ['番号,元,確かめること,結果,実施日', ...rows].join('\n'),
});
const tasks = (...rows: readonly string[]): ProjectFile => ({
  path: '00/WBS.csv',
  text: ['番号,工程,作業,予定開始,予定終了,実績開始,実績終了,進み,成果物', ...rows].join('\n'),
});
const read = (...files: readonly ProjectFile[]) => readProject(files, DAY);
const found = (...files: readonly ProjectFile[]): readonly string[] =>
  findingsOf(read(...files)).map(({ kind, item, about }) => `${kind} ${item.id} ${about}`.trim());

describe('reading', () => {
  test('a cell may hold commas, quotes and lines, and the line of a row is that of the file', () => {
    const { items } = read(requirements('REQ-001,"見る,\n""探す""",', '', 'REQ-002,売る,'));
    expect(items.map(({ id, title, line }) => [id, title, line])).toEqual([
      ['REQ-001', '見る,\n"探す"', 2],
      ['REQ-002', '売る', 5],
    ]);
  });

  test('a design is a heading, and says anywhere below it what it comes from', () => {
    const { items } = read(
      design(
        '# 設計\n元: REQ-009\n\n## BD-001 注文画面\n\n### 項目\n\n- 元： REQ-001、REQ-002\n\n## まとめ\n\n元: REQ-003\n',
      ),
    );
    expect(items).toMatchObject([
      { id: 'BD-001', title: '注文画面', line: 4, from: ['REQ-001', 'REQ-002'] },
    ]);
  });

  test('hints and code are not read, and wide letters are', () => {
    const { items } = read(
      design('<!-- ✎\n## BD-001 例\n-->\n```\n## BD-002 例\n```\n## ＢＤ－００３ 本物\n'),
    );
    expect(items.map(({ id, line }) => [id, line])).toEqual([['BD-003', 7]]);
  });

  test('numbers and days are read with the signs that a keyboard gives for a hyphen in Japan', () => {
    const { items, tasks: all } = read(
      requirements('ＲＥＱ−００１,見る,', 'REQ‐002,売る,', 'REQー003,サーバー,'),
      design('## ＢＤー００１　注文画面\n元：ＲＥＱ−００１、REQ–002'),
      tasks('WBS-001,製造,a,２０２７−２−１,2027年2月3日,,,５０％,'),
    );
    expect(items.map(({ id, title, from }) => [id, title, from.join(' ')])).toEqual([
      ['REQ-001', '見る', ''],
      ['REQ-002', '売る', ''],
      ['REQ-003', 'サーバー', ''],
      ['BD-001', '注文画面', 'REQ-001 REQ-002'],
      ['WBS-001', 'a', ''],
    ]);
    expect(all).toMatchObject([{ from: '2027-02-01', to: '2027-02-03', done: 0.5 }]);
  });
  test('what is written to a table is read again, whatever is in the cells', () => {
    const cells = ['a,b', '"', 'x\ny', 'x\ry', '', '元', "'"];
    const names = cells.map((_, i) => `c${String(i)}`);
    const [row, ...more] = rowsOf(tableText([names, cells]));
    expect(names.map((name) => row?.at(name))).toEqual(cells.map((one) => one.replace('\r', '\n')));
    expect(more).toEqual([]);
  });
  test('the name and the size stand in their own lines', () => {
    const about = (text: string) => {
      const { name, size } = read({ path: PROJECT_FILE, text });
      return [name, size];
    };
    expect(about('# 在庫  \r\n\r\n規模：１２.5\r\n')).toEqual(['在庫', 12.5]);
    expect(about('# \n\n本文\n\n規模:\n\n2027 年')).toEqual(['', undefined]);
    expect(readProject(newProject(''), DAY).name).toBe('');
  });

  test('a table that Excel saved in Japan is read', () => {
    // 番号 in Shift_JIS
    expect(decoded(new Uint8Array([0x94, 0xd4, 0x8d, 0x86]))).toBe('番号');
    expect(decoded(new TextEncoder().encode('番号'))).toBe('番号');
  });
});

describe('what is missing', () => {
  const list = requirements('REQ-001,見る,', 'REQ-002,売る,', 'REQ-003,やめた,取り下げ');

  test('a step that nobody has begun is no gap', () => {
    expect(found(list)).toEqual([]);
    expect(waitingFor(read(list))).toEqual(['BD', 'DD', 'UT', 'IT', 'ST', 'AT']);
  });

  test('requirements without a design and without a test, but not those that were dropped', () => {
    expect(
      found(list, design('## BD-001 画面\n元: REQ-001'), tests('ST-001,BD-001,映る,OK,2027/2/1')),
    ).toEqual(['noDesign REQ-002', 'noTest REQ-002']);
  });

  test('designs that no test of their step tries', () => {
    expect(
      found(
        list,
        design('## BD-001 画面\n元: REQ-001 REQ-002\n## BD-002 表\n元: REQ-001'),
        tests('IT-001,BD-001,映る,,'),
      ),
    ).toEqual(['noTest BD-002']);
  });

  test('numbers that are not there, are there twice, or were dropped', () => {
    expect(
      found(
        requirements('REQ-001,見る,', 'REQ-001,売る,', 'REQ-003,やめた,廃止'),
        design('## BD-001 画面\n元: REQ-001 REQ-003 REQ-007\n## BD-002 表\n'),
      ),
    ).toEqual([
      'double REQ-001 01/要件一覧.csv:2',
      'unknown BD-001 REQ-007',
      'dropped BD-001 REQ-003',
      'noSource BD-002',
    ]);
  });

  test('a test that failed needs an issue, and a result has to be one', () => {
    const issues = { path: '00/課題.csv', text: '番号,内容,関係,状態\nIS-001,落ちる,UT-001,完了' };
    expect(
      found(
        design('## DD-001 処理\n元: BD-001\n## BD-001 画面\n元: REQ-001'),
        requirements('REQ-001,見る,'),
        tests('UT-001,DD-001,a,NG,', 'UT-002,DD-001,b,ＮＧ,', 'UT-003,DD-001,c,たぶん,2027-02-30'),
        issues,
      ),
    ).toEqual(['badResult UT-003 たぶん', 'noIssue UT-002', 'badDay UT-003 2027-02-30']);
  });

  test('tasks that are late, and documents that are not there', () => {
    expect(
      found(
        tasks(
          'WBS-001,製造,a,2027/2/1,2027/2/24,2027/2/1,,90%,',
          'WBS-002,製造,b,2027/2/24,2027/2/26,,,,',
          'WBS-003,製造,c,2027/2/1,2027/2/2,2027/2/1,2027/2/2,,00/WBS.csv',
          'WBS-004,製造,d,2027/2/1,2027/2/2,2027/2/1,2027/2/2,,03/無い.md',
          'WBS-005,製造,e,2027/2/25,2027/2/25,,,,',
        ),
      ),
    ).toEqual([
      'lateTask WBS-001 2027-02-24',
      'lateStart WBS-002 2027-02-24',
      'noDocument WBS-004 03/無い.md',
    ]);
  });

  test('a design that is given up says so below its heading', () => {
    expect(
      found(
        list,
        design(
          '## BD-001 画面\n元: REQ-001 REQ-002\n## BD-002 表\n- **状態**: 取り下げ\n元: REQ-001',
        ),
        tests('IT-001,BD-001,映る,,', 'IT-002,BD-002,出る,,'),
      ),
    ).toEqual(['dropped IT-002 BD-002']);
  });
  test('a document can be a folder, an address, or written as Windows writes a path', () => {
    const row = (document: string, i: number): string =>
      `WBS-00${String(i)},製造,a,2027/2/1,2027/2/2,2027/2/1,2027/2/2,,${document}`;
    const documents = [
      '00',
      '00/',
      String.raw`.\00\WBS.csv`,
      './00/WBS.csv',
      'https://a.example/x',
      '0',
      '0/',
    ];
    expect(found(tasks(...documents.map(row)))).toEqual([
      'noDocument WBS-005 0',
      'noDocument WBS-006 0/',
    ]);
  });
  test('of two tasks with one number, each has its own days', () => {
    const rows = ['WBS-001,製造,a,2027/2/1,2027/2/2,,,,', 'WBS-001,製造,b,2027/3/1,2027/3/2,,,,'];
    const kinds = findingsOf(read(tasks(...rows))).map(({ kind, item }) => `${kind} ${item.title}`);
    expect(kinds).toEqual(['double b', 'lateTask a']);
  });
  test('issues and findings of a review that are late or settled', () => {
    const issues = {
      path: '00/課題.csv',
      text: '番号,内容,期限,状態\nIS-001,a,2027/2/24,対応中\nIS-002,b,2027/2/24,完了\nIS-003,c,2027/2/25,\nIS-004,d,2027/2/1,取り下げ',
    };
    const reviews = {
      path: '00/レビュー.csv',
      text: '番号,工程,指摘,状態\nRV-001,製造,a,\nRV-002,製造,b,確認済み\nRV-003,設計,c,対応済み',
    };
    expect(found(issues)).toEqual(['lateIssue IS-001 2027-02-24']);
    const { phases } = read(tasks('WBS-001,製造,a,,,,,,', 'WBS-002,設計,b,,,,,,'), reviews);
    expect(phases.map(({ name, openFindings }) => [name, openFindings])).toEqual([
      ['製造', 1],
      ['設計', 1],
    ]);
  });

  test('numbers that lead in a circle end', () => {
    const { traces } = read(
      requirements('REQ-001,見る,'),
      design('## BD-001 a\n元: REQ-001 BD-002\n## BD-002 b\n元: BD-001'),
    );
    expect(traces[0]?.found.BD?.map(({ id }) => id)).toEqual(['BD-001', 'BD-002']);
  });
});

test('long tasks count more, and what was planned by today is known', () => {
  const { done, planned, phases } = read(
    tasks(
      'WBS-001,設計,a,2027-02-01,2027-02-09,2027-02-01,2027-02-09,,',
      'WBS-002,製造,b,2027-02-25,2027-02-25,,,0%,',
    ),
    { path: '00/工程の完了判定.md', text: '## 設計\n- [x] a\n- [ ] b\n' },
  );
  expect([done, planned]).toEqual([0.9, 1]);
  expect(phases).toMatchObject([
    { name: '設計', ticked: 1, points: 2 },
    { name: '製造', ticked: 0, points: 0 },
  ]);
});

test('the schedule is a Gantt chart of the tasks that have days', () => {
  const chart = scheduleOf(
    read(tasks('WBS-001,製造,"a: b, c",2027-02-01,2027-02-02,,,,', 'WBS-002,製造,d,,,,,,')),
  );
  expect(chart).toContain('section 製造\n  a  b  c :crit, WBS-001, 2027-02-01, 2027-02-02\n');
  expect(chart).not.toContain('WBS-002');
  expect(scheduleOf(read())).toBeUndefined();
});

test('a task may be called as a statement of the chart is', () => {
  const names = ['title を決める', '2027-01-01 に出す', '%% 半分', 'section 1', 'gantt を直す'];
  const chart = scheduleOf(
    read(tasks(...names.map((name, i) => `WBS-00${String(i)},製造,${name},2027/2/1,2027/2/2,,,,`))),
  );
  expect(readPlan(chart ?? '').tasks.map(({ label }) => label)).toEqual(names);
});
test('tests are counted by what came of them, without those that are left out', () => {
  const words = ['OK', '合格', 'ＮＧ', '保留', '', '未実施', '対象外', '何か'];
  const project = read(tests(...words.map((word, i) => `UT-00${String(i)},DD-001,a,${word},`)));
  expect(project.tests.UT).toEqual({ ok: 2, ng: 1, held: 1, open: 3, aside: 1, all: 7 });
});

test('a new project has nothing wrong with it, and is one', () => {
  const files = newProject('在庫');
  const project = readProject(files, DAY);
  expect(project.name).toBe('在庫');
  expect(files.map(({ path }) => path)).toContain(PROJECT_FILE);
  expect(findingsOf(project)).toEqual([]);
  expect(project.items.every(({ kind }) => kind === 'WBS')).toBe(true);
  // Each task names a document that is there, and each checklist a step that is
  const documents = project.tasks.map(({ document }) => document).filter((path) => path !== '');
  expect(documents.filter((path) => !project.paths.has(path))).toEqual([]);
  expect(project.phases.filter(({ points }) => points === 0).map(({ name }) => name)).toEqual([
    '運用の準備',
  ]);
});

test('a day is written as the one before it', () => {
  expect(dayAfter('2027-02-28', 1)).toBe('2027-03-01');
  expect(dayAfter('2027-01-01', -1)).toBe('2026-12-31');
  const like = (old: string): string => dayLike(old, '2027-02-03');
  expect(['2027-1-5', '2027/1/5', '2027/01/05', '2027.1.5', '2027年1月5日', ''].map(like)).toEqual([
    '2027-02-03',
    '2027/2/3',
    '2027/02/03',
    '2027.2.3',
    '2027年2月3日',
    '2027-02-03',
  ]);
});
