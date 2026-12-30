/** A picture on the page that becomes shapes, at the place and in the size it had. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDrawio } from '../src/file/read';
import type { Diagram, Shape, Thing } from '../src/model';
import { thingId, thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

const TWO =
  '<rect x="0" y="0" width="40" height="20" fill="#ff0000" stroke="#000000" stroke-width="2"/><circle cx="90" cy="40" r="10" fill="#0000ff"/>';
const svg = (inside: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50">${inside}</svg>`;
const coded = (text: string): string => `data:image/svg+xml,${btoa(text)}`;
const WIDE = 'x="100" y="100" width="200" height="100"';

async function editing(cell: string, options: { fixed?: boolean } = {}) {
  const seen: Diagram[] = [];
  const editor = createEditor(await readDrawio(fileOf(cells(cell))), {
    measure: guessed,
    onChange: (diagram) => {
      seen.push(diagram);
    },
    onDraw: () => undefined,
    ...options,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const things = (): Thing[] => editor.page().things.filter(({ kind }) => kind !== 'layer');
  const shapes = (): Shape[] => things().flatMap((one) => (one.kind === 'shape' ? [one] : []));
  return { editor, commands, things, shapes, seen };
}
const picture = (text: string, style = '', place = WIDE, title = ''): string =>
  vertex('p', title, `shape=image;image=${coded(text)};${style}`, place);

describe('a picture', () => {
  test('becomes its forms, as large as it was drawn, and keeps its id', async () => {
    const { editor, commands, shapes } = await editing(picture(svg(TWO)));
    editor.select(thingIds('p'));
    expect(commands.canUnpack()).toBe(true);
    expect(await commands.unpack()).toBe(true);
    const [group, rect, circle] = shapes();
    expect(shapes()).toHaveLength(3);
    expect(group?.id).toBe(thingId('p'));
    expect([rect?.parent, circle?.parent]).toEqual(thingIds('p', 'p'));
    const { placed } = editor.scene();
    // Twice as large as in the file, and where the picture was
    expect(placed.get(thingId(rect?.id ?? ''))?.box).toEqual({
      x: 100,
      y: 100,
      width: 80,
      height: 40,
    });
    expect(placed.get(thingId(circle?.id ?? ''))?.box).toEqual({
      x: 260,
      y: 160,
      width: 40,
      height: 40,
    });
    expect(rect?.look).toMatchObject({ fill: '#ff0000', strokeWidth: 4 });
  });
  test('one form alone takes its place without a group', async () => {
    const one = '<rect x="10" y="10" width="20" height="20" fill="#00ff00"/>';
    const { editor, commands, shapes } = await editing(picture(svg(one)));
    editor.select(thingIds('p'));
    await commands.unpack();
    expect(shapes()).toHaveLength(1);
    expect(shapes()[0]).toMatchObject({
      id: 'p',
      box: { x: 120, y: 120, width: 40, height: 40 },
    });
  });
  test('in a frame of another form it stays in the middle, where it was drawn', async () => {
    const tall = 'x="0" y="0" width="100" height="250"';
    const { editor, commands, shapes } = await editing(picture(svg(TWO), '', tall));
    editor.select(thingIds('p'));
    await commands.unpack();
    expect(editor.scene().placed.get(thingId(shapes()[1]?.id ?? ''))?.box).toEqual({
      x: 0,
      y: 100,
      width: 40,
      height: 20,
    });
  });
  test('one that is turned stays turned about its own middle', async () => {
    const one = '<rect x="0" y="0" width="20" height="10" fill="#00ff00"/>';
    const { editor, commands, shapes } = await editing(picture(svg(one), 'rotation=90;'));
    editor.select(thingIds('p'));
    await commands.unpack();
    const [shape] = shapes();
    expect(shape?.rotation).toBe(90);
    // The middle of the form was 80 left of and 40 above the middle at 200, 150
    const { x = 0, y = 0, width = 0, height = 0 } = shape?.box ?? {};
    expect(x + width / 2).toBeCloseTo(240);
    expect(y + height / 2).toBeCloseTo(70);
  });
  test('one step back is the picture again', async () => {
    const { editor, commands, shapes, seen } = await editing(picture(svg(TWO)));
    const [before] = shapes();
    editor.select(thingIds('p'));
    await commands.unpack();
    expect(seen).toHaveLength(1);
    editor.undo();
    expect(shapes()).toEqual(before === undefined ? [] : [before]);
  });
  test('lines to it stay at it', async () => {
    const { editor, commands, things } = await editing(
      [
        picture(svg(TWO)),
        vertex('q', 'Q', '', 'x="500" y="100" width="50" height="50"'),
        '<mxCell id="l" edge="1" parent="1" source="q" target="p"><mxGeometry relative="1" as="geometry"/></mxCell>',
      ].join(''),
    );
    editor.select(thingIds('p'));
    await commands.unpack();
    const line = things().find(({ id }) => id === 'l');
    expect(line).toMatchObject({ to: { thing: 'p' } });
  });
  test('changed while it was read, it stays as it is', async () => {
    const { editor, commands, shapes } = await editing(picture(svg(TWO)));
    editor.select(thingIds('p'));
    const reading = commands.unpack();
    commands.remove();
    await reading;
    expect(shapes()).toHaveLength(0);
  });
});

describe('is not offered for', () => {
  test.each([
    [
      'another kind of picture',
      vertex('p', '', 'shape=image;image=data:image/png,ZG90cw==;', WIDE),
    ],
    ['one that is cut', picture(svg(TWO), 'clipPath=inset(10% 10% 10% 10%);')],
    ['one with a text', picture(svg(TWO), '', WIDE, 'Below')],
    ['a shape', vertex('p', '', '', WIDE)],
  ])('%s', async (_, cell) => {
    const { editor, commands, shapes } = await editing(cell);
    editor.select(thingIds('p'));
    expect(commands.canUnpack()).toBe(false);
    expect(await commands.unpack()).toBe(false);
    expect(shapes()).toHaveLength(1);
  });
  test('nothing, and two at once', async () => {
    const { editor, commands } = await editing(
      picture(svg(TWO)) + vertex('q', '', '', 'x="0" y="0" width="50" height="50"'),
    );
    expect(commands.canUnpack()).toBe(false);
    editor.select(thingIds('p', 'q'));
    expect(commands.canUnpack()).toBe(false);
  });
});

test.each([
  ['damaged', '<svg><g></svg>'],
  ['empty', svg('')],
])('one that is %s stays a picture', async (_, text) => {
  const { editor, commands, shapes, seen } = await editing(picture(text));
  editor.select(thingIds('p'));
  expect(await commands.unpack()).toBe(false);
  expect(shapes()[0]?.image).toStartWith('data:image/svg+xml');
  expect(seen).toHaveLength(0);
});
