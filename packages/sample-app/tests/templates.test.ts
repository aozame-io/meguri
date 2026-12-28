/** A template makes all three at once, and nothing of it is special afterwards. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import { button, heading, press, start } from './appPage';

setupDom();
afterEach(clear);

const status = (): string => one('.form [role="status"]').textContent;
const fill = (texts: readonly string[]): void =>
  all('.form :is(input, textarea)').forEach((field, i) => {
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
      field.value = texts[i] ?? '';
  });

test('an empty board becomes one that can be used at once, with somebody who approves', async () => {
  const { again } = await start();
  const before = await again();
  await press('New', 'A board', 'Leave');
  expect(heading()).toBe('Leave');
  fill(['Holiday', '2027-01-04', '2027-01-05', '']);
  button('Send').click();
  await waitFor(() => status() === 'It waits for Director to approve it.');
  // It is seen there, and goes on from there
  await press('Open: Holiday');
  button('Approve as Director').click();
  await waitFor(() => one('[role="status"]').textContent === 'Done');
  const { rows, boards, flows } = await again();
  expect(Object.keys(boards)).toHaveLength(Object.keys(before.boards).length + 1);
  expect(Object.keys(flows)).toHaveLength(Object.keys(before.flows).length + 1);
  const made = Object.entries(rows).filter(([table]) => !Object.hasOwn(before.rows, table));
  expect(made.map(([, kept]) => kept.map(({ values }) => Object.values(values)))).toEqual([
    [['Holiday', '2027-01-04', '2027-01-05', '']],
  ]);
  // A second one gets names of its own
  await press('Boards', 'New', 'A board', 'Leave');
  expect(heading()).toBe('Leave 2');
});

test('each of them can be used without a change, and only an empty board offers them', async () => {
  await start();
  const { TEMPLATES } = await import('../src/templates');
  await TEMPLATES.reduce(async (last, { name, text, fields }) => {
    await last;
    await press('Boards', 'New', 'A board', name);
    fill(fields.map(({ asks }) => ({ number: '5', date: '2027-01-04' })[asks as string] ?? 'x'));
    await press(text);
    await waitFor(() => /^(It waits for|Saved in)/v.test(status()));
    expect(all('.templates')).toHaveLength(0);
  }, Promise.resolve());
  await press('Edit');
  await flush();
  expect(all('.templates')).toHaveLength(0);
});
