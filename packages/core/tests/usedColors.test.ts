/** The colors of what is chosen: which there are, and what follows when one is changed. */
import { expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { createCommands } from '../src/editor/commands';
import { richOf, type Shape, type Thing } from '../src/model';
import { thingId, thingIds } from './ids';
import { editing, get, made } from './stackSamples';

const [RED, BLUE] = ['#c0303d', '#1f5fbf'] as const;
const colored = (id: string, fill: Color, change: Partial<Shape> = {}): Shape => {
  const shape = made(thingId(id), [80, 40], { parent: thingId('layer'), ...change });
  return { ...shape, look: { ...shape.look, fill, stroke: undefined } };
};
const open = (...things: Shape[]) => {
  const editor = editing(things);
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  return { editor, commands, fill: (id: string) => get(editor.page(), id).look.fill };
};

test('they are counted with what lies in it, and only where they are seen', () => {
  const { editor, commands } = open(
    colored('card', '#FFFFFF', { container: true }),
    colored('sign', RED, {
      parent: thingId('card'),
      text: [{ text: 'a' }, { text: 'b', color: sure(Color, RED) }],
    }),
    colored('other', BLUE),
  );
  editor.select(thingIds('card'));
  expect(commands.usedColors()).toEqual([
    { color: '#ffffff', count: 1 },
    { color: RED, count: 2 },
    { color: get(editor.page(), 'sign').textLook.color, count: 1 },
  ]);
  editor.select(thingIds('other'));
  expect(commands.usedColors()).toEqual([]);
});
test('one is changed wherever it is chosen, and nowhere else', () => {
  const words: Partial<Shape> = { text: [{ text: 'b', color: RED }] };
  const { editor, commands, fill } = open(
    colored('a', RED),
    colored('b', '#ffffff', words),
    colored('c', RED),
  );
  editor.select(thingIds('a', 'b'));
  commands.changeUsedColor(0, sure(Color, BLUE));
  expect([fill('a'), fill('b'), fill('c')]).toEqual([
    sure(Color, BLUE),
    '#ffffff',
    sure(Color, RED),
  ]);
  expect(get(editor.page(), 'b').text).toEqual([{ text: 'b', color: sure(Color, BLUE) }]);
  editor.undo();
  expect(fill('a')).toBe(sure(Color, RED));
});
test('a color that becomes another one on its way leaves that one alone, and it is one step back', () => {
  const { editor, commands, fill } = open(colored('a', RED), colored('b', BLUE));
  editor.select(thingIds('a', 'b'));
  expect(commands.usedColors()).toHaveLength(2);
  commands.changeUsedColor(0, sure(Color, BLUE));
  expect(commands.usedColors()).toHaveLength(2);
  commands.changeUsedColor(0, '#ffffff');
  expect([fill('a'), fill('b')]).toEqual(['#ffffff', sure(Color, BLUE)]);
  editor.undo();
  expect([fill('a'), fill('b')]).toEqual([sure(Color, RED), sure(Color, BLUE)]);
  commands.changeUsedColor(0, sure(Color, BLUE));
  // Chosen anew, they are one
  editor.select(thingIds('a'));
  commands.usedColors();
  editor.select(thingIds('a', 'b'));
  expect(commands.usedColors()).toEqual([{ color: BLUE, count: 2 }]);
});
test('a shape that gets another color this way goes by its style no longer', () => {
  const { editor, commands } = open(colored('a', RED, { text: richOf('') }));
  editor.select(thingIds('a'));
  commands.makeStyle('fill', 'Main');
  commands.changeUsedColor(0, sure(Color, BLUE));
  expect(get(editor.page(), 'a').styled).toBeUndefined();
});
test('a picture over the fill has none, whatever was there before', () => {
  const { editor, commands } = open(colored('card', RED), colored('other', RED));
  editor.edit((page) => ({
    ...page,
    things: page.things.map((thing): Thing =>
      thing.kind === 'shape'
        ? {
            ...thing,
            look: { ...thing.look, paints: [{ as: 'picture', stops: [{ at: 0, color: BLUE }] }] },
          }
        : thing,
    ),
  }));
  editor.select(thingIds('card', 'other'));
  expect(commands.usedColors()).toEqual([{ color: RED, count: 2 }]);
});
