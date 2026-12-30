/** Screens of an app on the sheet: where new ones and copies stand, what they are called, and what is put into them. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { inserted, withText } from '../src/editor/edits';
import { withPassage } from '../src/editor/passageFor';
import { stampOf } from '../src/editor/templates';
import { newLine } from '../src/file/fresh';
import { newDiagram, richOf, type End, type Shape } from '../src/model';
import type { Passage } from '../src/passage';
import { isPlayable } from '../src/play/playable';
import { thingId, thingIds } from './ids';

const endOn = (thing: ThingId): End => ({ thing, at: undefined, point: undefined });
function started(height = 600) {
  const editor = createEditor(newDiagram(), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const add = (shape: string, name: string): string => {
    const what = stampOf(shape, name);
    if (typeof what === 'string') commands.addToMiddle(what);
    else commands.addScreen(what);
    return editor.selection()[0] ?? '';
  };
  const shape = (id: string): Shape => {
    const found = editor.page().things.find((thing) => thing.id === id);
    if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
    return found;
  };
  return { editor, commands, add, shape };
}

test('a new text is as wide as what is written, and a long one that is pasted breaks its lines', async () => {
  const { editor, commands, add, shape } = started();
  const text = add('text', '');
  const before = editor.scene().placed.get(thingId(text))?.box.width ?? 0;
  editor.edit((page) => withText(page, text, richOf('A text that is much longer than that')));
  const after = editor.scene().placed.get(thingId(text))?.box;
  expect(after?.width).toBeGreaterThan(before * 3);
  expect(after?.height).toBeLessThan(30);
  await commands.paste('Short');
  expect(shape(editor.selection()[0] ?? '').sizing).toEqual({
    width: 'content',
    height: 'content',
  });
  await commands.paste('One long line. '.repeat(10));
  const long = editor.selection()[0] ?? '';
  expect(shape(long)).toMatchObject({ sizing: { height: 'content' }, box: { width: 360 } });
  expect(editor.scene().placed.get(thingId(long))?.box.height).toBeGreaterThan(30);
});

test('what lies in a chosen frame is only laid out by its lines when there are some', () => {
  const { editor, commands, add } = started();
  const screen = add('phoneScreen', 'Phone');
  const [one, two] = [add('rectangle', ''), add('ellipse', '')];
  editor.select(thingIds(screen));
  expect(commands.inLayout()).toBe(0);
  const line = newLine(thingId(screen), endOn(thingId(one)), endOn(thingId(two)), 'around');
  editor.edit((page) => inserted(page, [line]), { select: thingIds(screen) });
  expect(commands.inLayout()).toBe(2);
  commands.foresee('right');
  expect(commands.foreseen()[0]?.children.length).toBeGreaterThan(1);
  commands.foresee(undefined);
  expect(commands.foreseen()).toEqual([]);
});

describe('a line from a screen', () => {
  const passageTo = (kind: string): Passage | undefined => {
    const { editor, add } = started();
    const screen = add('desktopScreen', 'Orders');
    const button = add('rectangle', '');
    editor.select([]);
    const line = newLine(
      thingId(screen),
      endOn(thingId(button)),
      endOn(thingId(add(kind, 'Next'))),
      'around',
    );
    return withPassage(editor.scene(), line).passage;
  };
  test('to a dialog shows that on top of the screen', () => {
    expect(passageTo('dialogScreen')).toEqual({ as: 'over', time: 300 });
  });
  test('to another screen, also a smaller one, shows that in its place', () => {
    expect(passageTo('desktopScreen')).toBeUndefined();
    expect(passageTo('phoneScreen')).toBeUndefined();
  });
});

describe('screens', () => {
  test('stand side by side, each with a name of its own', () => {
    const { add, shape } = started();
    const one = shape(add('phoneScreen', 'Phone'));
    const two = shape(add('phoneScreen', 'Phone'));
    const three = shape(add('desktopScreen', 'Desktop'));
    expect([one, two, three].map(({ name }) => name)).toEqual(['Phone', 'Phone 2', 'Desktop']);
    expect([one.box.y, two.box.y, three.box.y]).toEqual([one.box.y, one.box.y, one.box.y]);
    expect(two.box.x).toBeGreaterThanOrEqual(one.box.x + one.box.width + 80);
    expect(three.box.x).toBeGreaterThanOrEqual(two.box.x + two.box.width + 80);
    expect(one).toMatchObject({ container: true, clips: true, stack: undefined });
  });
  test('a copy stands beside the one it is made from, past what is there', () => {
    const { editor, commands, add, shape } = started();
    const first = add('phoneScreen', 'Phone');
    const second = add('phoneScreen', 'Phone');
    editor.select(thingIds(first));
    commands.duplicate();
    const [copy = ''] = editor.selection();
    const { box, name } = shape(copy);
    expect(name).toBe('Phone 3');
    expect(box.y).toBe(shape(first).box.y);
    expect(box.x).toBeGreaterThan(shape(second).box.x + shape(second).box.width);
  });
  test('what is pressed in the list goes into the chosen screen, also when another one is in the middle', () => {
    const { editor, commands, add, shape } = started();
    const first = add('phoneScreen', 'Phone');
    add('phoneScreen', 'Phone');
    editor.select(thingIds(first));
    const button = add('roundedRectangle', '');
    expect(shape(button).parent).toBe(thingId(first));
    // Beside the one that was just put there, and not over it
    const next = add('roundedRectangle', '');
    expect(shape(next).parent).toBe(thingId(first));
    expect(shape(next).box).not.toEqual(shape(button).box);
    commands.duplicate();
    expect(shape(editor.selection()[0] ?? '').box.x).toBe(shape(next).box.x + 10);
  });
  test('in an auto layout it comes last', () => {
    const { editor, add, shape } = started();
    const frame = add('stackFrame', '');
    const ids = [thingId(add('rectangle', '')), thingId(add('ellipse', ''))];
    expect(ids.map((id) => shape(id).parent)).toEqual(thingIds(frame, frame));
    const inside = editor.page().things.filter((thing) => thing.parent === frame);
    expect(inside.map(({ id }) => id)).toEqual(ids);
  });
});

test('a screen can be tried at once, and a plain container cannot', () => {
  const { editor, add } = started();
  add('container', '');
  expect(isPlayable(editor.diagram(), editor.page())).toBe(false);
  editor.select([]);
  add('phoneScreen', 'Phone');
  expect(isPlayable(editor.diagram(), editor.page())).toBe(true);
});

test('a chosen line offers no layout of all the screens', () => {
  const { editor, commands, add, shape } = started();
  const [one, two] = [add('phoneScreen', 'Phone'), add('phoneScreen', 'Phone')];
  const line = newLine(
    thingId(shape(one).parent ?? ''),
    endOn(thingId(one)),
    endOn(thingId(two)),
    'around',
  );
  editor.edit((page) => inserted(page, [line]), { select: [line.id] });
  expect(commands.inLayout()).toBe(0);
  editor.select([]);
  expect(commands.inLayout()).toBe(2);
});

describe('pasting', () => {
  test('goes to the same place in the screen that is chosen, and beside what is there already', async () => {
    const { editor, commands, add, shape } = started();
    const first = add('phoneScreen', 'Phone');
    const button = add('roundedRectangle', '');
    const second = add('phoneScreen', 'Phone');
    editor.select(thingIds(button));
    const text = commands.copied() ?? '';
    editor.select(thingIds(second));
    await commands.paste(text);
    const [copy = ''] = editor.selection();
    expect(shape(copy)).toMatchObject({ parent: second, box: shape(button).box });
    await commands.paste(text);
    const { box, parent } = shape(editor.selection()[0] ?? '');
    expect(parent).toBe(thingId(second));
    expect(box).toMatchObject({ x: shape(button).box.x + 10, y: shape(button).box.y + 10 });
    // With the first one still chosen it stays in the same screen
    editor.select(thingIds(button));
    await commands.paste(text);
    expect(shape(editor.selection()[0] ?? '').parent).toBe(thingId(first));
  });
  test('a screen stands beside the others, also while one is chosen', async () => {
    const { editor, commands, add, shape } = started();
    const first = add('phoneScreen', 'Phone');
    editor.select(thingIds(first));
    const text = commands.copied() ?? '';
    await commands.paste(text);
    const [copy = ''] = editor.selection();
    expect(shape(copy).parent).toBe(shape(first).parent);
    expect(shape(copy).name).toBe('Phone 2');
    expect(shape(copy).box.x).toBeGreaterThan(shape(first).box.x + shape(first).box.width);
    const other = started();
    other.add('phoneScreen', 'Phone');
    await other.commands.paste(text);
    expect(other.shape(other.editor.selection()[0] ?? '')).toMatchObject({
      name: 'Phone 2',
      box: { width: 390 },
    });
  });
  test('in an auto layout it comes after the one it was copied from, or else last', async () => {
    const { editor, commands, add, shape } = started();
    const frame = add('stackFrame', '');
    const [one, two] = [add('rectangle', ''), add('ellipse', '')];
    const inside = (): string[] =>
      editor
        .page()
        .things.filter(({ parent }) => parent === frame)
        .map(({ id }) => id);
    editor.select(thingIds(one));
    const text = commands.copied() ?? '';
    await commands.paste(text);
    const [copy = ''] = editor.selection();
    expect(inside()).toEqual([one, copy, two]);
    editor.select(thingIds(frame));
    await commands.paste(text);
    expect(inside().at(-1)).toBe(editor.selection()[0]);
    // A card is not put into itself
    editor.select(thingIds(frame));
    await commands.paste(commands.copied() ?? '');
    expect(shape(editor.selection()[0] ?? '').parent).not.toBe(frame);
  });
  test('a text goes into what is chosen too', async () => {
    const { editor, commands, add, shape } = started();
    const screen = add('phoneScreen', 'Phone');
    await commands.paste('Order');
    expect(shape(editor.selection()[0] ?? '').parent).toBe(thingId(screen));
  });
});

test.each([600, 900])(
  'a screen that is as high as the %i that are seen shows as a whole, and a small shape moves nothing',
  (height) => {
    const { editor, add } = started(height);
    add('rectangle', '');
    expect(editor.state().view.scale).toBe(1);
    const screen = thingId(add('phoneScreen', 'Phone'));
    const box = editor.scene().placed.get(screen)?.box;
    const { view } = editor.state();
    expect(view.scale).toBeLessThan(1);
    expect(box?.y).toBeGreaterThan(view.y);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(view.y + height / view.scale);
  },
);
