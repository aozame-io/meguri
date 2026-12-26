import { expect, test } from 'bun:test';

import { plain, type Shape } from '../src/model';
import {
  shapeAt,
  slideWith,
  solid,
  sp,
  words,
  type DeckParts,
  type SlideParts,
} from './deckSamples';

const BOX = [10, 20, 200, 100] as const;
async function textOf(text: string, body?: string, more?: DeckParts & SlideParts): Promise<Shape> {
  const page = await slideWith(
    sp(2, { box: BOX, text, ...(body === undefined ? {} : { body }) }),
    more,
  );
  return shapeAt(page, 's2');
}

test('a text says its size, font, color and signs', async () => {
  const { textLook, text, shape, box } = await textOf(
    `<a:p><a:pPr algn="r"/><a:r><a:rPr sz="2400" b="1" i="1" u="sng" strike="sngStrike" spc="300">${solid('AA5500')}<a:latin typeface="Courier New"/></a:rPr><a:t>Hello</a:t></a:r></a:p>`,
    '<a:bodyPr anchor="ctr" lIns="95250" tIns="0" rIns="19050" bIns="28575" wrap="none"/>',
  );
  expect(shape).toBe('text');
  expect(box).toEqual({ x: 10, y: 20, width: 200, height: 100 });
  expect(text).toEqual([{ text: 'Hello' }]);
  expect(textLook).toMatchObject({
    size: 32,
    family: 'Courier New',
    color: '#aa5500',
    bold: true,
    italic: true,
    underline: true,
    strike: true,
    letterSpacing: 4,
    align: 'right',
    valign: 'middle',
    wraps: false,
    inset: { left: 10, top: 0, right: 2, bottom: 3 },
  });
});
test('what a text says nothing of is as the format has it', async () => {
  const { textLook } = await textOf('<a:p><a:r><a:t>Hello</a:t></a:r></a:p>');
  expect(textLook).toMatchObject({
    size: 24,
    family: 'Verdana',
    color: '#000000',
    bold: false,
    align: 'left',
    valign: 'top',
    wraps: true,
    lineHeight: 1.2,
    inset: { left: 9.6, top: 4.8, right: 9.6, bottom: 4.8 },
  });
});
test('parts of a text that look different are runs of their own', async () => {
  const { text, textLook } = await textOf(
    `<a:p>${[
      '<a:rPr sz="1800"/><a:t>one </a:t>',
      `<a:rPr sz="1800" b="1">${solid('FF0000')}</a:rPr><a:t>two</a:t>`,
      '<a:rPr sz="1800" baseline="30000"/><a:t>3</a:t>',
      '<a:rPr sz="1800" baseline="-25000"/><a:t>4</a:t>',
      '<a:rPr sz="900"><a:highlight><a:srgbClr val="FFFF00"/></a:highlight></a:rPr><a:t>5</a:t>',
    ]
      .map((run) => `<a:r>${run}</a:r>`)
      .join('')}</a:p>`,
  );
  expect(textLook.size).toBe(24);
  expect(text).toEqual([
    { text: 'one ' },
    { text: 'two', bold: true, color: '#ff0000' },
    { text: '3', level: 'sup' },
    { text: '4', level: 'sub' },
    { text: '5', size: 12, back: '#ffff00' },
  ]);
});
test('paragraphs and line breaks are lines, and empty ones stay', async () => {
  const { text } = await textOf(
    `${words('one')}<a:p/><a:p><a:r><a:t>two</a:t></a:r><a:br/><a:r><a:t>three</a:t></a:r></a:p>`,
  );
  expect(plain(text)).toBe('one\n\ntwo\nthree');
});
test('a vertical tab and a break of the line in a run are breaks, and fields are texts', async () => {
  const { text } = await textOf(
    '<a:p><a:r><a:t>a&#10;b</a:t></a:r><a:fld type="slidenum"><a:t>7</a:t></a:fld></a:p>',
  );
  expect(plain(text)).toBe('a\nb7');
});
test('lists have points or numbers, and go in by their level', async () => {
  const point = '<a:buChar char="•"/>';
  const { text } = await textOf(
    [
      words('dot', '', `<a:pPr>${point}</a:pPr>`),
      words('deeper', '', `<a:pPr lvl="1">${point}</a:pPr>`),
      words('number', '', '<a:pPr><a:buAutoNum type="arabicPeriod"/></a:pPr>'),
      words('none', '', '<a:pPr><a:buNone/></a:pPr>'),
    ].join(''),
  );
  const lines = text.map(({ text: one, list, depth }) => [one.trim(), list, depth]);
  expect(lines.filter(([one]) => one !== '')).toEqual([
    ['dot', 'dot', undefined],
    ['deeper', 'dot', 1],
    ['number', 'number', undefined],
    ['none', undefined, undefined],
  ]);
});
test('a break in a point of a list goes on without a point', async () => {
  const { text } = await textOf(
    '<a:p><a:pPr><a:buChar char="•"/></a:pPr><a:r><a:t>a</a:t></a:r><a:br/><a:r><a:t>b</a:t></a:r></a:p>',
  );
  expect(text.find((run) => run.text.includes('b'))?.list).toBeUndefined();
  expect(plain(text)).toBe('a\nb');
});
test('paragraphs keep how they are laid, and the room between them', async () => {
  const { text, textLook } = await textOf(
    [
      words(
        'one',
        'sz="2000"',
        '<a:pPr algn="ctr"><a:lnSpc><a:spcPct val="150000"/></a:lnSpc><a:spcAft><a:spcPts val="600"/></a:spcAft></a:pPr>',
      ),
      words('two', 'sz="2000"', '<a:pPr algn="r"/>'),
    ].join(''),
  );
  expect(textLook).toMatchObject({ align: 'center', lineHeight: 1.8, paragraphGap: 8 });
  expect(text.at(-1)).toEqual({ text: 'two', align: 'right' });
});
test('a height of lines in points is one for the size of the letters', async () => {
  const { textLook } = await textOf(
    words('one', 'sz="1200"', '<a:pPr><a:lnSpc><a:spcPts val="2400"/></a:lnSpc></a:pPr>'),
  );
  expect(textLook.lineHeight).toBe(2);
});
test('capitals, justified and vertical texts, and those that shrink', async () => {
  const { textLook } = await textOf(
    words('loud', 'cap="all"', '<a:pPr algn="just"/>'),
    '<a:bodyPr vert="vert270"><a:normAutofit fontScale="90000"/></a:bodyPr>',
  );
  expect(textLook).toMatchObject({
    letterCase: 'upper',
    justified: true,
    sideways: true,
    long: 'shrink',
  });
});

