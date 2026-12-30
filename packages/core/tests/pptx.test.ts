/** PowerPoint files as a whole: what is in them, their layouts, their theme and their notes. */
import { describe, expect, test } from 'bun:test';

import { assert, property, integer, nat, string } from 'fast-check';

import { type Color, PageId, StyleId, sure } from '../src/brands';
import { newSlide, SLIDE_LAYOUTS } from '../src/editor/slides';
import { dressed } from '../src/editor/theming';
import { newShape } from '../src/file/fresh';
import { newDiagram, newPage, type Diagram, type Shape, type Thing } from '../src/model';
import { SLIDE_SIZES, type Slide } from '../src/slide';
import { THEMES } from '../src/theme';
import { thingId } from './ids';
import { box, deck, forest, painter, px } from './pptxDeck';
import { called, every, expectSound, linesIn, only, opened, slideOf } from './pptxFile';

describe('the file', () => {
  test('has all that it names, for each layout, with notes and with links', async () => {
    const pages = SLIDE_LAYOUTS.map((layout) => ({
      ...newSlide(layout, SLIDE_SIZES.wide, layout),
      notes: layout === 'cover' ? 'Say hello\n\nand wait' : undefined,
    }));
    const file = await opened({ ...newDiagram(), pages });
    await expectSound(file);
    const slides = every(await file.xml('ppt/presentation.xml'), 'p:sldId');
    expect(slides).toHaveLength(SLIDE_LAYOUTS.length);
    const notes = await file.xml('ppt/notesSlides/notesSlide1.xml');
    expect(linesIn(notes)).toEqual(['Say hello', '', 'and wait']);
  });
  test('a diagram that a slide shows is only on that slide', async () => {
    const plan = { ...newPage('Plan'), id: sure(PageId, 'plan') };
    const talk = newSlide('Talk', SLIDE_SIZES.wide, 'blank');
    const parent = talk.things[0]?.id ?? thingId('layer');
    const picture = newShape('image', parent, { x: 0, y: 0, width: 90, height: 60 });
    const shown = { ...picture, shows: plan.id, image: 'data:image/png;base64,iVBORw0KGgo=' };
    const page = { ...talk, things: [...talk.things, shown] };
    const file = await opened(
      { ...newDiagram(), pages: [page, plan] },
      { painter: painter().paint },
    );
    expect(every(await file.xml('ppt/presentation.xml'), 'p:sldId')).toHaveLength(1);
  });
  test('says nothing of notes where there are none', async () => {
    const { zip } = await opened(deck(() => []));
    expect(await zip.read('ppt/notesMasters/notesMaster1.xml')).toBeUndefined();
  });
  test.each([
    [SLIDE_SIZES.wide, 12_192_000, 6_858_000],
    [SLIDE_SIZES.standard, 9_144_000, 6_858_000],
    // As large as the format allows
    [{ width: 10_000, height: 5000 }, 51_206_400, 25_603_200],
  ] satisfies [Slide, number, number][])('slides of %p', async (slide, cx, cy) => {
    const file = await opened({ ...newDiagram(), pages: [newSlide('One', slide, 'content')] });
    const size = only(await file.xml('ppt/presentation.xml'), 'p:sldSz');
    expect(size.attrs).toEqual({ cx: String(cx), cy: String(cy) });
  });
  test('the same drawing makes the same file', async () => {
    const diagram = deck((layer) => [box(thingId('a'), layer, { text: [{ text: 'One' }] })]);
    const [one, two] = await Promise.all(
      [1, 2].map(async () => {
        const { zip } = await opened(diagram);
        return zip.read('ppt/slides/slide1.xml');
      }),
    );
    expect(one).toEqual(two);
  });
  test('any text and any place make a file that can be read', async () => {
    const numbers = integer({ min: -2000, max: 2000 });
    await assert(
      property(
        string({ unit: 'grapheme' }),
        numbers,
        numbers,
        nat(500),
        integer({ min: 0, max: 359 }),
        async (text, x, y, width, rotation) => {
          const place = { x, y, width, height: 40 };
          const slide = await slideOf(
            deck((layer) => [box(thingId('a'), layer, { box: place, rotation, text: [{ text }] })]),
          );
          // A text of blanks only is one too
          const written = text.replaceAll(/[^\P{Cc}\t\n\r]/gu, '');
          expect(linesIn(slide).join('\n')).toBe(written);
        },
      ),
      {
        numRuns: 60,
        examples: [
          [' ', 0, 0, 0, 0],
          ['\u{A0}', 0, 0, 100, 0],
          ['!', 0, 0, 0, 0],
        ],
      },
    );
  });
});

