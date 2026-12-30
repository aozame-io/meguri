/** Styles: what follows them, and what stops to. */
import { expect, test } from 'bun:test';

import { StyleId, sure } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withLook, withTextLook } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { richOf, type Diagram } from '../src/model';
import { thingId, thingIds } from './ids';
import { drawing, frame, get, HUG, made } from './stackSamples';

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
  const shape = (id: string) => get(editor.page(), id);
  return { editor, commands, shape };
};
const [A, B] = ['a', 'b'].map((id) => made(thingId(id), [80, 40], { parent: thingId('layer') }));
const two = (): Diagram => {
  if (A === undefined || B === undefined) throw new Error('two shapes');
  return drawing([A, B]);
};
/** Two shapes filled by one style. */
function filled() {
  const all = open(two());
  const { editor, commands } = all;
  editor.edit((page) => withLook(page, ['a'], { fill: '#ff0000' }));
  editor.select(thingIds('a'));
  commands.makeStyle('fill', 'Main');
  const id = commands.styles().colors[0]?.id ?? '';
  editor.select(thingIds('b'));
  commands.applyStyle('fill', sure(StyleId, id));
  return { ...all, id };
}

test('all that goes by a color changes with it, on all pages, in one step', () => {
  const { editor, commands, shape, id } = filled();
  expect(shape('b').look.fill).toBe('#ff0000');
  editor.addPage('Two');
  commands.changeColorStyle(id, { color: '#00ff00' });
  editor.showPage(editor.diagram().pages[0]?.id ?? '');
  expect([shape('a').look.fill, shape('b').look.fill]).toEqual(['#00ff00', '#00ff00']);
  editor.undo();
  editor.showPage(editor.diagram().pages[0]?.id ?? '');
  expect([shape('a').look.fill, commands.styles().colors[0]?.color]).toEqual([
    '#ff0000',
    '#ff0000',
  ]);
});
test('one with another color goes by the style no longer, and a deleted style leaves the look', () => {
  const { editor, commands, shape, id } = filled();
  editor.edit((page) => withLook(page, ['b'], { fill: '#0000ff' }));
  expect(shape('b').styled).toBeUndefined();
  commands.changeColorStyle(id, { color: '#00ff00' });
  expect(shape('b').look.fill).toBe('#0000ff');
  commands.removeStyle(id);
  expect(shape('a')).toMatchObject({ styled: undefined, look: { fill: '#00ff00' } });
});
test('a text style changes the size of what fits its text', () => {
  const text = made(thingId('t'), [40, 20], { sizing: HUG, text: richOf('Buy') });
  const { editor, commands, shape } = open(drawing([frame({ sizing: HUG }), text]));
  editor.edit((page) => withTextLook(page, ['t'], { italic: true }));
  editor.select(thingIds('t'));
  commands.makeStyle('text', 'Title');
  const before = shape('frame').box.width;
  commands.changeTextStyle(commands.styles().texts[0]?.id ?? '', { size: 40, bold: true });
  expect(shape('t').textLook).toMatchObject({ size: 40, bold: true });
  expect(shape('frame').box.width).toBeGreaterThan(before);
  expect(shape('t').sizing).toEqual(HUG);
  editor.edit((page) => withTextLook(page, ['t'], { color: '#ff0000' }));
  expect(shape('t').styled?.text).toBeDefined();
  editor.edit((page) => withTextLook(page, ['t'], { size: 12 }));
  expect(shape('t').styled).toBeUndefined();
});
test('copies take the style of their component, unless they have a color of their own', () => {
  const { editor, commands, shape, id } = filled();
  editor.select(thingIds('b'));
  commands.applyStyle('fill', undefined);
  commands.makeComponent();
  commands.duplicate();
  const [plain = ''] = editor.selection();
  commands.duplicate();
  const [own = ''] = editor.selection();
  editor.edit((page) => withLook(page, [own], { fill: '#0000ff' }));
  commands.addColorStyle('Other', '#123456');
  const other = commands.styles().colors[1]?.id ?? '';
  editor.select(thingIds('b'));
  commands.applyStyle('fill', sure(StyleId, other));
  expect(shape(plain)).toMatchObject({ styled: { fill: other }, look: { fill: '#123456' } });
  expect(shape(own)).toMatchObject({ styled: undefined, look: { fill: '#0000ff' } });
  commands.changeColorStyle(other, { color: '#654321' });
  expect(shape(plain).look.fill).toBe('#654321');
  expect(shape('a').styled?.fill).toBe(sure(StyleId, id));
});
test('files of both kinds keep styles, and a drawing without any says nothing of them', async () => {
  const { editor, commands, id } = filled();
  editor.select(thingIds('a'));
  commands.makeStyle('text', 'Body & “more”');
  const read = async (format: 'json' | 'drawio'): Promise<Diagram> =>
    readDiagram(writeDiagram(editor.diagram(), format));
  const all = await Promise.all([read('json'), read('drawio')]);
  all.forEach((diagram) => {
    expect(diagram.styles).toEqual(commands.styles());
    const [page] = diagram.pages;
    if (page === undefined) throw new Error('no page');
    expect(get(page, 'b').styled).toMatchObject({ fill: id });
    expect(open(diagram).commands.styles().texts).toHaveLength(1);
  });
  // Taken away again, also from a file that had them
  const [, second] = all;
  const again = writeDiagram({ ...second, styles: undefined }, 'drawio');
  expect(again).not.toContain('meguriStyles');
  expect(writeDiagram(two())).not.toContain('style');
});