const PLACE = '<p:ph type="body" idx="1"/>';
const levels = (name: string, ...looks: string[]): string =>
  `<${name}>${looks.map((look, i) => `<a:lvl${String(i + 1)}pPr>${look}</a:lvl${String(i + 1)}pPr>`).join('')}</${name}>`;
const size = (points: number, more = ''): string =>
  `<a:defRPr sz="${String(points * 100)}">${more}</a:defRPr>`;
/** A slide with a place for a text, which the layout and the master know too. */
const placed = (text: string, parts: { slide?: string; layout?: string } = {}) =>
  slideWith(sp(2, { place: PLACE, text, body: `<a:bodyPr/>${parts.slide ?? ''}` }), {
    layout: {
      things: sp(5, {
        place: PLACE,
        box: [50, 60, 300, 200],
        text: words('Click to add'),
        body: `<a:bodyPr anchor="b"/>${parts.layout ?? ''}`,
      }),
    },
    master: {
      things: sp(6, {
        place: '<p:ph type="body" idx="7"/>',
        box: [1, 1, 10, 10],
        body: '<a:bodyPr anchor="ctr" lIns="0"/>',
        text: words('Master'),
      }),
      styles: levels(
        'p:bodyStyle',
        `<a:buChar char="•"/>${size(30, solid('accent1'))}`,
        `<a:buChar char="–"/>${size(21)}`,
      ),
    },
  });

test('a place takes where it stands from the layout, and its look from the master', async () => {
  const page = await placed(words('Said'));
  const shape = shapeAt(page, 's2');
  expect(shape.box).toEqual({ x: 50, y: 60, width: 300, height: 200 });
  expect(shape.slot).toBe('body');
  // The layout says how it is laid, and the master what the layout leaves open
  expect(shape.textLook).toMatchObject({ size: 40, color: '#cc0000', valign: 'bottom' });
  expect(shape.textLook.inset.left).toBe(0);
  expect(shape.text[0]?.list).toBe('dot');
  expect(page.things.some(({ id }) => id.startsWith('l') && id !== 'layer')).toBe(false);
});
test('the nearest one counts: the letters, the shape, the layout and then the master', async () => {
  const layout = levels('a:lstStyle', size(24));
  const own = levels('a:lstStyle', size(18));
  const sizeOf = async (...asked: Parameters<typeof placed>): Promise<number> =>
    shapeAt(await placed(...asked), 's2').textLook.size;
  expect(await sizeOf(words('x'), { layout })).toBe(32);
  expect(await sizeOf(words('x'), { layout, slide: own })).toBe(24);
  expect(await sizeOf(words('x', 'sz="900"'), { layout, slide: own })).toBe(12);
});
test('each level has its own look', async () => {
  const page = await placed(`${words('one')}${words('two', '', '<a:pPr lvl="1"/>')}`);
  const two = shapeAt(page, 's2').text.find(({ text }) => text === 'two');
  expect(two).toMatchObject({ size: 28, depth: 1, list: 'dot' });
});
test('an empty place stays as one to write in', async () => {
  const shape = shapeAt(await placed('<a:p/>'), 's2');
  expect(shape).toMatchObject({ shape: 'text', slot: 'body', text: [] });
  expect(shape.textLook.size).toBe(40);
});
test('titles have the look of titles, whichever kind they are', async () => {
  const page = await slideWith(
    sp(2, { place: '<p:ph type="ctrTitle"/>', box: BOX, text: words('T') }),
    { master: { styles: levels('p:titleStyle', size(33, '<a:latin typeface="+mj-lt"/>')) } },
  );
  const { slot, textLook } = shapeAt(page, 's2');
  expect(slot).toBe('title');
  expect(textLook).toMatchObject({ size: 44, family: 'Georgia' });
});
test('texts beside the places go by what the file has for all', async () => {
  const usual = levels('p:defaultTextStyle', size(15));
  const { textLook } = await textOf(words('x'), undefined, { usual });
  expect(textLook.size).toBe(20);
});
test('the theme of a shape gives the color of its letters', async () => {
  const page = await slideWith(
    sp(2, {
      box: BOX,
      text: words('x'),
      style: '<p:style><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style>',
    }),
  );
  expect(shapeAt(page, 's2').textLook.color).toBe('#ffffff');
});
