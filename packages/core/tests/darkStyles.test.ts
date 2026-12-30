/** Color styles with a color of their own for dark paper. */
import { expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withLook } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Diagram } from '../src/model';
import { thingIds } from './ids';
import { BOX, cells, fileOf, vertex } from './samples';
import { get } from './stackSamples';

const fileWith = (style: string): Promise<Diagram> =>
  readDrawio(fileOf(cells(vertex('a', '', `html=1;${style}`, BOX))));
const inDark = (diagram: Diagram): string => drawSvg(diagram, { theme: 'dark', measure: guessed });
/** A red shape that goes by a style which is blue on dark paper. */
async function styled(style = 'fillColor=#ff0000;') {
  const editor = createEditor(await fileWith(style), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.select(thingIds('a'));
  commands.makeStyle('fill', 'Main');
  const id = commands.styles().colors[0]?.id ?? '';
  commands.changeColorStyle(id, { dark: '#0000ff' });
  return { editor, commands, id, darks: () => get(editor.page(), 'a').darks };
}

test('the dark color of a style is drawn on dark paper only, and goes when the style has none', async () => {
  const { editor, commands, id, darks } = await styled();
  expect(inDark(editor.diagram())).toContain('fill="#0000ff"');
  expect(drawSvg(editor.diagram(), { measure: guessed })).not.toContain('#0000ff');
  commands.changeColorStyle(id, { color: '#00ff00' });
  expect(darks()).toEqual({ '#00ff00': '#0000ff' });
  commands.changeColorStyle(id, { dark: undefined });
  expect(inDark(editor.diagram())).not.toContain('#0000ff');
  editor.undo();
  expect(inDark(editor.diagram())).toContain('fill="#0000ff"');
});

test('another color by hand has no part in it, and a deleted style leaves it', async () => {
  const { editor, commands, id, darks } = await styled();
  commands.removeStyle(id);
  expect([get(editor.page(), 'a').styled, darks()]).toEqual([undefined, { '#ff0000': '#0000ff' }]);
  const other = await styled();
  other.editor.edit((page) => withLook(page, ['a'], { fill: '#123456' }));
  expect(inDark(other.editor.diagram())).not.toContain('#0000ff');
});

test('both forms of files keep it, and diagrams.net can read it', async () => {
  const { editor, commands } = await styled();
  const file = writeDiagram(editor.diagram(), 'drawio');
  expect(file).toContain('fillColor=light-dark(#ff0000,#0000ff)');
  const all = await Promise.all([
    readDiagram(file),
    readDiagram(writeDiagram(editor.diagram(), 'json')),
  ]);
  all.forEach((read) => {
    expect(inDark(read)).toContain('fill="#0000ff"');
    expect(read.styles).toEqual(commands.styles());
  });
});

test('a pair that the file came with goes when the style says nothing of it', async () => {
  const { editor, commands, id } = await styled('fillColor=light-dark(#ff0000,#00ffff);');
  commands.changeColorStyle(id, { dark: undefined });
  expect(inDark(editor.diagram())).not.toMatch(/#0000ff|#00ffff/u);
  const file = writeDiagram(editor.diagram(), 'drawio');
  expect(file).toContain('fillColor=#ff0000');
});
