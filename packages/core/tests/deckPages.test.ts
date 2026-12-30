import { describe, expect, test } from 'bun:test';

import { StyleId, sure } from '../src/brands';
import { drawSvg } from '../src/draw/svg';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Page } from '../src/model';
import { themeOf } from '../src/theme';
import {
  connector,
  deckFiles,
  deckOf,
  group,
  pic,
  preset,
  readFiles,
  shapeAt,
  slideWith,
  solid,
  sp,
  words,
} from './deckSamples';
import { PIXEL } from './pptxDeck';
import { zipOf } from './visioSamples';

const BOX = [10, 20, 200, 100] as const;
const bytesOf = (address: string): Uint8Array =>
  Uint8Array.fromBase64(address.slice(address.indexOf(',') + 1));
const PNG = PIXEL(40, 20);
const backOf = (page: Page): string[] => {
  const back = page.things.find(({ id }) => id === 'back');
  return back === undefined
    ? []
    : page.things.filter(({ parent }) => parent === 'back').map(({ id }) => id);
};

test('each slide is a page, in the order of the file, with the size of the slides', async () => {
  const diagram = await deckOf({
    slides: ['one', 'two', 'three'].map((said) => ({
      things: sp(2, { box: BOX, text: words(said) }),
    })),
    size: [720, 540],
  });
  expect(diagram.format).toBe('json');
  expect(diagram.pages.map(({ slide }) => slide)).toEqual(
    Array.from({ length: 3 }, () => ({ width: 720, height: 540 })),
  );
  expect(diagram.pages.map((page) => shapeAt(page, 's2').text[0]?.text)).toEqual([
    'one',
    'two',
    'three',
  ]);
  expect(new Set(diagram.pages.map(({ id }) => id)).size).toBe(3);
});
test('a file without slides is one empty slide', async () => {
  const { pages } = await deckOf({ slides: [] });
  expect(pages).toHaveLength(1);
  expect(pages[0]?.slide).toEqual({ width: 960, height: 540 });
});
test('the theme is kept as one that can be changed', async () => {
  const diagram = await deckOf({
    slides: [{ things: sp(2, { box: BOX, form: preset('rect'), look: solid('accent2') }) }],
    colors: { accent2: '00C0A0' },
  });
  expect(themeOf(diagram.styles)).toMatchObject({
    colors: { paper: '#ffffff', ink: '#111111', accent1: '#cc0000', accent2: '#00c0a0' },
    fonts: { title: 'Georgia', body: 'Verdana' },
  });
  const [page] = diagram.pages;
  expect(page && shapeAt(page, 's2').styled?.fill).toBe(sure(StyleId, 'theme-accent2'));
});

describe('what lies behind a slide', () => {
  const master = {
    things: sp(3, { box: [0, 0, 960, 20], form: preset('rect'), look: solid('accent1') }),
  };
  const layout = {
    things: sp(4, { box: [0, 500, 960, 40], form: preset('rect'), look: solid('accent2') }),
  };
  test('is in a locked layer below all else, the master first', async () => {
    const page = await slideWith(sp(2, { box: BOX, text: words('x') }), { master, layout });
    expect(backOf(page)).toEqual(['m3', 'l4']);
    expect(page.things[0]).toMatchObject({ id: 'back', kind: 'layer', locked: true });
  });
  test('can be left out by the layout and by the slide', async () => {
    const without = 'showMasterSp="0"';
    expect(backOf(await slideWith('', { master, layout: { ...layout, attrs: without } }))).toEqual([
      'l4',
    ]);
    expect(backOf(await slideWith('', { master, layout, attrs: without }))).toEqual([]);
  });
  test('places for texts are not drawn', async () => {
    const place = '<p:ph type="ftr" idx="11"/>';
    const page = await slideWith('', {
      layout: { things: sp(4, { place, box: BOX, text: words('Footer') }) },
    });
    expect(backOf(page)).toEqual([]);
  });
});

