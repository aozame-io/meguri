/** Styles of lengths: the room in a stack and the corners of a shape go by them. */
import { expect, test } from 'bun:test';

import { StyleId, sure } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { cssOfShape } from '../src/editor/css';
import { createEditor } from '../src/editor/editor';
import { patched, withLook } from '../src/editor/edits';
import { kitFrom } from '../src/editor/kits';
import { withStack, withWay } from '../src/editor/stacks';
import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, type Diagram, type Thing } from '../src/model';
import { withRadius } from '../src/shapes/corners';
import { thingId, thingIds } from './ids';
import { A, B, drawing, frame, get, HUG } from './stackSamples';

const withWidth = (thing: Thing, width: number): Thing =>
  thing.kind === 'shape' ? { ...thing, box: { ...thing.box, width } } : thing;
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
  return { editor, commands, shape: (id: string) => get(editor.page(), id) };
};
/** A frame as large as what lies in it, whose gap and padding across go by one length, and the corners of `a`. */
function spaced() {
  const all = open(drawing([frame({ sizing: HUG }), A, B]));
  const { commands, editor } = all;
  commands.addLengthStyle('Space', 16);
  const id = commands.styles().lengths?.[0]?.id ?? '';
  editor.select(thingIds('frame'));
  commands.applyStyle('gap', sure(StyleId, id));
  commands.applyStyle('across', sure(StyleId, id));
  editor.select(thingIds('a'));
  commands.applyStyle('radius', sure(StyleId, id));
  return { ...all, id };
}

