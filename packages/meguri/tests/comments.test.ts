/** The comments beside the drawing, and their signs on it. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { Comment, Diagram } from '../../core/src';
import { CommentId, sure } from '../../core/src/brands';
import { readDrawio } from '../../core/src/file/read';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { canvas, clear, click, key, open, press, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const pair = async (comments?: readonly Comment[]): Promise<Diagram> => {
  const { pages, ...diagram } = await readDrawio(fileOf(cells(PAIR)));
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  return { ...diagram, pages: [{ ...page, comments }] };
};
const BY_KEN: Comment = {
  id: sure(CommentId, 'ken'),
  by: 'Ken',
  at: '2026-12-24T09:30:00.000Z',
  text: 'Is this right?',
  on: thingId('a'),
  place: { x: 1, y: 0 },
  replies: [],
};
const PANEL = 'aside[aria-label="Comments"]';
const pins = (): (string | null)[] => all('.meguri-pins button').map((pin) => pin.textContent);
const write = async (label: string, text: string, send: string): Promise<void> => {
  const field = one(`${PANEL} textarea[aria-label="${label}"]`);
  if (field instanceof HTMLTextAreaElement) field.value = text;
  await click(send);
};
/** The signs follow with the next frame. */
const signs = async (...expected: string[]): Promise<void> => {
  await waitFor(() => pins().join(',') === expected.join(','));
  expect(pins()).toEqual(expected);
};
/** The bar and the windows have a “Delete” and a “Cancel” of their own. */
const inPanel = async (name: string): Promise<void> => {
  all(`${PANEL} button`)
    .find((button) => button.textContent === name)
    ?.click();
  await flush();
};
/** Shows the panel, and opens the first comment by its sign. */
const openFirst = async (): Promise<void> => {
  await click('Comments (1 open)');
  await waitFor(() => pins().length > 0);
  one('.meguri-pins button').click();
  await flush();
};
const commentsOf = ({ now }: Opened): readonly Comment[] => now().pages[0]?.comments ?? [];

describe('writing', () => {
  test('one goes to the place that is pressed, also in a drawing to look at', async () => {
    const opened = await open({ diagram: await pair(), author: 'Mika', readOnly: true });
    await click('Comments');
    await click('Add a comment');
    await press(thing('a'), 60, 60);
    await signs('+');
    await write('Comment', ' Too small ', 'Add');
    expect(commentsOf(opened)).toMatchObject([
      { by: 'Mika', text: 'Too small', on: 'a', replies: [] },
    ]);
    await signs('1');
    expect(opened.edits()).toBe(1);
  });
  test('one goes to the chosen shape without another press', async () => {
    const opened = await open({ diagram: await pair(), author: 'Mika' });
    await press(thing('a'), 60, 60);
    await click('Comments');
    await click('Add a comment');
    await write('Comment', 'Here', 'Add');
    expect(commentsOf(opened)[0]?.on).toBe(thingId('a'));
  });
  test('Ctrl+Enter sends it, and Enter alone begins a line', async () => {
    const opened = await open({ diagram: await pair(), author: 'Mika' });
    await press(thing('a'), 60, 60);
    await click('Comments');
    await click('Add a comment');
    const field = document.querySelector<HTMLTextAreaElement>(`${PANEL} textarea`);
    if (field === null) throw new Error('no field');
    field.value = 'Here';
    field.focus();
    await key('Enter');
    expect(commentsOf(opened)).toEqual([]);
    await key('Enter', { ctrlKey: true });
    expect(commentsOf(opened)[0]?.text).toBe('Here');
  });
  test('Escape or another press on the button leaves it, and an empty text is none', async () => {
    const opened = await open({ diagram: await pair(), author: 'Mika' });
    await click('Comments');
    await click('Add a comment');
    expect(canvas().dataset['tool']).toBe('comment');
    await click('Add a comment');
    expect(canvas().dataset['tool']).toBe('select');
    await click('Add a comment');
    canvas().focus();
    await key('Escape');
    expect(canvas().dataset['tool']).toBe('select');
    await click('Add a comment');
    await press(thing('a'), 60, 60);
    await write('Comment', '  ', 'Add');
    await inPanel('Cancel');
    await signs();
    expect(opened.edits()).toBe(0);
  });
});

describe('answering', () => {
  test('a press on the sign opens it; a reply, and settling it', async () => {
    const opened = await open({ diagram: await pair([BY_KEN]), author: 'Mika' });
    await openFirst();
    // That of somebody else is not one's own to delete
    expect(one(PANEL).textContent).not.toContain('Delete');
    await write('Reply', 'Yes', 'Send');
    expect(commentsOf(opened)[0]?.replies).toMatchObject([{ by: 'Mika', text: 'Yes' }]);
    expect(one(PANEL).textContent).toContain('Yes');
    await click('Settle');
    expect(commentsOf(opened)[0]?.done).toBe(true);
    await signs();
    one(`${PANEL} input[type="checkbox"]`).click();
    await flush();
    await signs('1');
    await click('Open again');
    expect(commentsOf(opened)[0]?.done).toBeUndefined();
  });
  test('a decision settles it, stays until it is closed, and is found again below the question', async () => {
    const opened = await open({ diagram: await pair([BY_KEN]), author: 'Mika' });
    await openFirst();
    await write('Reply', 'Costly', 'Send as an objection');
    expect(commentsOf(opened)[0]).toMatchObject({ replies: [{ as: 'objection' }] });
    expect(commentsOf(opened)[0]?.done).toBeUndefined();
    await write('Reply', 'A queue', 'Send as the decision');
    expect(commentsOf(opened)[0]).toMatchObject({ done: true, replies: [{}, { as: 'decision' }] });
    await signs('1');
    one(`${PANEL} li[data-comment] button`).click();
    await flush();
    await signs();
    one(`${PANEL} input[type="checkbox"]`).click();
    await flush();
    const text = one(`${PANEL} li[data-comment]`).textContent;
    expect(text).toContain('A queue');
    expect(text).not.toContain('Costly');
  });
  test("one's own is deleted by a second press", async () => {
    const opened = await open({ diagram: await pair([BY_KEN]), author: 'Ken' });
    await openFirst();
    await inPanel('Delete');
    expect(opened.edits()).toBe(0);
    await inPanel('Delete for good');
    expect(commentsOf(opened)).toEqual([]);
  });
});

describe('without an author', () => {
  test('they are only read', async () => {
    await open({ diagram: await pair([BY_KEN]) });
    await openFirst();
    expect(one(PANEL).textContent).toContain('Is this right?');
    expect(all(`${PANEL} textarea`)).toEqual([]);
    await click('Comments (1 open)');
    await signs();
  });
  test('a drawing without any has no button for them', async () => {
    await open({ diagram: await pair() });
    expect(all('button[aria-label^="Comments"]')).toEqual([]);
  });
});