describe('the paper', () => {
  const plain = (color: string): string => `<p:bg><p:bgPr>${solid(color)}</p:bgPr></p:bg>`;
  test('is that of the slide, else that of the layout, else that of the master', async () => {
    const paperOf = async (more: Parameters<typeof slideWith>[1]) => {
      const { background } = await slideWith('', more);
      return background;
    };
    const master = { paper: plain('111111') };
    const layout = { paper: plain('222222') };
    expect(await paperOf({ master })).toBe('#111111');
    expect(await paperOf({ master, layout })).toBe('#222222');
    expect(await paperOf({ master, layout, paper: plain('333333') })).toBe('#333333');
    expect(await paperOf({})).toBe('#ffffff');
  });
  test('may be one of the theme', async () => {
    const page = await slideWith('', {
      paper: '<p:bg><p:bgRef idx="1001"><a:schemeClr val="bg2"/></p:bgRef></p:bg>',
    });
    expect(page.background).toBe('#eeeedd');
  });
  test('with more than one color is a shape below all others', async () => {
    const page = await slideWith('', {
      paper: `<p:bg><p:bgPr><a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="FF0000"/></a:gs><a:gs pos="100000"><a:srgbClr val="0000FF"/></a:gs></a:gsLst><a:lin ang="5400000"/></a:gradFill></p:bgPr></p:bg>`,
    });
    expect(backOf(page)).toEqual(['paper']);
    expect(shapeAt(page, 'paper')).toMatchObject({
      box: { x: 0, y: 0, width: 960, height: 540 },
      look: { fill: '#ff0000', gradient: '#0000ff', gradientTo: 'south' },
    });
  });
  test('may be a picture', async () => {
    const page = await slideWith('', {
      paper: '<p:bg><p:bgPr><a:blipFill><a:blip r:embed="p"/></a:blipFill></p:bgPr></p:bg>',
      leads: { p: ['image', '../media/a.png'] },
      files: { 'ppt/media/a.png': bytesOf(PNG) },
    });
    expect(shapeAt(page, 'paper')).toMatchObject({ shape: 'image', image: PNG });
  });
});
test('a slide can turn the colors of its theme around', async () => {
  const map =
    'bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2" accent1="accent3" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"';
  const page = await slideWith(
    sp(2, { box: BOX, form: preset('rect'), look: solid('accent1'), text: words('x') }),
    { after: `<p:clrMapOvr><a:overrideClrMapping ${map}/></p:clrMapOvr>` },
  );
  expect(shapeAt(page, 's2').look.fill).toBe('#0000bb');
});

test('what the speaker wrote is kept, line by line', async () => {
  const notes = (place: string, text: string): string => sp(3, { place, text });
  const page = await slideWith('', {
    leads: { n: ['notesSlide', '../notesSlides/n.xml'] },
    files: {
      'ppt/notesSlides/n.xml': `<p:notes xmlns:a="a" xmlns:p="p"><p:cSld><p:spTree>${notes(
        '<p:ph type="sldNum"/>',
        words('4'),
      )}${notes(
        '<p:ph type="body" idx="1"/>',
        `${words('Say hello')}<a:p><a:r><a:t>Wait</a:t></a:r><a:br/><a:r><a:t>Go on</a:t></a:r></a:p>`,
      )}</p:spTree></p:cSld></p:notes>`,
    },
  });
  expect(page.notes).toBe('Say hello\nWait\nGo on');
});
describe('links', () => {
  const click = (id: string): string => `<a:hlinkClick r:id="${id}"/>`;
  test('lead to addresses and to other slides', async () => {
    const page = await slideWith(
      `${sp(2, { box: BOX, form: preset('rect'), link: click('w') })}${sp(3, { box: BOX, form: preset('rect'), link: click('s') })}`,
      {
        slides: [{}],
        leads: { w: ['hyperlink', 'https://example.com/a', true], s: ['slide', 'slide2.xml'] },
      },
    );
    expect(shapeAt(page, 's2').link).toBe('https://example.com/a');
    expect(shapeAt(page, 's3').link).toContain('slide-257');
  });
  test('that run something are left out', async () => {
    const page = await slideWith(sp(2, { box: BOX, form: preset('rect'), link: click('w') }), {
      leads: { w: ['hyperlink', 'file:///etc/hosts', true] },
    });
    expect(shapeAt(page, 's2').link).toBeUndefined();
  });
  test('in a text are those of the whole shape, and look like links', async () => {
    const page = await slideWith(
      sp(2, {
        box: BOX,
        text: `<a:p><a:r><a:t>see </a:t></a:r><a:r><a:rPr>${click('w')}</a:rPr><a:t>here</a:t></a:r></a:p>`,
      }),
      { leads: { w: ['hyperlink', 'https://example.com/', true] } },
    );
    const { link, text } = shapeAt(page, 's2');
    expect(link).toBe('https://example.com/');
    expect(text).toEqual([{ text: 'see ' }, { text: 'here', underline: true, color: '#0563c1' }]);
  });
});
describe('names', () => {
  const aboutOf = async (about: string) =>
    shapeAt(await slideWith(sp(2, { box: BOX, form: preset('rect'), about })), 's2');
  const nameOf = async (about: string) => {
    const { name } = await aboutOf(about);
    return name;
  };
  test('that somebody gave are kept, and those that were made are not', async () => {
    expect(await nameOf('name="Rectangle 4"')).toBeUndefined();
    expect(await nameOf('name="四角形 4"')).toBeUndefined();
    expect(await nameOf('name="Sales box"')).toBe('Sales box');
  });
  test('come with a description, and with whether it is seen', async () => {
    expect(await aboutOf('name="x" descr="What it is" hidden="1"')).toMatchObject({
      tooltip: 'What it is',
      hidden: true,
    });
  });
});

