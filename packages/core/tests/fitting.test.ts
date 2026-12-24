/** Shapes that are as large as their texts: once, or from then on. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Shape } from '../src/model';
import { cells, fileOf, vertex } from './samples';

const WIDE = 'x="100" y="100" width="300" height="200"';
async function open(style: string, text = 'Some words', place = WIDE) {
  const diagram = await readDiagram(fileOf(cells(vertex('a', text, style, place))));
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
  editor.select(['a']);
  const now = (): Shape => {
    const found = editor.page().things.find(({ id }) => id === 'a');
    if (found?.kind !== 'shape') throw new Error('no shape');
    return found;
  };
  const write = (words: string): void =>
    editor.edit((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.id === 'a' ? { ...thing, text: [{ text: words }] } : thing,
      ),
    }));
  const saved = (): string => writeDiagram(editor.diagram(), 'drawio');
  return { editor, commands, now, write, saved };
}
const middleOf = ({ box }: Shape): number[] => [box.x + box.width / 2, box.y + box.height / 2];

describe('once', () => {
  test('a shape hugs its text around its middle, and has a size of its own as before', async () => {
    const { commands, now } = await open('whiteSpace=wrap;html=1;');
    commands.fitText();
    const { box, sizing } = now();
    expect(box.width).toBeLessThan(120);
    expect(box.height).toBeLessThan(40);
    expect(middleOf(now())).toEqual([250, 200]);
    expect(sizing).toBeUndefined();
  });
  test('a text on the left stays where it begins', async () => {
    const { commands, now } = await open('html=1;align=left;verticalAlign=top;');
    commands.fitText();
    expect(now().box).toMatchObject({ x: 100, y: 100 });
  });
  test('the lines stay as they are, and the box grows down to the last', async () => {
    const words = 'one two three four five six seven eight nine ten';
    const { commands, now } = await open(
      'whiteSpace=wrap;html=1;',
      words,
      'x="0" y="0" width="100" height="10"',
    );
    commands.fitText();
    expect(now().box.width).toBeLessThanOrEqual(100);
    expect(now().box.width).toBeGreaterThan(60);
    expect(now().box.height).toBeGreaterThan(40);
  });
  test.each(['', 'rhombus;', 'shape=cylinder3;', 'triangle;', 'text;'])(
    'a second time changes nothing: %s',
    async (form) => {
      const words = 'one two three four five six seven eight nine ten';
      const place = 'x="0" y="0" width="100" height="10"';
      const { commands, now } = await open(`${form}whiteSpace=wrap;html=1;`, words, place);
      commands.fitText();
      const { box } = now();
      commands.fitText();
      expect(now().box).toEqual(box);
    },
  );
  test('where the text has a part of the shape only, the shape is larger than that', async () => {
    const box = await open('whiteSpace=wrap;html=1;');
    const rhombus = await open('rhombus;whiteSpace=wrap;html=1;');
    box.commands.fitText();
    rhombus.commands.fitText();
    expect(rhombus.now().box.width).toBeGreaterThan(box.now().box.width * 1.5);
  });
  test('what has no text, and pictures, cannot', async () => {
    const all = await Promise.all([
      open('html=1;', ''),
      open('shape=image;html=1;'),
      open('swimlane;html=1;'),
      open('html=1;'),
    ]);
    expect(all.map(({ commands }) => commands.canFitText())).toEqual([false, false, false, true]);
  });
});

describe('autosize in a file', () => {
  test('stays as it came until the text is another one, and grows with that', async () => {
    const { editor, now, write, saved } = await open('text;html=1;autosize=1;');
    expect(now().sizing).toEqual({ width: 'content', height: 'content' });
    editor.edit((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, x: 140 } } : thing,
      ),
    }));
    expect(now().box).toEqual({ x: 140, y: 100, width: 300, height: 200 });
    write('Other words');
    expect(now().box.width).toBeLessThan(120);
    expect(saved()).toContain('style="text;html=1;autosize=1;"');
  });
  test('with a text that wraps it is only as high', async () => {
    const { now, write } = await open('html=1;whiteSpace=wrap;autosize=1;');
    write('Other words');
    expect(now().box.width).toBe(300);
    expect(now().box.height).toBeLessThan(40);
  });
  test.each([
    ['width', { x: 100, y: 100, width: 200, height: 200 }],
    ['height', { x: 100, y: 100, width: 300, height: 90 }],
  ] as const)(
    'a %s that was pulled is no longer automatic, also in the file',
    async (side, box) => {
      const { editor, now, saved } = await open('text;html=1;autosize=1;');
      editor.edit((page) => ({
        ...page,
        things: page.things.map((thing) => (thing.kind === 'shape' ? { ...thing, box } : thing)),
      }));
      const { sizing } = now();
      expect(sizing?.[side]).toBeUndefined();
      const again = await readDiagram(saved());
      const read = again.pages[0]?.things.find(({ id }) => id === 'a');
      expect(read?.kind === 'shape' ? read.sizing : undefined).toEqual(sizing);
    },
  );
  test('what cannot be as large as its text keeps the word, and does nothing', async () => {
    const { now, saved } = await open('swimlane;html=1;autosize=1;');
    expect(now().sizing).toBeUndefined();
    expect(saved()).toContain('autosize=1');
  });
});
