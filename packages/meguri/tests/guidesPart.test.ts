/** The rulers and the guide lines in the editor, and the rows and squares of a frame: with a pointer, the panel and the keys. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { PageGuides } from '../../core/src/pageGuides';
import { thingId } from '../../core/tests/ids';
import { BOX, cells, fileOf, vertex } from '../../core/tests/samples';
import type { DiagramEditorProps } from '../src/diagramEditorProps';
import {
  canvas,
  clear,
  click,
  drag,
  key,
  onScreen,
  open,
  pointer,
  press,
  shape,
  thing,
  type Opened,
} from './editorStage';

setupDom();
afterEach(clear);

const FRAME = vertex(
  'f',
  '',
  'container=1;collapsible=0;meguriRows=2;',
  'x="303" y="103" width="200" height="200"',
);
const opened = async (
  guides: PageGuides | undefined,
  props: Partial<DiagramEditorProps> = {},
): Promise<Opened> => {
  const diagram = await readDrawio(fileOf(cells(vertex('a', 'One', '', BOX) + FRAME)));
  const pages = diagram.pages.map((page) => ({ ...page, guides }));
  return open({ defaultDiagram: { ...diagram, pages }, ...props });
};
const guidesOf = (got: Opened): PageGuides | undefined => got.now().pages[0]?.guides;
const rulers = (): Element[] => all('[data-part="ruler"]');
/** The ruler that lines of this axis come out of. */
const ruler = (axis: 'x' | 'y'): Element => one(`[data-part="ruler"][data-rules="${axis}"]`);
const line = (axis: 'x' | 'y', which = 0): Element =>
  one(`[data-rules="${axis}"][data-which="${String(which)}"]`);
type Place = readonly [number, number];
/** Pulls something to a place of the screen, and lets go there unless it is `held`. */
async function pull(
  from: Element,
  to: Place,
  { held = false, ...mods }: { held?: boolean; ctrlKey?: boolean } = {},
): Promise<void> {
  pointer('pointerdown', from, [300, 300], mods);
  pointer('pointermove', canvas(), [...to], mods);
  if (!held) pointer('pointerup', canvas(), [...to], mods);
  await flush();
}
const rows = (label: string): HTMLInputElement[] =>
  all('label').flatMap((row) => {
    const field = row.textContent.trim() === label ? row.querySelector('input') : null;
    return field === null ? [] : [field];
  });
async function give(label: string, value: string): Promise<void> {
  const [field] = rows(label);
  if (field === undefined) throw new Error(`no field ${label}`);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
}
async function check(label: string): Promise<void> {
  const [field] = rows(label);
  if (field === undefined) throw new Error(`no choice ${label}`);
  field.click();
  await flush();
}

describe('the rulers', () => {
  test('come with Shift+R while nothing is chosen, and go with it', async () => {
    await opened(undefined);
    expect(rulers()).toHaveLength(0);
    canvas().focus();
    expect(await key('R', { shiftKey: true })).toBe(true);
    expect(rulers()).toHaveLength(2);
    await key('R', { shiftKey: true });
    expect(rulers()).toHaveLength(0);
    // With a shape chosen, the letter begins its text
    await press(thing('a'), 60, 30);
    await key('R', { shiftKey: true });
    expect(rulers()).toHaveLength(0);
  });
  test('are not there for a drawing that is only read, nor are the lines', async () => {
    await opened({ x: [40], y: [] }, { readOnly: true });
    expect(rulers()).toHaveLength(0);
    expect(all('[data-part="rule"]')).toHaveLength(0);
    canvas().focus();
    await key('R', { shiftKey: true });
    expect(rulers()).toHaveLength(0);
  });
  test('show how far what is chosen reaches', async () => {
    await opened({ x: [], y: [900] });
    expect(all('[data-part="span"]')).toHaveLength(0);
    await press(thing('a'), 60, 30);
    const [across, down] = all('[data-part="span"]');
    const [[left, top], [right, bottom]] = [onScreen(0, 0), onScreen(120, 60)];
    expect(Number(across?.getAttribute('x'))).toBeCloseTo(left, 1);
    expect(Number(across?.getAttribute('width'))).toBeCloseTo(right - left, 1);
    expect(Number(down?.getAttribute('y'))).toBeCloseTo(top, 1);
    expect(Number(down?.getAttribute('height'))).toBeCloseTo(bottom - top, 1);
  });
  test('the menu of the drawing has them too', async () => {
    await opened(undefined);
    await click('Show rulers');
    expect(rulers()).toHaveLength(2);
    await click('Hide rulers');
    expect(rulers()).toHaveLength(0);
  });
});

