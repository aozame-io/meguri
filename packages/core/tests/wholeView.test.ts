/** Somebody who has gone too far is led back to the drawing. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createEditor } from '../src/editor/editor';
import { wholeView } from '../src/editor/wholeView';
import { readDrawio } from '../src/file/read';
import { cells, fileOf, vertex } from './samples';

const opened = async (cell: string) => {
  const editor = createEditor(await readDrawio(fileOf(cells(cell))), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const size = { width: 800, height: 600 };
  const whole = wholeView(editor, () => size);
  const isLost = (): boolean => {
    whole.look();
    return whole.isLost();
  };
  return { editor, size, whole, isLost };
};
const BOX = vertex('a', 'A', '', 'x="100" y="100" width="200" height="100"');

test('it is lost only when no part of the drawing is in sight', async () => {
  const { editor, whole, isLost } = await opened(BOX);
  whole.fit();
  expect(isLost()).toBe(false);
  editor.set({ view: { x: 290, y: 190, scale: 1 } });
  expect(isLost()).toBe(false);
  editor.set({ view: { x: 310, y: 100, scale: 1 } });
  // It says so once it was drawn
  expect(whole.isLost()).toBe(false);
  expect(isLost()).toBe(true);
  // Near the drawing it is not, when more is seen
  editor.set({ view: { x: -1500, y: -1100, scale: 0.4 } });
  expect(isLost()).toBe(false);
  whole.fit();
  expect(isLost()).toBe(false);
});

test('there is nothing to go back to on an empty page, or before the page is laid out', async () => {
  const { isLost } = await opened('');
  expect(isLost()).toBe(false);
  const { editor, size, isLost: isOther } = await opened(BOX);
  editor.set({ view: { x: 9000, y: 9000, scale: 1 } });
  size.width = 0;
  expect(isOther()).toBe(false);
});

test('a hand cannot move the drawing out of sight', async () => {
  const { editor, whole, size } = await opened(BOX);
  whole.fit();
  // Where there is room, all of it stays, a little away from the edge
  expect(whole.hold({ x: 5000, y: 5000, scale: 1 })).toEqual({ x: 76, y: 76, scale: 1 });
  expect(whole.hold({ x: -5000, y: 0, scale: 1 })).toEqual({ x: -476, y: 0, scale: 1 });
  // Where there is less, nothing but the drawing is seen
  const near = whole.hold({ x: 5000, y: 120, scale: 8 });
  expect(near).toEqual({ x: 303 - size.width / 8, y: 120, scale: 8 });
  expect(editor.state().view).not.toEqual(near);
});

test('what stands over the lower edge hides no part of the whole drawing', async () => {
  const { editor, whole } = await opened(
    vertex('a', 'A', '', 'x="0" y="0" width="300" height="560"'),
  );
  const end = (): number => {
    const { y, scale } = editor.state().view;
    return (561 - y) * scale;
  };
  whole.fit();
  expect(end()).toBeGreaterThan(560);
  whole.cover(80);
  expect(end()).toBeLessThanOrEqual(520);
  // Somebody has moved it: it stays
  const mine = { x: 5, y: 5, scale: 1 };
  editor.set({ view: mine });
  whole.cover(0);
  expect(editor.state().view).toEqual(mine);
});
