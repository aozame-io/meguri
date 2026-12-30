/** From the list of shapes onto a line, and beside the chosen shape. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram, Line } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { clear, onScreen, open, pointer, press, textsOf, thing, thingsOf } from './editorStage';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

const tool = (name: string): HTMLElement => one(`aside button[aria-label="${name}"]`);
/** Drags a shape of the list to a place on the sheet, and lets it go there. */
const drag = async (name: string, x: number, y: number, drops = true): Promise<void> => {
  pointer('pointerdown', tool(name), [5, 5]);
  pointer('pointermove', document.body, onScreen(x, y));
  await flush();
  if (drops) pointer('pointerup', document.body, onScreen(x, y));
  await flush();
};
const linesOf = (diagram: Diagram): Line[] =>
  thingsOf(diagram).filter((found): found is Line => found.kind === 'line');

test('a shape on a line is shown between the two before it is let go, and stays there after', async () => {
  const editor = await open({ diagram: pair });
  await drag('Diamond', 230, 72, false);
  expect(editor.edits()).toBe(0);
  // The new shape and the second half
  expect(all('[role="application"] [data-thing]')).toHaveLength(5);
  pointer('pointerup', document.body, onScreen(230, 72));
  await flush();
  expect(editor.edits()).toBe(1);
  const [first, second] = linesOf(editor.now());
  expect(first?.from.thing).toBe(thingId('a'));
  expect(second?.to.thing).toBe(thingId('b'));
  expect(first?.to.thing).toBe(second?.from.thing);
});
test('a shape beside the line joins nothing', async () => {
  const editor = await open({ diagram: pair });
  await drag('Diamond', 230, 260);
  expect(linesOf(editor.now())).toHaveLength(1);
  expect(thingsOf(editor.now())).toHaveLength(4);
});
test('a text on a line that has none is typed as its own', async () => {
  const bare = await readDrawio(fileOf(cells(PAIR.replace('value="goes"', 'value=""'))));
  const editor = await open({ diagram: bare });
  await drag('Text', 230, 70);
  const field = one('[role="application"] [role="textbox"]');
  field.textContent = 'yes';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await press(one('[role="application"]'), 230, 400);
  expect(thingsOf(editor.now())).toHaveLength(3);
  expect(textsOf(editor.now())).toEqual(['One', 'Two', 'yes']);
});
test('a text at the end of a line that has one is a further one', async () => {
  const editor = await open({ diagram: pair });
  await drag('Text', 290, 70);
  expect(one('[role="application"] [role="textbox"]')).toBeDefined();
  const added = thingsOf(editor.now()).at(-1);
  expect(added).toMatchObject({ kind: 'shape', parent: 'l' });
});
test('Alt joins what is pressed with the chosen shape; without it, or with nothing chosen, it is alone', async () => {
  const editor = await open({ diagram: pair });
  const pressTool = async (name: string, altKey: boolean): Promise<void> => {
    tool(name).dispatchEvent(new MouseEvent('click', { bubbles: true, altKey }));
    await flush();
  };
  await pressTool('Ellipse', true);
  expect(linesOf(editor.now())).toHaveLength(1);
  await press(thing('b'), 350, 70);
  await pressTool('Ellipse', false);
  expect(linesOf(editor.now())).toHaveLength(1);
  await press(thing('b'), 350, 70);
  await pressTool('Diamond', true);
  expect(linesOf(editor.now()).at(-1)).toMatchObject({ from: { thing: 'b' } });
  expect(linesOf(editor.now())).toHaveLength(2);
});
