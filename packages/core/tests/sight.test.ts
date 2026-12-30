/** What of the page is in sight as the room for the drawing changes, and as a comment is read. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { thingId } from './ids';
import { drawing, made } from './stackSamples';

const opened = () => {
  const editor = createEditor(
    drawing([made(thingId('a'), [80, 40], { parent: thingId('layer') })]),
    {
      measure: guessed,
      onChange: () => undefined,
      onDraw: () => undefined,
    },
  );
  const room = { width: 400, height: 600 };
  const commands = createCommands(editor, {
    screen: () => room,
    newText: () => 'Text',
    visit: () => undefined,
  });
  return { editor, commands, room };
};

test('a drawing that gets half as high keeps its middle, and has all back afterwards', () => {
  const { editor, commands, room } = opened();
  editor.set({ view: { x: 10, y: 20, scale: 0.5 } });
  room.height = 300;
  commands.keepMiddle(2);
  // 600 units from 320 on, where 1,200 from 20 on were
  expect(editor.state().view).toEqual({ x: 10, y: 320, scale: 0.5 });
  room.height = 600;
  commands.keepMiddle(1 / 2);
  expect(editor.state().view).toEqual({ x: 10, y: 20, scale: 0.5 });
});

test('the place of a comment comes into sight, and what is in sight does not move', () => {
  const { editor, commands } = opened();
  const view = { x: 0, y: 0, scale: 1 };
  editor.set({ view });
  commands.showComment({ place: { x: 200, y: 300 } });
  expect(editor.state().view).toEqual(view);
  commands.showComment({ place: { x: 900, y: 300 } });
  expect(editor.state().view).toEqual({ x: 540, y: 0, scale: 1 });
  // The shape that it went with is gone
  commands.showComment({ on: thingId('none'), place: { x: 0, y: 0 } });
  expect(editor.state().view.x).toBe(540);
});
