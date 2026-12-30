/** The days of a task, written into tables as people and other programs write them. */
import { describe, expect, test } from 'bun:test';

import { dayAfter, itemsIn, readProject, scheduleOf, taskOf } from '@meguri-dev/project';
import { array, assert, boolean, constantFrom, integer, property, record } from 'fast-check';
import { drawSvg, readDiagram } from 'meguri/preact';

import { barsOf } from '../src/projectChart';
import { moveTask } from '../src/projectDays';
import { fakeFile } from './fakes';

const TODAY = '2027-02-01';
const HEAD = ['番号', '工程', '作業', '予定開始', '予定終了', '担当', '予定メモ'];
const quoted = (text: string, always: boolean): string =>
  always || /[",\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
const tasksIn = (text: string) =>
  itemsIn({ path: 'WBS.csv', text }).map((item) => ({
    task: taskOf(item),
    rest: HEAD.filter((name) => !name.startsWith('予定')).map((name) => item.row?.at(name)),
  }));
const spelled = {
  dash: (day: string) => day,
  slash: (day: string) => day.replaceAll('-', '/'),
  excel: (day: string) => day.split('-').map(Number).join('/'),
  words: (day: string) => day.replace(/^(\d+)-0?(\d+)-0?(\d+)$/u, '$1年$2月$3日'),
};

const tables = record({
  rows: array(
    record({
      title: constantFrom('作る', '作る, 直す', '二行\nの作業', '"これ"', '=1+1', ' 空き ', ''),
      memo: constantFrom('', '2027-02-02', '予定終了', '=cmd()'),
      from: integer({ min: -40, max: 400 }),
      days: integer({ min: -3, max: 40 }),
      blank: boolean(),
    }),
    { minLength: 1, maxLength: 5 },
  ),
  form: constantFrom('dash', 'slash', 'excel', 'words'),
  end: constantFrom('\n', '\r\n'),
  isMarked: boolean(),
  isQuoted: boolean(),
  isEnded: boolean(),
  isLow: boolean(),
  which: integer({ min: 0, max: 4 }),
  shift: record({
    from: integer({ min: -50, max: 50 }),
    more: integer({ min: 0, max: 60 }),
  }),
});

test('only the days of that task change, and going back gives the same days', async () => {
  await assert(
    property(tables, async (given) => {
      const { rows, form, end, isMarked, isQuoted, isEnded, isLow, which, shift } = given;
      const cells = rows.flatMap(({ title, memo, from, days, blank }, i) => [
        ...(blank ? [''] : []),
        [
          `WBS-${String(i + 1)}`,
          '製造',
          title,
          spelled[form](dayAfter(TODAY, from)),
          spelled[form](dayAfter(TODAY, from + days)),
          '青木',
          memo,
        ]
          .map((text) => quoted(text, isQuoted))
          .join(','),
      ]);
      const lines = [...(isLow ? ['', ''] : []), HEAD.join(','), ...cells];
      const text = `${isMarked ? '\uFEFF' : ''}${lines.join(end)}${isEnded ? end : ''}`;
      const file = fakeFile('WBS.csv', text);
      const before = tasksIn(text);
      const at = which % rows.length;
      const task = before[at]?.task;
      if (task?.from === undefined || task.to === undefined) throw new Error('no task');
      const first = dayAfter(task.from, shift.from);
      const days = { from: first, to: dayAfter(first, shift.more) };
      expect(await moveTask(file, task, days)).toBeUndefined();
      const after = tasksIn(file.text);
      expect(after.map(({ rest }) => rest)).toEqual(before.map(({ rest }) => rest));
      expect(after.map(({ task: { from, to } }) => ({ from, to }))).toEqual(
        before.map(({ task: { from, to } }, i) => (i === at ? days : { from, to })),
      );
      const back = { from: task.from, to: task.to };
      expect(await moveTask(file, { ...task, ...days }, back)).toBeUndefined();
      expect(tasksIn(file.text).map(({ task: { from, to } }) => ({ from, to }))).toEqual(
        before.map(({ task: { from, to } }) => ({ from, to })),
      );
      // Only quotes that nobody needs may be other ones, and only in that row
      const isKept = !isQuoted && rows[at]?.title !== ' 空き ' && form !== 'slash';
      if (isKept) expect(file.text).toBe(text);
    }),
    { numRuns: 300 },
  );
});

test('days are written with zeros where the others in the table are', async () => {
  const text = [
    HEAD.slice(0, 5).join(','),
    'WBS-1,製造,作る,2027/10/12,2027/11/12',
    'WBS-2,製造,試す,2027/01/05,2027/12/12',
  ].join('\n');
  const file = fakeFile('WBS.csv', text);
  const [first] = tasksIn(text);
  if (first === undefined) throw new Error('no task');
  await moveTask(file, first.task, { from: '2027-02-03', to: '2027-11-12' });
  expect(file.text).toBe(text.replace('2027/10/12', '2027/02/03'));
});

describe('the bars over the picture', () => {
  test('are as long as their tasks, and as far from each other as their days', async () => {
    await assert(
      property(
        array(
          record({ from: integer({ min: 0, max: 900 }), days: integer({ min: 0, max: 200 }) }),
          { minLength: 1, maxLength: 6 },
        ),
        constantFrom('在庫', '', 'とても長い名前の'.repeat(20)),
        async (tasks, name) => {
          const rows = tasks.map(({ from, days }, i) =>
            [
              `WBS-${String(i + 1)}`,
              i % 2 === 0 ? '設計' : '製造',
              '作る',
              dayAfter(TODAY, from),
              dayAfter(TODAY, from + days),
            ].join(','),
          );
          const project = readProject(
            [
              { path: 'プロジェクト.md', text: `# ${name}\n` },
              { path: 'WBS.csv', text: [HEAD.slice(0, 5).join(','), ...rows].join('\n') },
            ],
            TODAY,
          );
          const diagram = await readDiagram(scheduleOf(project) ?? '', { name: 'plan.mmd' });
          const picture = drawSvg(diagram, { fonts: false });
          const bars = barsOf(diagram, picture, project.tasks);
          expect(bars).toHaveLength(tasks.length);
          const [first] = bars;
          const [one] = tasks.slice(Number(first?.task.item.id.slice(4)) - 1);
          bars.forEach(({ task, x, width, day }) => {
            const said = tasks[Number(task.item.id.slice(4)) - 1];
            // Never narrower than can be seen
            if (day >= 3) expect(Math.round(width / day)).toBe((said?.days ?? 0) + 1);
            const far = ((said?.from ?? 0) - (one?.from ?? 0)) * day;
            expect(Math.abs(x - (first?.x ?? 0) - far)).toBeLessThanOrEqual(2);
          });
        },
      ),
      { numRuns: 60 },
    );
  });
});
