/** The bars of the Gantt chart of a project, pulled with the pointer. */
import { afterEach, beforeEach, expect, test } from 'bun:test';

import { itemsIn, taskOf } from '@meguri-dev/project';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { TaskBar } from '../src/projectBar';
import type { Bar } from '../src/projectChart';
import type { Days } from '../src/projectDays';

setupDom();
afterEach(clear);

/** A day is 20 wide, and the bar begins at 100. */
const DAY = 20;
const heard: { opened: number; moved: Days[]; answer: boolean } = {
  opened: 0,
  moved: [],
  answer: true,
};
beforeEach(() => {
  Object.assign(heard, { opened: 0, moved: [], answer: true });
});
const barOf = (from: string, to: string, days: number, day = DAY): Bar => {
  const [item] = itemsIn({
    path: 'WBS.csv',
    text: `番号,作業,予定開始,予定終了\nWBS-1,作る,${from},${to}`,
  });
  if (item === undefined) throw new Error('no task');
  return { task: taskOf(item), x: 100, y: 0, width: Math.max(days * day, 4), height: 20, day };
};
async function show(bar = barOf('2027-02-01', '2027-02-03', 3), isFixed = false) {
  draw(TaskBar, {
    bar,
    isFixed,
    onOpen() {
      heard.opened += 1;
    },
    async onMove(days: Days) {
      heard.moved.push(days);
      return heard.answer;
    },
  });
  await waitFor(() => all('button').length > 0);
  const button = one('button');
  button.getBoundingClientRect = () => new DOMRect(bar.x, bar.y, bar.width, bar.height);
  button.setPointerCapture = () => undefined;
}
const send = (name: string, clientX: number, more: PointerEventInit = {}): void => {
  one('button').dispatchEvent(
    new PointerEvent(name, { bubbles: true, clientX, clientY: 10, pointerId: 1, ...more }),
  );
};
/** As a browser tells of it: a press comes after the pointer is let go. */
async function pull(from: number, to: number): Promise<void> {
  send('pointerdown', from);
  send('pointermove', to);
  await flush();
  send('pointerup', to);
  one('button').click();
  await flush();
}
const said = (): string | null | undefined =>
  one('button').getAttribute('aria-label')?.replace('WBS-1 作る ', '');

test('the middle moves the task, and an end only that day', async () => {
  await show();
  await pull(130, 130 + 2 * DAY + 3);
  expect(heard.moved).toEqual([{ from: '2027-02-03', to: '2027-02-05' }]);
  // It stays there until the file is read again
  expect(said()).toBe('2027-02-03 – 2027-02-05');
  clear();
  await show();
  await pull(102, 102 - DAY);
  clear();
  await show();
  await pull(158, 158 + DAY);
  expect(heard.moved.slice(1)).toEqual([
    { from: '2027-01-31', to: '2027-02-03' },
    { from: '2027-02-01', to: '2027-02-04' },
  ]);
  expect(heard.opened).toBe(0);
});
test('an end stops one day before the other', async () => {
  await show();
  await pull(102, 400);
  clear();
  await show();
  await pull(158, -200);
  expect(heard.moved).toEqual([
    { from: '2027-02-03', to: '2027-02-03' },
    { from: '2027-02-01', to: '2027-02-01' },
  ]);
});
test('a press opens the row, also one that shakes, and a pull back to where it was does nothing', async () => {
  await show();
  await pull(130, 132);
  expect(heard).toMatchObject({ opened: 1, moved: [] });
  send('pointerdown', 130);
  send('pointermove', 190);
  send('pointermove', 131);
  send('pointerup', 131);
  one('button').click();
  await flush();
  expect(heard).toMatchObject({ opened: 1, moved: [] });
  expect(said()).toBe('2027-02-01 – 2027-02-03');
});
test('what is not written goes back, and so does a pull that is broken off', async () => {
  await show();
  heard.answer = false;
  await pull(130, 170);
  expect(heard.moved).toHaveLength(1);
  expect(said()).toBe('2027-02-01 – 2027-02-03');
  send('pointerdown', 130);
  send('pointermove', 170);
  await flush();
  expect(said()).toBe('2027-02-03 – 2027-02-05');
  // Another finger has no say in it
  send('pointermove', 230, { pointerId: 2 });
  await flush();
  expect(said()).toBe('2027-02-03 – 2027-02-05');
  send('pointercancel', 170);
  await flush();
  expect(said()).toBe('2027-02-01 – 2027-02-03');
  expect(heard.moved).toHaveLength(1);
});
test('neither another button nor a table that is only read moves anything', async () => {
  await show();
  send('pointerdown', 130, { button: 2 });
  send('pointermove', 190);
  send('pointerup', 190);
  await flush();
  clear();
  await show(undefined, true);
  await pull(130, 190);
  expect(heard).toMatchObject({ opened: 1, moved: [] });
});
test('in a chart of years a task of one day keeps its day', async () => {
  // Wider than its day, so that it can be seen
  await show(barOf('2027-02-01', '2027-02-01', 1, 1));
  one('button').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true }),
  );
  await flush();
  expect(said()).toBe('2027-02-01 – 2027-02-01');
});
test('Enter after a pull that the browser did not end with a press is heard', async () => {
  await show();
  heard.answer = false;
  send('pointerdown', 130);
  send('pointermove', 170);
  send('pointerup', 170);
  await flush();
  one('button').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await flush();
  one('button').click();
  await flush();
  expect(heard.moved.at(-1)).toEqual({ from: '2027-02-02', to: '2027-02-04' });
});