describe('a guide line', () => {
  test('is pulled out of a ruler, with its place beside the pointer, in one step', async () => {
    const got = await opened({ x: [], y: [900] });
    await pull(ruler('y'), onScreen(200, 77), { held: true });
    expect(one('[data-part="number"]').textContent).toBe('77');
    pointer('pointerup', canvas(), onScreen(200, 77));
    await flush();
    expect(all('[data-part="number"]')).toHaveLength(0);
    expect(guidesOf(got)).toEqual({ x: [], y: [900, 77] });
    await pull(ruler('x'), onScreen(211.3, 80));
    expect(guidesOf(got)).toEqual({ x: [211], y: [900, 77] });
    expect(got.edits()).toBe(2);
    canvas().focus();
    await key('z', { ctrlKey: true });
    expect(guidesOf(got)).toEqual({ x: [], y: [900, 77] });
  });
  test('stops at the edge of a shape, unless Ctrl is held', async () => {
    const got = await opened({ x: [200], y: [] });
    await pull(line('x'), onScreen(123, 400));
    expect(guidesOf(got)).toEqual({ x: [120], y: [] });
    await pull(line('x'), onScreen(123, 400), { ctrlKey: true });
    expect(guidesOf(got)).toEqual({ x: [123], y: [] });
  });
  test('is gone when it is put back into the ruler, and one that never came out is no edit', async () => {
    const got = await opened({ x: [200], y: [] });
    await pull(line('x'), [5, 200]);
    expect(guidesOf(got)).toBeUndefined();
    // The rulers stay for the next one
    expect(rulers()).toHaveLength(2);
    const edits = got.edits();
    await pull(ruler('x'), [8, 200]);
    expect(got.edits()).toBe(edits);
  });
  test('stays where it was after Esc, and after a press that does not move', async () => {
    const got = await opened({ x: [200], y: [] });
    await pull(line('x'), onScreen(170, 400), { held: true });
    canvas().focus();
    await key('Escape');
    pointer('pointerup', canvas(), onScreen(170, 400));
    await press(line('x'), 200, 400);
    expect(got.edits()).toBe(0);
    expect(all('[data-part="rule"]')).toHaveLength(1);
  });
  test('is what a shape lines up with that is moved or pulled, while it is seen', async () => {
    const got = await opened({ x: [225], y: [] });
    await press(thing('a'), 60, 30);
    // The right edge comes to 223, near the line
    await drag(thing('a'), [
      [60, 30],
      [163, 30],
    ]);
    expect(shape(got.now(), 'a').box.x).toBe(105);
    await drag(one('[data-handle="w"]'), [
      [105, 30],
      [222, 30],
    ]);
    expect(shape(got.now(), 'a').box).toMatchObject({ x: 224, width: 1 });
  });
  test('holds nothing while it is not seen', async () => {
    const got = await opened({ x: [225], y: [] });
    await click('Hide rulers');
    await press(thing('a'), 60, 30);
    await drag(thing('a'), [
      [60, 30],
      [163, 30],
    ]);
    // On the grid of the page
    expect(shape(got.now(), 'a').box.x).toBe(100);
  });
});

describe('the panel', () => {
  test('adds lines, moves them to an exact place and takes them away', async () => {
    const got = await opened(undefined);
    expect(all('button').some((button) => button.textContent.includes('guide line'))).toBe(false);
    await check('Show rulers');
    await click('Add a vertical guide line');
    await click('Add a horizontal guide line');
    await give('Vertical 1', '12.5');
    await give('Horizontal 1', '-40');
    expect(guidesOf(got)).toEqual({ x: [12.5], y: [-40] });
    await click('Remove Vertical 1');
    expect(guidesOf(got)).toEqual({ x: [], y: [-40] });
    await click('Remove Horizontal 1');
    expect(guidesOf(got)).toBeUndefined();
    expect(rulers()).toHaveLength(2);
  });
  test('gives a frame rows and squares, with their numbers', async () => {
    const got = await opened(undefined);
    await press(thing('f'), 403, 203);
    expect(all('[data-part="columns"] > rect')).toHaveLength(2);
    await give('Rows', '5');
    await give('Between rows', '0');
    expect(shape(got.now(), 'f').rows).toMatchObject({ count: 5, gap: 0 });
    expect(all('[data-part="columns"] > rect')).toHaveLength(5);
    await check('Show rows');
    await check('Show squares');
    await give('Side of a square', '25');
    expect(shape(got.now(), 'f')).toMatchObject({ rows: undefined, squares: 25 });
    // Seven lines each way between eight squares
    expect(one('[data-part="squares"]').getAttribute('d')?.match(/M/gu)).toHaveLength(14);
    await check('Show squares');
    expect(all('[data-part="columns"]')).toHaveLength(0);
  });
});

test('what is moved in a frame with squares keeps to those, from the corner of the frame', async () => {
  const got = await opened(undefined);
  await press(thing('f'), 403, 203);
  await check('Show rows');
  await check('Show squares');
  await give('Side of a square', '16');
  await key('Escape');
  await drag(thing('a'), [
    [10, 10],
    [345, 148],
  ]);
  const { box, parent } = shape(got.now(), 'a');
  expect(parent).toBe(thingId('f'));
  expect([box.x % 16, box.y % 16]).toEqual([0, 0]);
});
