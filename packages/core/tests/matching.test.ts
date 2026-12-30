/** The same part of other frames and variants, and colors that are nearly those of a style. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withLook } from '../src/editor/edits';
import type { Diagram, Shape } from '../src/model';
import { drawing, get, made } from './stackSamples';

const open = (diagram: Diagram) => {
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  return { editor, commands };
};
const card = (id: string, inside: readonly string[]): Shape[] => [
  made(id, [100, 100], { parent: 'layer', container: true }),
  ...inside.map((name, i) =>
    made(`${id}-${name}`, [40, 20], {
      parent: id,
      name: name.startsWith('x') ? undefined : name,
      box: { x: 0, y: i * 20, width: 40, height: 20 },
    }),
  ),
];

test('goes by the name, or by the place among its form', () => {
  const { editor, commands } = open(
    drawing([
      ...card('a', ['title', 'x1', 'x2']),
      ...card('b', ['x1', 'title', 'x2']),
      ...card('c', ['x1']),
    ]),
  );
  editor.select(['a-title']);
  expect(commands.hasMatching()).toBe(true);
  commands.selectMatching();
  expect(editor.selection()).toEqual(['a-title', 'b-title']);
  editor.select(['b-x1']);
  commands.selectMatching();
  expect(editor.selection()).toEqual(['b-x1', 'a-x1', 'c-x1']);
  editor.select(['a-x2']);
  commands.selectMatching();
  expect(editor.selection()).toEqual(['a-x2', 'b-x2']);
  editor.select(['a']);
  expect(commands.hasMatching()).toBe(false);
});

test('a color that is nearly one of a style gets it', () => {
  const { editor, commands } = open(
    drawing([
      made('near', [40, 20], { parent: 'layer' }),
      made('far', [40, 20], { parent: 'layer' }),
      made('clear', [40, 20], { parent: 'layer' }),
    ]),
  );
  commands.addColorStyle('Main', '#1f5fbf');
  editor.edit((page) => withLook(page, ['near'], { fill: '#2060c0', stroke: undefined }));
  editor.edit((page) => withLook(page, ['far'], { fill: '#c02020', stroke: undefined }));
  editor.edit((page) => withLook(page, ['clear'], { fill: '#2060c080', stroke: undefined }));
  const [stray, ...others] = commands.strayColors();
  expect(others).toEqual([]);
  expect(stray?.at).toEqual([{ id: 'near', part: 'fill' }]);
  commands.styleStrays();
  expect(commands.strayColors()).toEqual([]);
  const near = get(editor.page(), 'near');
  expect(near.look.fill).toBe('#1f5fbf');
  expect(near.styled?.fill).toBe(stray?.style.id);
});
