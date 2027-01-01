/** The table and the trees from the requirements to the tests, and what is written to link them. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, property, record } from 'fast-check';

import {
  isOpen,
  itemsIn,
  linkedWords,
  matrixOf,
  matrixText,
  projectWords,
  readProject,
  treeOf,
  withSource,
} from '../src/index';

const words = projectWords.ja;
const requirements = (...rows: readonly string[]) => ({
  path: '要件一覧.csv',
  text: ['番号,分類,要件,優先度,状態', ...rows].join('\n'),
});
const design = (text: string) => ({ path: '設計.md', text });
const tests = (...rows: readonly string[]) => ({
  path: 'テスト.csv',
  text: ['番号,元,確かめること,結果', ...rows].join('\n'),
});
const files = [
  requirements(
    'REQ-001,機能,見る,高,',
    'REQ-002,機能,"a|b\nc",,',
    'REQ-003,,やめた,,取り下げ',
    'REQ-004,,止まらない,,',
  ),
  design('## BD-001 画面\n元: REQ-001 REQ-004\n\n## DD-001 検索\n元: BD-001\n'),
  tests(
    'UT-001,DD-001,映る,OK',
    'UT-002,DD-001,遅い,NG',
    'ST-001,REQ-001,通る,',
    'ST-002,REQ-004,待つ,OK',
  ),
];
const project = readProject(files, '2027-02-25');

test('a row says the numbers, the results, and what is left', () => {
  const { columns, rows } = matrixOf(project, words);
  expect(columns.map(({ title }) => title)).toEqual([
    '要件 ID',
    '要件',
    '分類',
    '優先度',
    '基本設計',
    '詳細設計',
    '単体テスト',
    '結合テスト (まだ)',
    '総合テスト',
    '受け入れテスト (まだ)',
    '残り',
  ]);
  expect(rows[0]?.slice(4)).toEqual([
    { text: 'BD-001 画面' },
    { text: 'DD-001 検索' },
    { text: 'UT-001 OK\nUT-002 NG', tone: 'bad' },
    { text: '' },
    { text: 'ST-001 未実施' },
    { text: '' },
    { text: 'NG 1\n未実施 1', tone: 'bad' },
  ]);
  expect(rows[1]?.map(({ text }) => text)).toEqual([
    'REQ-002',
    'a|b\nc',
    '機能',
    '',
    'なし',
    '',
    '',
    '',
    'なし',
    '',
    '設計なし\nテストなし',
  ]);
  expect(rows[2]?.[8]).toEqual({ text: 'ST-002 OK', tone: 'good' });
  expect(rows).toHaveLength(3);
});
test('the table in Markdown keeps its cells, and is not read as one of the project', () => {
  const text = matrixText(matrixOf(project, words));
  expect(text).toContain(String.raw`| REQ-002 | a\|b<br>c |`);
  expect(itemsIn({ path: 'RTM.md', text })).toEqual([]);
  const { columns } = matrixOf(project, words);
  const csv = [columns.map(({ title }) => title).join(','), 'REQ-001,見る'].join('\n');
  expect(itemsIn({ path: 'RTM.csv', text: csv })).toEqual([]);
});
test('a requirement without any test is open, also before the tests have begun', () => {
  const early = readProject(
    [files[0], files[1]].filter((one) => one !== undefined),
    '2027-02-25',
  );
  expect(early.traces.map(isOpen)).toEqual([true, true, true]);
  const done = readProject(
    [
      requirements('REQ-001,,a,,'),
      design('## BD-001 b\n元: REQ-001'),
      tests('AT-001,REQ-001,c,OK', 'AT-002,REQ-001,d,対象外'),
    ],
    '2027-02-25',
  );
  expect(done.traces.map(isOpen)).toEqual([false]);
});
test('a tree leads over the designs, and shows what is missing', () => {
  const [first, second] = project.traces;
  if (first === undefined || second === undefined) throw new Error('no requirements');
  const { text, items } = treeOf(project, first, words);
  expect([...items.values()].map(({ id }) => id)).toEqual([
    'REQ-001',
    'BD-001',
    'DD-001',
    'UT-001',
    'UT-002',
    'ST-001',
  ]);
  expect(text.match(/n\d+ --> n\d+/gu)).toEqual([
    'n0 --> n1',
    'n1 --> n2',
    'n2 --> n3',
    'n2 --> n4',
    'n0 --> n5',
  ]);
  const gaps = treeOf(project, second, words).text;
  expect(gaps).toContain('["設計なし"]:::warn');
  expect(gaps).toContain('["テストなし"]:::warn');
});

describe('what something comes from', () => {
  test('a number is put beside the others, and taken out again', () => {
    expect(withSource('', 'REQ-002', true)).toBe('REQ-002');
    expect(withSource('REQ-001', 'REQ-002', true)).toBe('REQ-001, REQ-002');
    expect(withSource('REQ-001、REQ-003', 'REQ-002', true)).toBe('REQ-001、REQ-003、REQ-002');
    expect(withSource('REQ-001', 'REQ-001', true)).toBe('REQ-001');
    expect(withSource('ＲＥＱ−００１、REQ-003', 'REQ-001', false)).toBe('REQ-003');
    expect(withSource('REQ-001, REQ-002, REQ-003', 'REQ-002', false)).toBe('REQ-001, REQ-003');
    expect(withSource('REQ-001', 'REQ-001', false)).toBe('');
  });
  const link = (text: string, own: string, id: string, isLinked: boolean) => {
    const item = itemsIn(design(text)).find((one) => one.id === own);
    return item && linkedWords(text, item, id, isLinked);
  };
  test('a heading gets the line that it has not yet', () => {
    expect(link('## BD-001 画面\n\n本文\n', 'BD-001', 'REQ-001', true)).toBe(
      '## BD-001 画面\n\n元: REQ-001\n\n本文\n',
    );
    expect(link('## BD-001 画面\r\n本文', 'BD-001', 'REQ-001', true)).toBe(
      '## BD-001 画面\r\n\r\n元: REQ-001\r\n\r\n本文',
    );
    expect(link('## BD-001 画面', 'BD-001', 'REQ-001', true)).toBe('## BD-001 画面\n\n元: REQ-001');
  });
  test('only the line of that heading changes, and not one in a hint', () => {
    const text = '## BD-001 a\n<!--\n元: REQ-009\n-->\n- **元**: REQ-001  \n## BD-002 b\n元：\n';
    expect(link(text, 'BD-001', 'REQ-002', true)).toBe(text.replace('REQ-001', 'REQ-001, REQ-002'));
    expect(link(text, 'BD-002', 'REQ-002', true)).toBe(text.replace('元：', '元： REQ-002'));
    expect(link(text, 'BD-001', 'REQ-001', false)).toBe(text.replace('REQ-001  ', ''));
  });
  test('what cannot be written so that it is understood is not written', () => {
    expect(link('## BD-001 a\n元: REQ-001〜REQ-003\n', 'BD-001', 'REQ-001', false)).toBeUndefined();
  });
  test('whatever is there, linking and letting go changes only that', async () => {
    const line = constantFrom(
      '',
      '本文',
      '元: REQ-001',
      '- 元：REQ-003、REQ-004',
      '### 項目',
      '## まとめ',
      '```',
      '<!-- 元: REQ-005 -->',
      '## BD-002 b',
    );
    await assert(
      property(
        record({ lines: array(line, { maxLength: 8 }), end: constantFrom('\n', '\r\n') }),
        ({ lines, end }) => {
          const text = ['## BD-001 a', ...lines].join(end);
          const others = (said: string) =>
            itemsIn(design(said))
              .slice(1)
              .map(({ id, from }) => [id, from]);
          const after = link(text, 'BD-001', 'REQ-007', true);
          if (after === undefined) return;
          expect(itemsIn(design(after))[0]?.from).toContain('REQ-007');
          expect(others(after)).toEqual(others(text));
          const back = link(after, 'BD-001', 'REQ-007', false);
          expect(itemsIn(design(back ?? '')).map(({ from }) => from)).toEqual(
            itemsIn(design(text)).map(({ from }) => from),
          );
        },
      ),
      { numRuns: 400 },
    );
  });
});
