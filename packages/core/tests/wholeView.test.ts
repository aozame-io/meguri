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
  return { editor, size, whole: wholeView(editor, () => size) };
};
const BOX = vertex('a', 'A', '', 'x="100" y="100" width="200" height="100"');

test('it is lost only when no part of the drawing is in sight', async () => {
  const { editor, whole } = await opened(BOX);
  whole.fit();
  expect(whole.isLost()).toBe(false);
  editor.set({ view: { x: 290, y: 190, scale: 1 } });
  expect(whole.isLost()).toBe(false);
  editor.set({ view: { x: 310, y: 100, scale: 1 } });
  expect(whole.isLost()).toBe(true);
  // Near the drawing it is not, when more is seen
  editor.set({ view: { x: -1500, y: -1100, scale: 0.4 } });
  expect(whole.isLost()).toBe(false);
  whole.fit();
  expect(whole.isLost()).toBe(false);
});

test('there is nothing to go back to on an empty page, or before the page is laid out', async () => {
  const { whole } = await opened('');
  expect(whole.isLost()).toBe(false);
  const { editor, size, whole: other } = await opened(BOX);
  editor.set({ view: { x: 9000, y: 9000, scale: 1 } });
  size.width = 0;
  expect(other.isLost()).toBe(false);
});
