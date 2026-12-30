/** What shapes are exported as: in files, in copies, and as pictures with names. */
import { expect, test } from 'bun:test';

import { archiveOf, drawExports, hasExports } from '../src/draw/exports';
import { createCommands } from '../src/editor/commands';
import { patched } from '../src/editor/edits';
import { soundExports } from '../src/exported';
import { readDiagram, writeDiagram } from '../src/file/open';
import { zipOf } from '../src/file/zip';
import { richOf, type Diagram, type Shape } from '../src/model';
import { readZip } from '../src/visio/zip';
import { thingId, thingIds } from './ids';
import { drawing, editing, get, made } from './stackSamples';

const SVG = [{ kind: 'svg', scale: 1 }] as const;
const own = (id: string, change: Partial<Shape> = {}): Shape =>
  made(thingId(id), [80, 40], { parent: thingId('layer'), exports: SVG, ...change });
const namesOf = async (diagram: Diagram, only?: string[]): Promise<string[]> => {
  const files = await drawExports(diagram, { only });
  return files.map(({ name }) => name);
};

test('both kinds of files keep them', async () => {
  const exports = [{ kind: 'png', scale: 1 }, { kind: 'png', scale: 1.5 }, ...SVG] as const;
  const diagram = drawing([own('a', { exports })]);
  const texts = (['json', 'drawio'] as const).map((format) => writeDiagram(diagram, format));
  expect(texts[1]).toContain('meguriExport=png 1,png 1.5,svg;');
  const all = await Promise.all(texts.map((text) => readDiagram(text)));
  all.forEach(({ pages }) => {
    const [page] = pages;
    if (page === undefined) throw new Error('no page');
    expect(get(page, 'a').exports).toEqual(exports);
  });
});
test('the same one counts once, and a size that no browser draws is made one that it does', () => {
  expect(soundExports([...SVG, { kind: 'svg', scale: 3 }, { kind: 'png', scale: 99 }])).toEqual([
    { kind: 'svg', scale: 1 },
    { kind: 'png', scale: 8 },
  ]);
  expect(soundExports([])).toBeUndefined();
});
test('a file has the name of its shape, else its text, else that of the page, and no two have the same', async () => {
  const diagram = drawing([
    own('a', { name: 'icon/home: "big"' }),
    own('b', { text: richOf('Buy') }),
    own('c', { name: 'buy' }),
    own('d', { name: '../..' }),
    own('e', { name: 'Gone', hidden: true }),
    own('f', { name: 'None', exports: undefined }),
    own('g', {
      component: { name: 'Button', kind: 'Hover', also: [{ name: 'Size', value: 'S' }] },
    }),
  ]);
  const page = diagram.pages[0]?.name ?? '';
  expect(await namesOf(diagram)).toEqual([
    'icon home big.svg',
    'Buy.svg',
    'buy 2.svg',
    `${page}.svg`,
    'Button Hover S.svg',
  ]);
  expect(await namesOf(diagram, ['c'])).toEqual(['buy.svg']);
  expect(hasExports(diagram)).toBe(true);
  expect(hasExports(drawing([own('a', { exports: undefined })]))).toBe(false);
});
test('a picture has the shape and what lies in it, without what is around it', async () => {
  const [file] = await drawExports(
    drawing([
      own('a', { container: true, look: { ...own('a').look, stroke: undefined } }),
      made(thingId('in'), [70, 30], { parent: thingId('a'), text: richOf('Inner') }),
      made(thingId('beside'), [10, 10], {
        parent: thingId('layer'),
        text: richOf('Beside'),
      }),
    ]),
  );
  const svg = (await file?.file.text()) ?? '';
  expect(svg).toContain('width="80" height="40"');
  expect(svg).toContain('Inner');
  expect(svg).not.toContain('Beside');
});
test('copies of a component are not exported themselves, and other duplicates are', () => {
  const editor = editing([own('a')]);
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.select(thingIds('a'));
  commands.duplicate();
  const [twin = ''] = editor.selection();
  expect(get(editor.page(), twin).exports).toEqual(SVG);
  editor.select(thingIds('a'));
  commands.makeComponent();
  commands.duplicate();
  const [copy = ''] = editor.selection();
  expect(get(editor.page(), copy).exports).toBeUndefined();
  const png = [{ kind: 'png', scale: 2 }] as const;
  editor.edit((page) =>
    patched(page, ['a'], (one) => (one.kind === 'shape' ? { ...one, exports: png } : one)),
  );
  expect(get(editor.page(), copy).exports).toBeUndefined();
});
test('an archive gives the files back', async () => {
  const files = ['絵.svg', 'b.png'].map((name) => ({ name, file: new Blob([`in ${name}`]) }));
  const archive = await archiveOf(files);
  const zip = readZip(new Uint8Array(await archive.arrayBuffer()));
  const texts = await Promise.all(
    files.map(async ({ name }) => new TextDecoder().decode(await zip.read(name))),
  );
  expect(texts).toEqual(['in 絵.svg', 'in b.png']);
  expect(zipOf([])).toHaveLength(22);
});
