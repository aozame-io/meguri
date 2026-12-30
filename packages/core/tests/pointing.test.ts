/** The words that tell an AI which part of a drawing is meant. */
import { expect, test } from 'bun:test';

import { CommentId, PageId, sure } from '../src/brands';
import { readDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Page } from '../src/model';
import { decisions, openComments, pointTo } from '../src/pointing';
import { thingId } from './ids';
import { cells, fileOf, PAIR } from './samples';

const pageNow = async (): Promise<Page> => {
  const { pages } = await readDrawio(fileOf(cells(PAIR)));
  const [page] = pages;
  if (page === undefined) throw new Error('No page');
  return { ...page, id: sure(PageId, 'p1'), name: 'Login' };
};
const said = { by: 'Mika', at: '2026-12-24T09:30:00.000Z', text: 'Larger\nplease' };

test('names the file, the page, and each thing with its id and its words', async () => {
  const page = await pageNow();
  const line = page.things.find(({ kind }) => kind === 'line')?.id ?? '';
  expect(pointTo(page, ['a', line], { file: 'docs/login.megu' })).toBe(
    `docs/login.megu, page "Login" id=p1\n- rectangle "One" id=a\n- line "goes" id=${line}: from rectangle "One" id=a to ellipse "Two" id=b\n`,
  );
});
test('without things it is the page, and marked words are said too', async () => {
  const page = await pageNow();
  expect(pointTo(page, [])).toBe('A drawing of meguri, page "Login" id=p1\n');
  expect(pointTo(page, ['a'], { passage: 'On' })).toContain('id=a, only its words "On"');
});
test('lists the comments that are open, with what they are on and the replies', async () => {
  const page = await pageNow();
  const place = { x: 1, y: 0 };
  const comments = [
    {
      id: sure(CommentId, 'one'),
      ...said,
      on: thingId('a'),
      place,
      replies: [{ id: sure(CommentId, 'r'), ...said, by: 'Claude', text: 'OK' }],
    },
    { id: sure(CommentId, 'two'), ...said, place, done: true, replies: [] },
    { id: sure(CommentId, 'three'), ...said, place, replies: [] },
  ];
  expect(openComments({ pages: [{ ...page, comments }, page] }, { file: 'a.megu' })).toBe(
    'a.megu, page "Login" id=p1\n- comment id=one on rectangle "One" id=a\n  Mika: Larger\n    please\n  Claude: OK\n- comment id=three at x=1 y=0\n  Mika: Larger\n    please\n',
  );
  expect(openComments({ pages: [page] })).toBe('');
});
test('lists what was decided, with what was said against it', async () => {
  const page = await pageNow();
  const place = { x: 1, y: 0 };
  const replies = [
    { id: sure(CommentId, 'r'), ...said, text: 'Costly', as: 'objection' as const },
    { id: sure(CommentId, 's'), ...said, text: 'Two', as: 'decision' as const },
  ];
  const comments = [
    { id: sure(CommentId, 'one'), ...said, text: 'One or two?', place, done: true, replies },
    { id: sure(CommentId, 'two'), ...said, place, done: true, replies: [] },
  ];
  const pages = [{ ...page, comments }];
  expect(decisions({ pages })).toBe(
    'A drawing of meguri, page "Login" id=p1\n- comment id=one (settled) at x=1 y=0\n  Mika: One or two?\n  Mika (objection): Costly\n  Mika (decision): Two\n',
  );
  expect(decisions({ pages: [page] })).toBe('');
});
test.each([
  ['a.mmd', 'flowchart TD\n  start[Input] --> send[Send]\n', '- rectangle "Send" key=send\n'],
  [
    'a.sql',
    'CREATE TABLE users (id int PRIMARY KEY);',
    '- swimlane "users" key=users\n- text "PK id: int" key=users/id\n',
  ],
])(
  'in %p, whose ids are new each time, it says what the text calls it',
  async (file, text, says) => {
    const { pages } = await readDiagram(text, { name: file });
    const [page] = pages;
    if (page === undefined) throw new Error('No page');
    const all = page.things.filter(({ kind }) => kind === 'shape').map(({ id }) => id);
    const told = pointTo(page, all, { file });
    expect(told).toContain(says);
    expect(told).not.toContain('id=');
  },
);
