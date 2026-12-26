/** The room between lines and between letters: how texts are broken and drawn, and what files keep of it. */
import { expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { broken, type Measure } from '../src/draw/text';
import { heightOf } from '../src/draw/textLines';
import { cssOfShape } from '../src/editor/css';
import { withTextLook } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { richOf, TEXT_LOOK, type Diagram, type TextLook } from '../src/model';
import { NO_STYLES } from '../src/style';
import { cells, fileOf, vertex } from './samples';

const ten: Measure = (text) => text.length * 10;
const linesOf = (text: string, change: Partial<TextLook>, width?: number) =>
  broken(richOf(text), { ...TEXT_LOOK, size: 10, ...change }, ten, width);

const open = (style: string): Promise<Diagram> =>
  readDrawio(
    fileOf(cells(vertex('a', 'Ann', `html=1;${style}`, 'x="0" y="0" width="100" height="40"'))),
  );
const lookOf = ({ pages: [page] }: Diagram): TextLook => {
  const found = page?.things.find(({ id }) => id === 'a');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found.textLook;
};
const changed = async (change: Partial<TextLook>): Promise<Diagram> => {
  const diagram = await open('');
  return { ...diagram, pages: diagram.pages.map((page) => withTextLook(page, ['a'], change)) };
};

test('lines are as high as they are told, with the letters in the middle', () => {
  expect(heightOf(linesOf('a\nb', {}))).toBe(24);
  const [first] = linesOf('a\nb', { lineHeight: 2 });
  expect(first).toMatchObject({ height: 20, base: 13.5 });
});

test('letters that stand apart need more room, and lines break sooner', () => {
  const texts = (change: Partial<TextLook>): string[] =>
    linesOf('ab cd', change, 50).map(({ pieces }) => pieces.map(({ text }) => text).join(''));
  expect(texts({})).toEqual(['ab cd']);
  expect(texts({ letterSpacing: 2 })).toEqual(['ab', 'cd']);
  expect(linesOf('ab', { letterSpacing: 2 })[0]?.width).toBe(24);
  // One letter for a reader, though it is written with two signs
  expect(linesOf('e\u0301', { letterSpacing: 2 })[0]?.width).toBe(22);
  expect(linesOf('ab', { letterSpacing: -20 })[0]?.width).toBe(0);
});

test('both kinds of files keep the spacing, and say nothing of the usual one', async () => {
  const diagram = await changed({ lineHeight: 1.6, letterSpacing: -0.5 });
  const files = (['json', 'drawio'] as const).map((format) => writeDiagram(diagram, format));
  const read = await Promise.all(files.map(async (file) => lookOf(await readDiagram(file))));
  read.forEach((look) => {
    expect(look).toMatchObject({ lineHeight: 1.6, letterSpacing: -0.5 });
  });
  const usual = await open('');
  (['json', 'drawio'] as const).forEach((format) => {
    expect(writeDiagram(usual, format)).not.toMatch(/lineHeight|letterSpacing/iu);
  });
});

test('a file cannot ask for lines on top of each other', async () => {
  const look = lookOf(await open('meguriLineHeight=-3;meguriLetterSpacing=9999;'));
  expect(look).toMatchObject({ lineHeight: 0.5, letterSpacing: 200 });
});

test('the picture and the CSS have the spacing', async () => {
  const style = 'meguriLineHeight=1.6;meguriLetterSpacing=3;';
  const diagram = await open(style);
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  expect(drawSvg(diagram)).toContain('letter-spacing="3"');
  const scene = sceneOf(page, { measure: ten, live: false });
  const placed = scene.placed.get('a');
  if (placed === undefined) throw new Error('not drawn');
  const css = cssOfShape(placed, { family: scene.family, styles: NO_STYLES });
  expect(css).toContain('line-height: 1.6;');
  expect(css).toContain('letter-spacing: 3px;');
});