describe('layouts', () => {
  test('are called and prompted in the language of the reader', async () => {
    const layouts = {
      cover: '表紙',
      section: '区切り',
      content: '本文',
      columns: '2 列',
      title: '見出しだけ',
      statement: 'ひとこと',
      blank: '白紙',
    };
    const prompts = { title: '見出しを入力', subtitle: '小見出しを入力', body: '本文を入力' };
    const file = await opened(
      deck(() => []),
      { names: { layouts, prompts } },
    );
    const cover = await file.xml('ppt/slideLayouts/slideLayout1.xml');
    expect(only(cover, 'p:cSld').attrs['name']).toBe('表紙');
    expect(linesIn(cover)).toEqual(['見出しを入力', '小見出しを入力']);
  });
  test.each(SLIDE_LAYOUTS)('a slide “%s” belongs to its own', async (layout) => {
    const file = await opened({
      ...newDiagram(),
      pages: [newSlide('One', SLIDE_SIZES.wide, layout)],
    });
    const relations = await file.relations('ppt/slides/slide1.xml');
    const target = [...relations.values()].find(({ kind }) => kind === 'slideLayout')?.target;
    expect(target).toEndWith(`slideLayout${String(SLIDE_LAYOUTS.indexOf(layout) + 1)}.xml`);
    // Each place on the slide is one of the layout
    const [slide, own] = await Promise.all([
      file.xml('ppt/slides/slide1.xml'),
      file.xml(`ppt/${(target ?? '').slice(3)}`),
    ]);
    const holders = [slide, own].map((one) => every(one, 'p:ph').map(({ attrs }) => attrs));
    expect(holders[0]).toEqual(holders[1] ?? []);
  });
  test('a text without a place in the layout is still there', async () => {
    const page = newSlide('One', SLIDE_SIZES.wide, 'title');
    const title = page.things.find((thing) => thing.kind === 'shape');
    if (title === undefined) throw new Error('no title');
    const more: Thing = {
      ...title,
      id: thingId('more'),
      name: 'more',
      text: [{ text: 'More' }],
    };
    const things = [...page.things, more];
    const slide = await slideOf({ ...newDiagram(), pages: [{ ...page, things }] });
    expect(every(slide, 'p:sp')).toHaveLength(2);
    expect(every(slide, 'p:ph')).toHaveLength(1);
  });
});

describe('the theme', () => {
  const page = dressed(newSlide('One', SLIDE_SIZES.wide, 'content'), forest);
  test('has the colors and fonts of the drawing', async () => {
    const file = await opened({ ...newDiagram(), styles: forest, pages: [page] });
    const theme = await file.xml('ppt/theme/theme1.xml');
    const color = (name: string) =>
      `#${only(only(theme, name), 'a:srgbClr').attrs['val'] ?? ''}`.toLowerCase();
    expect(color('a:lt1')).toBe(THEMES.forest.colors.paper);
    expect(color('a:accent2')).toBe(THEMES.forest.colors.accent2);
    expect(every(only(theme, 'a:majorFont'), 'a:latin')[0]?.attrs['typeface']).toBe('Georgia');
  });
  test('what goes by it follows it there too, and what was changed by hand does not', async () => {
    const { accent1, paper } = THEMES.forest.colors;
    const layer = page.things[0]?.id ?? '';
    const filled = (id: string, fill: Color): Shape => {
      const shape = box(thingId(id), layer, { styled: { fill: sure(StyleId, 'theme-accent1') } });
      return { ...shape, look: { ...shape.look, fill } };
    };
    const things = [...page.things, filled('own', accent1), filled('other', '#123456')];
    const slide = await slideOf({ ...newDiagram(), styles: forest, pages: [{ ...page, things }] });
    const paint = (name: string) => every(called(slide, name), 'a:solidFill')[0];
    expect(every(paint('own') ?? slide, 'a:schemeClr')[0]?.attrs['val']).toBe('accent1');
    expect(every(paint('other') ?? slide, 'a:srgbClr')[0]?.attrs['val']).toBe('123456');
    // The paper is that of the master, and so is not said again
    expect(page.background).toBe(paper);
    expect(every(slide, 'p:bg')).toEqual([]);
  });
  test('a cover has the first color of the shapes behind it', async () => {
    const cover = dressed(newSlide('One', SLIDE_SIZES.wide, 'cover'), forest);
    const slide = await slideOf({ ...newDiagram(), styles: forest, pages: [cover] });
    expect(only(only(slide, 'p:bg'), 'a:schemeClr').attrs['val']).toBe('accent1');
  });
});

