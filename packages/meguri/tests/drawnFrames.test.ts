/** Drawing screens as in a design tool: the tool for frames, and what the keys and the drags do in a screen. */
import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import type { Shape } from '../../core/src/model';
import { canvas, clear, click, drag, key, open, press, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

type Spot = readonly [number, number];
const shapes = (editor: Opened): readonly Shape[] =>
  (editor.now().pages[0]?.things ?? []).filter((shape) => shape.kind === 'shape');
const last = (editor: Opened): Shape => {
  const found = shapes(editor).at(-1);
  if (found === undefined) throw new Error('nothing was drawn');
  return found;
};
/** Takes a tool by its letter and draws with it. */
async function draw(letter: string, from: Spot, to: Spot): Promise<void> {
  await key(letter, { code: `Key${letter.toUpperCase()}` });
  await drag(canvas(), [[...from], [...to]]);
}
/** A screen of 300 by 400 at the corner of the sheet, which is chosen. */
async function screened(): Promise<Opened> {
  const editor = await open();
  canvas().focus();
  await draw('f', [0, 0], [300, 400]);
  return editor;
}

describe('the tool for frames', () => {
  test('F draws a screen with a name, and further ones have other names', async () => {
    const editor = await screened();
    const [screen] = shapes(editor);
    expect(screen).toMatchObject({ name: 'Frame', container: true, clips: true });
    expect(screen?.box).toEqual({ x: 0, y: 0, width: 300, height: 400 });
    await draw('f', [400, 0], [500, 100]);
    expect(shapes(editor).map(({ name }) => name)).toEqual(['Frame', 'Frame 2']);
  });
  test('the format panel offers sizes while it is taken', async () => {
    const editor = await open();
    canvas().focus();
    await key('f', { code: 'KeyF' });
    await click('iPhone SE');
    expect(last(editor)).toMatchObject({
      name: 'iPhone SE',
      box: { width: 375, height: 667 },
    });
    expect(one('.meguri-canvas').dataset['tool']).toBe('select');
  });
  test('what it is drawn around lies in it, where it was', async () => {
    const editor = await open();
    canvas().focus();
    await draw('r', [50, 50], [100, 100]);
    await key('Escape');
    await draw('r', [500, 50], [550, 100]);
    await key('Escape');
    await draw('f', [20, 20], [200, 200]);
    const frame = shapes(editor).find(({ clips }) => clips === true);
    expect(shapes(editor).map(({ parent }) => parent === frame?.id)).toEqual([false, false, true]);
    expect(last(editor).box).toEqual({ x: 30, y: 30, width: 50, height: 50 });
  });
});

describe('in a screen', () => {
  test('letters take tools while something is chosen, and what is drawn has no line', async () => {
    const editor = await screened();
    await draw('r', [20, 20], [120, 80]);
    expect(last(editor).look).toMatchObject({ fill: '#d9d9d9' });
    expect(last(editor).look.stroke).toBeUndefined();
    await draw('o', [20, 100], [60, 140]);
    await draw('f', [20, 200], [120, 260]);
    expect(shapes(editor).map(({ shape, look }) => [shape, look.stroke])).toEqual([
      ['rectangle', '#c5ccd6'],
      ['rectangle', undefined],
      ['ellipse', undefined],
      ['rectangle', undefined],
    ]);
    expect(
      new Set(
        shapes(editor)
          .slice(1)
          .map(({ parent }) => parent),
      ).size,
    ).toBe(1);
  });
  test('what begins just beside its corner lies in it too', async () => {
    const editor = await screened();
    await draw('r', [-2, -2], [100, 400]);
    expect(last(editor).parent).toBe(shapes(editor)[0]?.id);
    expect(last(editor).box).toEqual({ x: 0, y: 0, width: 100, height: 400 });
  });
  test('a letter that takes no tool writes nothing', async () => {
    await screened();
    await draw('r', [20, 20], [120, 80]);
    expect(await key('a', { code: 'KeyA' })).toBe(true);
  });
  test('a drag from its empty part chooses, and one of the chosen screen moves it', async () => {
    const editor = await screened();
    const [screen] = shapes(editor);
    await draw('r', [20, 20], [120, 80]);
    await key('Escape');
    await drag(thing(screen?.id ?? ''), [
      [10, 10],
      [150, 100],
    ]);
    expect(shapes(editor)[0]?.box.x).toBe(0);
    await key('Delete');
    expect(shapes(editor)).toHaveLength(1);
    await draw('r', [20, 20], [120, 80]);
    await key('Escape');
    await press(thing(screen?.id ?? ''), 200, 300);
    await drag(thing(screen?.id ?? ''), [
      [200, 300],
      [250, 350],
    ]);
    expect(shapes(editor)[0]?.box).toMatchObject({ x: 50, y: 50 });
  });
  test('a drag around a frame chooses that, not what is in it', async () => {
    const editor = await screened();
    const [screen] = shapes(editor);
    await draw('f', [20, 20], [120, 80]);
    await draw('r', [30, 30], [60, 60]);
    await key('Escape');
    await drag(thing(screen?.id ?? ''), [
      [10, 10],
      [150, 100],
    ]);
    // Were the inner one chosen too, there would be a stack in a stack
    await key('A', { code: 'KeyA', shiftKey: true });
    expect(shapes(editor)).toHaveLength(3);
  });
});

describe('Shift+A in a screen', () => {
  test('puts what is chosen in a frame that is not seen, without moving it', async () => {
    const editor = await screened();
    const [screen] = shapes(editor);
    await draw('r', [20, 20], [60, 60]);
    await draw('r', [80, 20], [120, 60]);
    await key('Escape');
    await drag(thing(screen?.id ?? ''), [
      [10, 10],
      [150, 100],
    ]);
    await key('A', { code: 'KeyA', shiftKey: true });
    const stack = shapes(editor).find((shape) => shape.stack !== undefined);
    expect(stack?.box).toEqual({ x: 20, y: 20, width: 100, height: 40 });
    expect(stack?.stack).toMatchObject({ way: 'row', gap: 20 });
    expect([stack?.look.fill, stack?.look.stroke]).toEqual([undefined, undefined]);
  });
  test('makes a single frame a stack itself, with the room that it has', async () => {
    const editor = await screened();
    await draw('f', [20, 20], [220, 80]);
    const frame = last(editor).id;
    await draw('r', [30, 30], [70, 70]);
    await draw('r', [90, 30], [130, 70]);
    await key('Enter', { shiftKey: true });
    await key('A', { code: 'KeyA', shiftKey: true });
    expect(shapes(editor)).toHaveLength(4);
    const now = shapes(editor).find(({ id }) => id === frame);
    expect(now?.box).toEqual({ x: 20, y: 20, width: 200, height: 60 });
    expect(now?.stack).toMatchObject({
      gap: 20,
      padding: { top: 10, right: 90, bottom: 10, left: 10 },
    });
    expect(last(editor).box).toMatchObject({ x: 70, y: 10 });
  });
});