describe('a file that is not as it should be', () => {
  const without = (...names: string[]) => {
    const files = deckFiles({ slides: [{ things: sp(2, { box: BOX, text: words('x') }) }, {}] });
    return Object.fromEntries(Object.entries(files).filter(([name]) => !names.includes(name)));
  };
  test('without a slide that it names has the others', async () => {
    const { pages } = await readFiles(without('ppt/slides/slide2.xml'));
    expect(pages).toHaveLength(1);
  });
  test('without anything behind its slides is read all the same', async () => {
    const { pages } = await readFiles(
      without(
        'ppt/slideMasters/slideMaster1.xml',
        'ppt/theme/theme1.xml',
        'ppt/slideLayouts/slideLayout1.xml',
      ),
    );
    expect(pages[0] && shapeAt(pages[0], 's2').text).toEqual([{ text: 'x' }]);
  });
  test('says so when a slide is broken off', () =>
    expect(
      readFiles({ ...without(), 'ppt/slides/slide1.xml': '<p:sld><p:cSld>' }),
    ).rejects.toMatchObject({ name: 'DiagramError' }));
  test('says so when it is no archive of slides', () =>
    expect(readFiles({ 'a.txt': 'hello' })).rejects.toMatchObject({ name: 'DiagramError' }));
  test('says so when it is cut off', () => {
    const whole = zipOf(deckFiles({}));
    return expect(readDiagram(new Blob([whole.slice(0, -200)]))).rejects.toMatchObject({
      name: 'DiagramError',
    });
  });
  test('keeps two things apart that have one number', async () => {
    const page = await slideWith(
      `${sp(2, { box: BOX, text: words('a') })}${sp(2, { box: BOX, text: words('b') })}`,
    );
    const ids = page.things.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(3);
  });
});
test('is packed or not', async () => {
  const { pages } = await readFiles(deckFiles({ slides: [{}, {}] }), false);
  expect(pages).toHaveLength(2);
});
test('what was read can be drawn, and kept in a file of ours', async () => {
  const things = [
    sp(2, { box: BOX, form: preset('star5'), look: solid('accent1'), text: words('Star') }),
    group(
      3,
      [300, 0, 200, 100],
      [0, 0, 100, 50],
      sp(4, { box: [0, 0, 50, 50], form: preset('ellipse') }),
    ),
    connector(5, [0, 200, 100, 0]),
    pic(6, [0, 300, 40, 20], '<a:blip r:embed="p"/>'),
  ].join('');
  const diagram = await deckOf({
    slides: [{ things, leads: { p: ['image', '../media/a.png'] } }],
    files: { 'ppt/media/a.png': bytesOf(PNG) },
  });
  const again = await readDiagram(writeDiagram(diagram));
  expect(again.pages[0]?.things).toEqual(diagram.pages[0]?.things ?? []);
  expect(drawSvg(diagram)).toContain('Star');
});
