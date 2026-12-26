/** Slides: pages of a fixed size, their layouts, their order, and how they are kept in files. */
import { describe, expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withText } from '../src/editor/edits';
import { newSlide, SLIDE_LAYOUTS } from '../src/editor/slides';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, plain, type Diagram, type Page, type Shape } from '../src/model';
import { SLIDE_SIZES } from '../src/slide';

function started(diagram: Diagram = newDiagram()) {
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
}
const places = (page: Page): Shape[] =>
  page.things.flatMap((thing) => (thing.kind === 'shape' ? [thing] : []));
const slots = (page: Page): (string | undefined)[] => places(page).map(({ slot }) => slot);
const names = ({ pages }: Diagram): string[] => pages.map(({ name }) => name);

describe('adding', () => {
  test('an empty drawing becomes the first slide, and one step back it is empty again', () => {
    const { editor, commands } = started();
    commands.addSlide('One', 'cover');
    expect(names(editor.diagram())).toEqual(['One']);
    expect(editor.page()).toMatchObject({ slide: SLIDE_SIZES.wide, grid: false });
    expect(slots(editor.page())).toEqual(['title', 'subtitle']);
    editor.undo();
    expect(commands.hasSlides()).toBe(false);
    expect(editor.page().things).toHaveLength(1);
  });
  test('the next one comes behind the one that is shown, with its size and color', () => {
    const { editor, commands } = started();
    commands.addSlide('One', 'cover');
    commands.addSlide('Three');
    commands.sizeSlides(SLIDE_SIZES.standard);
    editor.showPage(editor.diagram().pages[0]?.id ?? '');
    editor.edit((page) => ({ ...page, background: '#112233' }));
    commands.addSlide('Two', 'columns');
    expect(names(editor.diagram())).toEqual(['One', 'Two', 'Three']);
    expect(editor.page()).toMatchObject({
      name: 'Two',
      slide: SLIDE_SIZES.standard,
      background: '#112233',
    });
  });
  test('a drawing with something on it keeps its page', () => {
    const { editor, commands } = started();
    commands.add('rectangle', { x: 100, y: 100 });
    commands.addSlide('One');
    expect(editor.diagram().pages).toHaveLength(2);
    expect(editor.diagram().pages[0]?.slide).toBeUndefined();
  });
  test.each(SLIDE_LAYOUTS)('all places of “%s” are on the slide', (layout) => {
    Object.values(SLIDE_SIZES).forEach((size) => {
      places(newSlide('One', size, layout)).forEach(({ box }) => {
        expect(box.x).toBeGreaterThan(0);
        expect(box.y).toBeGreaterThan(0);
        expect(box.x + box.width).toBeLessThan(size.width);
        expect(box.y + box.height).toBeLessThan(size.height);
      });
    });
  });
});

describe('another layout', () => {
  const written = (page: Page, texts: Readonly<Record<number, string>>): Page =>
    Object.entries(texts).reduce(
      (now, [at, text]) => withText(now, places(page)[Number(at)]?.id ?? '', [{ text }]),
      page,
    );
  const laid = (from: Page, layout: (typeof SLIDE_LAYOUTS)[number]): [string, string][] => {
    const { editor, commands } = started({ ...newDiagram(), pages: [from] });
    commands.layOutSlide(layout);
    return places(editor.page()).map(({ slot = '', text }) => [slot, plain(text)]);
  };
  test('keeps what is written, also what has no place there', () => {
    const two = written(newSlide('One', SLIDE_SIZES.wide, 'columns'), { 0: 'T', 1: 'A', 2: 'B' });
    expect(laid(two, 'content')).toEqual([
      ['title', 'T'],
      ['body', 'A'],
      ['body', 'B'],
    ]);
  });
  test('takes empty places away, and adds those that are missing', () => {
    const one = written(newSlide('One', SLIDE_SIZES.wide, 'content'), { 0: 'T' });
    expect(laid(one, 'title')).toEqual([['title', 'T']]);
    expect(laid(one, 'columns')).toHaveLength(3);
  });
  test('a subtitle becomes the text below a title', () => {
    const cover = written(newSlide('One', SLIDE_SIZES.wide, 'cover'), { 0: 'T', 1: 'S' });
    expect(laid(cover, 'content')).toEqual([
      ['title', 'T'],
      ['body', 'S'],
    ]);
  });
});

describe('the order', () => {
  test('a page goes before another one, or to the end', () => {
    const { editor, commands } = started();
    ['One', 'Two', 'Three'].forEach((name) => commands.addSlide(name));
    const [one, , three] = editor.diagram().pages;
    commands.putPage(three?.id ?? '', one?.id);
    expect(names(editor.diagram())).toEqual(['Three', 'One', 'Two']);
    commands.putPage(three?.id ?? '', undefined);
    expect(names(editor.diagram())).toEqual(['One', 'Two', 'Three']);
  });
});

test('another size moves what is on the slides along with their middle', () => {
  const { editor, commands } = started();
  commands.addSlide('One', 'blank');
  commands.add('rectangle', { x: 640, y: 360 });
  commands.sizeSlides(SLIDE_SIZES.standard);
  const [shape] = places(editor.page());
  expect((shape?.box.x ?? 0) + (shape?.box.width ?? 0) / 2).toBe(480);
});

describe('in a file', () => {
  const deck: Diagram = {
    ...newDiagram(),
    pages: [newSlide('One', SLIDE_SIZES.standard, 'content'), ...newDiagram('Plan').pages],
  };
  test.each(['json', 'drawio'] as const)('%s keeps the size and the places', async (format) => {
    const { pages } = await readDiagram(writeDiagram(deck, format));
    expect(pages.map(({ slide }) => slide)).toEqual([SLIDE_SIZES.standard, undefined]);
    expect(pages[0] && slots(pages[0])).toEqual(['title', 'body']);
  });
  test('written again, a .drawio file is the same', async () => {
    const first = writeDiagram(deck, 'drawio');
    expect(first).toContain('pageWidth="960" pageHeight="720"');
    expect(writeDiagram(await readDiagram(first), 'drawio')).toBe(first);
  });
  test('a page that is no slide any more says so', async () => {
    const read = await readDiagram(writeDiagram(deck, 'drawio'));
    const [first = newSlide('One', SLIDE_SIZES.wide, 'blank')] = read.pages;
    const plainly = { ...read, pages: [{ ...first, slide: undefined }] };
    const again = await readDiagram(writeDiagram(plainly, 'drawio'));
    expect(again.pages[0]?.slide).toBeUndefined();
  });
});

test('its picture is as large as the slide, on white, and the same in the dark theme', () => {
  const deck = { ...newDiagram(), pages: [newSlide('One', SLIDE_SIZES.wide, 'title')] };
  const svg = drawSvg(deck);
  expect(svg).toContain('width="1280" height="720" viewBox="0 0 1280 720"');
  expect(svg).toContain('fill="#ffffff"');
  expect(drawSvg(deck, { theme: 'dark' })).toBe(svg);
});