test('a length changes the gap, the padding and the corners that go by it, and what is as large as its content', () => {
  const { commands, shape, id } = spaced();
  expect(shape('frame').stack).toMatchObject({ gap: 16, padding: { left: 16, right: 16 } });
  expect(shape('a')).toMatchObject({ look: { rounded: true }, params: { arcSize: 32 } });
  const { width, height } = shape('frame').box;
  commands.changeLengthStyle(id, { length: 26 });
  expect(shape('frame').stack).toMatchObject({ gap: 26, padding: { left: 26, right: 26 } });
  expect(shape('frame').box).toMatchObject({ width: width + 20, height: height + 10 });
  expect(shape('b').box.x).toBe(26);
  expect(shape('a').params).toMatchObject({ absoluteArcSize: 1, arcSize: 52 });
  commands.removeStyle(id);
  expect(shape('frame')).toMatchObject({ styled: undefined, stack: { gap: 26 } });
});
test('what gets another length by hand, or has none any more, goes by the style no longer', () => {
  const { editor, shape, id } = spaced();
  editor.edit((page) => withStack(page, ['frame'], { gap: 3 }));
  expect(shape('frame').styled).toEqual({ across: sure(StyleId, id) });
  editor.edit((page) => withWay(page, ['frame'], undefined));
  expect(shape('frame').styled).toBeUndefined();
  editor.edit((page) => withLook(page, ['a'], { rounded: false }));
  expect(shape('a').styled).toBeUndefined();
});
test('nothing without a stack goes by a gap', () => {
  const { commands, editor, shape, id } = spaced();
  editor.select(thingIds('b'));
  commands.applyStyle('gap', sure(StyleId, id));
  expect(shape('b').styled).toBeUndefined();
});
test('a style is made of what is seen, also of corners in percent', () => {
  const { commands, editor, shape } = open(drawing([frame(), A, B]));
  editor.edit((page) => withLook(page, ['a'], { rounded: true }));
  editor.select(thingIds('a'));
  commands.makeStyle('gap', 'None');
  expect(commands.styles().lengths).toBeUndefined();
  commands.makeStyle('radius', 'Corner');
  const [corner] = commands.styles().lengths ?? [];
  expect(corner).toMatchObject({ name: 'Corner' });
  expect(shape('a')).toMatchObject({
    styled: { radius: corner?.id },
    params: { absoluteArcSize: 1, arcSize: (corner?.length ?? 0) * 2 },
  });
});
test('a pasted look brings the corners and leaves the room in a stack', () => {
  const { commands, editor, shape, id } = spaced();
  editor.edit((page) => withLook(page, ['frame'], { rounded: true }));
  editor.edit((page) => withRadius(page, ['frame'], 4));
  editor.select(thingIds('a'));
  commands.copyLook();
  editor.select(thingIds('frame'));
  commands.pasteLook();
  expect(shape('frame').styled).toMatchObject({ gap: id, across: id, radius: id });
  expect(shape('frame').params).toMatchObject({ arcSize: 32 });
});
test('files of both kinds keep them, and so does a kit', async () => {
  const { commands, editor, id } = spaced();
  const all = await Promise.all(
    (['json', 'drawio'] as const).map((format) =>
      readDiagram(writeDiagram(editor.diagram(), format)),
    ),
  );
  all.forEach((read) => {
    expect(read.styles).toEqual(commands.styles());
    const again = open(read);
    expect(again.shape('frame').styled).toMatchObject({ gap: id, across: id });
    expect(again.shape('a').styled).toMatchObject({ radius: id });
  });
  const kit = kitFrom({ id: 'team', name: 'Team', diagram: editor.diagram() });
  expect(kit.styles.lengths).toMatchObject([{ id: `team/${id}`, length: 16 }]);
});
test('the CSS names them', () => {
  const { commands, editor } = spaced();
  const { family, placed: all } = editor.scene();
  const placed = all.get(thingId('frame'));
  if (placed === undefined) throw new Error('no frame');
  const css = cssOfShape(placed, { family, styles: commands.styles() });
  expect(css).toContain('gap: 16px; /* Space */');
  expect(css).toMatch(/padding: .*; \/\* Space \*\//u);
});
test('a shape can say one as its number', async () => {
  const { commands, editor, shape, id } = spaced();
  const said = (one: string): string => plain(shape(one).text);
  editor.select(thingIds('b'));
  const before = said('a');
  commands.applyStyle('words', sure(StyleId, id));
  expect(said('b')).toBe('16');
  commands.changeLengthStyle(id, { length: 2.5 });
  expect([said('a'), said('b')]).toEqual([before, '2.5']);
  const again = await readDiagram(writeDiagram(editor.diagram(), 'drawio'));
  expect(open(again).shape('b').styled).toMatchObject({ words: id });
});
test('the size, the line and how much is seen of a shape can go by lengths', async () => {
  const { commands, editor, shape } = open(drawing([frame(), A, B]));
  editor.select(thingIds('frame'));
  const parts = ['width', 'height', 'strokeWidth', 'opacity'] as const;
  parts.forEach((part) => commands.makeStyle(part, part));
  const all = commands.styles().lengths ?? [];
  expect(all.map(({ name }) => name)).toEqual([...parts]);
  const change = (name: string, length: number): void =>
    commands.changeLengthStyle(all.find((one) => one.name === name)?.id ?? '', { length });
  change('width', 320);
  change('strokeWidth', 4);
  change('opacity', 50);
  expect(shape('frame')).toMatchObject({
    box: { width: 320 },
    look: { strokeWidth: 4, opacity: 0.5 },
  });
  const read = await readDiagram(writeDiagram(editor.diagram(), 'drawio'));
  expect(open(read).shape('frame').styled).toEqual(shape('frame').styled);
  const { family, placed } = editor.scene();
  const at = placed.get(thingId('frame'));
  expect(at && cssOfShape(at, { family, styles: commands.styles() })).toContain(
    'width: 320px; /* width */',
  );
  // Another width by hand, and the others stay
  editor.edit((page) => patched(page, ['frame'], (thing) => withWidth(thing, 200)));
  expect(Object.keys(shape('frame').styled ?? {}).filter((part) => part === 'width')).toEqual([]);
  expect(shape('frame').styled?.opacity).toBeDefined();
});
test('what is as wide as its content goes by no width', () => {
  const { commands, editor, shape } = open(drawing([frame({ sizing: HUG }), A, B]));
  editor.select(thingIds('frame'));
  commands.makeStyle('width', 'Wide');
  expect(commands.styles().lengths).toBeUndefined();
  expect(shape('frame').styled).toBeUndefined();
});
