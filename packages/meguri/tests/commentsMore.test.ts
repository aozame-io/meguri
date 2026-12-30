/** Finding comments again, putting them in other words, and moving their signs. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { Comment, Diagram } from '../../core/src';
import { CommentId, PageId, sure } from '../../core/src/brands';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, click, open, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const said = (id: CommentId, by: string, text: string, change: Partial<Comment> = {}): Comment => ({
  id,
  by,
  at: '2026-12-24T09:30:00.000Z',
  text,
  on: thingId('a'),
  place: { x: 1, y: 0 },
  replies: [],
  ...change,
});
const COMMENTS: readonly Comment[] = [
  said(sure(CommentId, '1'), 'Ken', 'Is this right?', {
    replies: [
      { id: sure(CommentId, 'r'), by: 'Mika', at: '2026-12-24T10:00:00.000Z', text: 'Nearly' },
    ],
  }),
  said(sure(CommentId, '2'), 'Mika', 'Too small'),
  said(sure(CommentId, '3'), 'Ken', 'Old news', { done: true }),
];
const at = (id: string, x: number) =>
  made(thingId(id), [100, 40], {
    parent: thingId('layer'),
    box: { x, y: 0, width: 100, height: 40 },
  });
const drawn = (first = COMMENTS, second: readonly Comment[] = []): Diagram => {
  const { pages, ...diagram } = drawing([at('a', 0), at('b', 200)]);
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  const next = { ...page, id: sure(PageId, 'two'), name: 'Two', comments: second };
  return { ...diagram, pages: [{ ...page, comments: first }, next] };
};
const PANEL = 'aside[aria-label="Comments"]';
const listed = (): (string | undefined)[] =>
  all(`${PANEL} li[data-comment]`).map((item) => item.dataset['comment']);
const commentsOf = ({ now }: Opened, page = 0): readonly Comment[] =>
  now().pages[page]?.comments ?? [];
const pin = (n = 0): HTMLElement => {
  const found = all('.meguri-pins button')[n];
  if (found === undefined) throw new Error('no sign');
  return found;
};
const pinsAre = (count: number): Promise<void> =>
  waitFor(() => all('.meguri-pins button').length === count);
const show = async (diagram: Diagram, author?: string): Promise<Opened> => {
  const opened = await open({ diagram, ...(author === undefined ? {} : { author }) });
  all('button')
    .find((button) => (button.getAttribute('aria-label') ?? '').startsWith('Comments'))
    ?.click();
  await flush();
  return opened;
};
const seek = async (text: string): Promise<void> => {
  const field = one(`${PANEL} input[type="search"]`);
  if (field instanceof HTMLInputElement) field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const tick = async (label: string): Promise<void> => {
  const found = all(`${PANEL} label`).find((each) => each.textContent.trim() === label);
  found?.querySelector('input')?.click();
  await flush();
};
const openOne = async (id: string): Promise<void> => {
  one(`${PANEL} li[data-comment="${id}"] button`).click();
  await flush();
};
const inOne = async (id: string, name: string): Promise<void> => {
  const buttons = [...one(`${PANEL} li[data-comment="${id}"]`).querySelectorAll('button')];
  buttons.find((button) => button.textContent === name)?.click();
  await flush();
};

describe('finding', () => {
  test('a word is looked for in the comments and the replies, and their signs go with them', async () => {
    await show(drawn());
    await pinsAre(2);
    await seek('NEARLY');
    expect(listed()).toEqual(['1']);
    await pinsAre(1);
    expect(pin().textContent).toBe('1');
    await seek('ken');
    expect(listed()).toEqual(['1']);
    await seek('nobody said this');
    expect(listed()).toEqual([]);
    expect(one(PANEL).textContent).toContain('No comment is like that.');
    await seek('');
    expect(listed()).toEqual(['1', '2']);
  });
  test('those of one person, with what they answered', async () => {
    await show(drawn([...COMMENTS, said(sure(CommentId, '4'), 'Ada', 'Nice')]));
    const choice = one(`${PANEL} select`);
    if (!(choice instanceof HTMLSelectElement)) throw new Error('no choice');
    expect([...choice.options].map(({ text }) => text)).toEqual([
      'Everybody',
      'Ada',
      'Ken',
      'Mika',
    ]);
    choice.value = '=Mika';
    choice.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(listed()).toEqual(['1', '2']);
    choice.value = '=Ada';
    choice.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(listed()).toEqual(['4']);
  });
  test('those of all pages, and a press goes to the page', async () => {
    await show(drawn(COMMENTS, [said(sure(CommentId, '5'), 'Ken', 'Over there')]));
    expect(listed()).toEqual(['1', '2']);
    await tick('On all pages');
    expect(listed()).toEqual(['1', '2', '5']);
    expect(one(`${PANEL} li[data-comment="5"]`).textContent).toContain('Page “Two”');
    await pinsAre(2);
    await openOne('5');
    expect(one(`${PANEL} li[data-comment="5"]`).dataset['open']).toBeDefined();
    await pinsAre(1);
    await tick('Show settled ones');
    expect(listed()).toEqual(['1', '2', '3', '5']);
  });
  test('without any comment there is nothing to look in', async () => {
    await show(drawn([]), 'Mika');
    expect(all(`${PANEL} input`)).toEqual([]);
  });
});

describe('putting it in other words', () => {
  const write = async (text: string, name: string, id: string): Promise<void> => {
    const field = one(`${PANEL} textarea[aria-label="Comment"]`);
    if (field instanceof HTMLTextAreaElement) field.value = text;
    await inOne(id, name);
  };
  test("one's own comment is changed, and says so", async () => {
    const opened = await show(drawn(), 'Mika');
    await openOne('2');
    await inOne('2', 'Edit');
    const field = one(`${PANEL} textarea[aria-label="Comment"]`);
    expect(field instanceof HTMLTextAreaElement && field.value).toBe('Too small');
    await write('Much too small', 'Save', '2');
    expect(commentsOf(opened)[1]).toMatchObject({ text: 'Much too small', edited: true });
    expect(one(`${PANEL} li[data-comment="2"]`).textContent).toContain('edited');
    // The same words again are no change
    const { edits } = opened;
    const before = edits();
    await inOne('2', 'Edit');
    await inOne('2', 'Save');
    expect(edits()).toBe(before);
  });
  test("one's own reply to somebody else is changed and deleted, and theirs is not", async () => {
    const opened = await show(drawn(), 'Mika');
    await openOne('1');
    await inOne('1', 'Edit');
    await write('Yes', 'Save', '1');
    expect(commentsOf(opened)[0]).toMatchObject({
      text: 'Is this right?',
      replies: [{ text: 'Yes', edited: true }],
    });
    await inOne('1', 'Delete');
    await inOne('1', 'Delete for good');
    expect(commentsOf(opened)[0]?.replies).toEqual([]);
    expect(one(`${PANEL} li[data-comment="1"]`).textContent).not.toContain('Edit');
  });
  test('Cancel leaves it as it was', async () => {
    const opened = await show(drawn(), 'Mika');
    await openOne('2');
    await inOne('2', 'Edit');
    await write('Nothing', 'Cancel', '2');
    expect(commentsOf(opened)[1]?.text).toBe('Too small');
    expect(opened.edits()).toBe(0);
  });
});

describe('moving a sign', () => {
  const send = (name: string, x: number, y: number): void => {
    pin().dispatchEvent(
      new PointerEvent(name, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0 }),
    );
  };
  const steps = (key: string, mods: KeyboardEventInit = {}): void => {
    pin().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...mods }));
  };
  test('a drag puts it on the paper, and does not open it', async () => {
    const opened = await show(drawn(), 'Mika');
    await pinsAre(2);
    send('pointerdown', 10, 10);
    send('pointermove', 60, 90);
    await waitFor(() => 'held' in pin().dataset);
    send('pointerup', 60, 90);
    pin().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await flush();
    expect(commentsOf(opened)[0]).toMatchObject({ on: undefined, place: { x: 150, y: 80 } });
    expect(all(`${PANEL} [data-open]`)).toEqual([]);
    await waitFor(() => !('held' in pin().dataset));
    // The next press opens it as ever
    pin().click();
    await flush();
    expect(all(`${PANEL} [data-open]`)).toHaveLength(1);
  });
  test('let go over another shape, it goes with that one', async () => {
    const opened = await show(drawn(), 'Mika');
    await pinsAre(2);
    document.elementsFromPoint = () => [pin(), thing('b')];
    send('pointerdown', 10, 10);
    send('pointermove', 160, 30);
    send('pointerup', 160, 30);
    expect(commentsOf(opened)[0]).toMatchObject({ on: 'b', place: { x: 0.5, y: 0.5 } });
  });
  test('a press that slips a little moves nothing, and one that is taken away neither', async () => {
    const opened = await show(drawn(), 'Mika');
    await pinsAre(2);
    send('pointerdown', 10, 10);
    send('pointermove', 12, 11);
    send('pointerup', 12, 11);
    send('pointerdown', 10, 10);
    send('pointermove', 90, 90);
    send('pointercancel', 90, 90);
    send('pointerup', 90, 90);
    expect(opened.edits()).toBe(0);
  });
  test('the arrow keys move it, and it stays with its shape', async () => {
    const opened = await show(drawn(), 'Mika');
    await pinsAre(2);
    steps('ArrowLeft');
    steps('ArrowDown', { shiftKey: true });
    steps('a');
    expect(commentsOf(opened)[0]).toMatchObject({ on: 'a', place: { x: 0.9, y: 0.025 } });
  });
  test('who only reads moves none', async () => {
    const opened = await show(drawn());
    await pinsAre(2);
    steps('ArrowLeft');
    send('pointerdown', 10, 10);
    send('pointermove', 90, 90);
    send('pointerup', 90, 90);
    expect(opened.edits()).toBe(0);
    expect(one(PANEL).textContent).not.toContain('arrow keys');
  });
  test('it is no step to go back to', async () => {
    const opened = await show(drawn(), 'Mika');
    await pinsAre(2);
    steps('ArrowUp');
    await click('Comments (2 open)');
    expect(commentsOf(opened)[0]?.place).toEqual({ x: 1, y: -0.25 });
    expect(
      one('button[aria-label="Undo"]').matches(':disabled, [aria-disabled="true"]'),
    ).toBeTrue();
  });
});
