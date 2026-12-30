/** Slides: pages of a fixed size, their layouts, their order, and how they are kept in files. */
import { describe, expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withText } from '../src/editor/edits';
import { newSlide, SLIDE_LAYOUTS } from '../src/editor/slides';
import { withTableText } from '../src/editor/tableLooks';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, plain, type Diagram, type Page, type Shape } from '../src/model';
import { SLIDE_SIZES } from '../src/slide';
import { THEMES } from '../src/theme';
import { thingIds } from './ids';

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
  test.each(['json', 'drawio'] as const)('%s keeps what the speaker reads', async (format) => {
    const { editor, commands } = started(deck);
    const notes = 'First, “hello”.\n\nThen <the plan> & why.';
    commands.note(notes);
    const text = writeDiagram(editor.diagram(), format);
    const { pages } = await readDiagram(text);
    expect(pages.map((page) => page.notes)).toEqual([notes, undefined]);
    expect(writeDiagram(await readDiagram(text), format)).toBe(text);
    commands.note('');
    expect(editor.page().notes).toBeUndefined();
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

describe('a theme', () => {
  const NAMES = {
    paper: 'Paper',
    ink: 'Text',
    title: 'Title',
    accent1: 'Accent 1',
    accent2: 'Accent 2',
    accent3: 'Accent 3',
    accent4: 'Accent 4',
  };
  const { night, forest } = THEMES;
  const begun = (layout: (typeof SLIDE_LAYOUTS)[number]) => {
    const made = started();
    made.commands.addSlide('One', layout);
    made.commands.setTheme(night, NAMES);
    return made;
  };
  const colorOf = (page: Page): string[] => places(page).map(({ textLook }) => textLook.color);

  test('gives covers a color, other slides the paper, and what is written its own', () => {
    const { editor, commands } = begun('cover');
    commands.setTheme(forest, NAMES);
    expect(editor.page().background).toBe(forest.colors.accent1);
    expect(colorOf(editor.page())).toEqual([forest.colors.paper, forest.colors.paper]);
    commands.addSlide('Two', 'content');
    expect(editor.page().background).toBe(forest.colors.paper);
    expect(colorOf(editor.page())).toEqual([forest.colors.title, forest.colors.ink]);
    expect(places(editor.page()).map(({ textLook }) => textLook.family)).toEqual([
      'Georgia',
      'Helvetica',
    ]);
  });
  test('a dark one has no bright covers', () => {
    const { editor, commands } = begun('cover');
    commands.setTheme(forest, NAMES);
    commands.setTheme(night, NAMES);
    expect(editor.page().background).toBe(night.colors.paper);
    expect(colorOf(editor.page())).toEqual([night.colors.title, night.colors.ink]);
  });
  test('another layout gets the colors for it', () => {
    const { editor, commands } = begun('cover');
    commands.setTheme(forest, NAMES);
    commands.layOutSlide('content');
    expect(editor.page().background).toBe(forest.colors.paper);
    expect(colorOf(editor.page())).toEqual([forest.colors.title, forest.colors.ink]);
  });
  test('what was chosen by hand stays', () => {
    const { editor, commands } = begun('content');
    editor.edit((page) => ({ ...page, background: '#123456' }));
    const [title] = places(editor.page());
    editor.edit((page) => withTableText(page, thingIds(title?.id ?? ''), { color: '#abcdef' }));
    commands.setTheme(forest, NAMES);
    expect(editor.page().background).toBe('#123456');
    expect(colorOf(editor.page())).toEqual(['#abcdef', forest.colors.ink]);
  });
  test('its colors are styles: a change of one changes the slides, their paper too', () => {
    const { editor, commands } = begun('content');
    commands.changeColorStyle('theme-paper', { color: '#102030' });
    commands.changeColorStyle('theme-ink', { color: '#fafafa' });
    expect(editor.page().background).toBe('#102030');
    expect(colorOf(editor.page())).toEqual([night.colors.title, '#fafafa']);
    commands.renameStyle('theme-ink', 'Letters');
    commands.removeStyle('theme-accent4');
    expect(commands.theme()?.fonts).toEqual(night.fonts);
  });
  test('new shapes are drawn in it, with letters for a wall, and other pages as before', () => {
    const { editor, commands } = begun('blank');
    commands.add('rectangle', { x: 300, y: 300 });
    commands.add('text', { x: 700, y: 300 });
    const [shape, text] = places(editor.page());
    expect(shape?.look).toMatchObject({ fill: night.colors.accent1, stroke: undefined });
    expect(shape?.textLook).toMatchObject({ color: night.colors.paper, size: 20 });
    expect(text?.textLook).toMatchObject({ color: night.colors.ink, size: 20 });
    editor.addPage('Plan');
    commands.add('rectangle', { x: 300, y: 300 });
    expect(places(editor.page())[0]?.look.fill).toBe('#ffffff');
    expect(places(editor.page())[0]?.textLook.size).toBe(12);
  });
  test.each(['json', 'drawio'] as const)('%s keeps it', async (format) => {
    const { editor, commands } = begun('cover');
    const read = await readDiagram(writeDiagram(editor.diagram(), format));
    expect(read.styles).toEqual(editor.diagram().styles);
    expect(commands.theme()).toEqual(night);
  });
  test.each(Object.entries(THEMES))('what is written in “%s” can be read', (_, { colors }) => {
    const { paper, ink, title, accent1, accent2, accent3, accent4 } = colors;
    [ink, title, accent1, accent2, accent3, accent4].forEach((color) => {
      expect(contrast(paper, color)).toBeGreaterThanOrEqual(4.5);
    });
  });
});

/** As WCAG counts it. */
function contrast(a: string, b: string): number {
  const light = (color: string): number => {
    const [r = 0, g = 0, blue = 0] = [1, 3, 5].map((at) => {
      const part = Number.parseInt(color.slice(at, at + 2), 16) / 255;
      return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  };
  const [dark = 0, bright = 0] = [light(a), light(b)].toSorted((one, two) => one - two);
  return (bright + 0.05) / (dark + 0.05);
}