describe('what only a picture can show', () => {
  const formulas = () => ({ width: 1000, up: 500, down: 100, marks: [] });
  test('a formula is one, and its shape stays a shape', async () => {
    const { drawn, paint } = painter();
    const text = [{ text: String.raw`\(x\)` }];
    const diagram = deck((layer) => [box(thingId('a'), layer, { text })], { math: true });
    const slide = await slideOf(diagram, 1, { formulas, painter: paint });
    expect(drawn).toHaveLength(1);
    expect(every(slide, 'p:pic')).toHaveLength(1);
    expect(every(slide, 'a:prstGeom').map(({ attrs }) => attrs['prst'])).toContain('rect');
  });
  test('without formulas on the page, the signs are only a text', async () => {
    const text = [{ text: String.raw`\(x\)` }];
    const slide = await slideOf(
      deck((layer) => [box(thingId('a'), layer, { text })]),
      1,
      { formulas },
    );
    expect(linesIn(slide)).toEqual([String.raw`\(x\)`]);
  });
  test('a frame is one only while it cuts something off', async () => {
    const framed = (x: number): Diagram =>
      deck((layer) => [
        box(thingId('f'), layer, { clips: true, container: true }),
        box(thingId('a'), 'f', { box: { x, y: 10, width: 50, height: 50 } }),
      ]);
    const { drawn, paint } = painter();
    const inside = await slideOf(framed(10), 1, { painter: paint });
    expect(every(inside, 'p:sp')).toHaveLength(2);
    expect(drawn).toEqual([]);
    const outside = await slideOf(framed(180), 1, { painter: paint });
    expect(every(outside, 'p:sp')).toEqual([]);
    expect(every(outside, 'p:pic')).toHaveLength(1);
  });
});

describe('a page that is no slide', () => {
  const page = (width: number): Diagram => {
    const large = box(thingId('a'), '', {
      box: { x: 1000, y: 1000, width, height: 100 },
      text: [{ text: 'One' }],
      textLook: { ...box(thingId('a'), '').textLook, size: 40 },
    });
    return deck((layer) => [{ ...large, parent: thingId(layer) }], { slide: undefined });
  };
  test('is put in the middle of one', async () => {
    const at = only(called(await slideOf(page(300)), 'a'), 'a:xfrm');
    const [x, width] = [only(at, 'a:off').attrs['x'], only(at, 'a:ext').attrs['cx']].map(px);
    expect((x ?? 0) + (width ?? 0) / 2).toBeCloseTo(640, 0);
    // Small drawings are made larger, but not without end
    expect(width).toBeCloseTo(600, 0);
  });
  test('a large one gets smaller, with its letters and lines', async () => {
    const shape = called(await slideOf(page(12_000)), 'a');
    expect(px(only(shape, 'a:ext').attrs['cx'])).toBeCloseTo(1200, 0);
    expect(only(shape, 'a:rPr').attrs['sz']).toBe('300');
    expect(Number(only(shape, 'a:ln').attrs['w'])).toBeLessThan(9525);
  });
});
