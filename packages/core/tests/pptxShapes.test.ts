/** Shapes and texts in PowerPoint files: they stay something that can be edited there. */
import { describe, expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { newShape } from '../src/file/fresh';
import type { Diagram, Shape } from '../src/model';
import { thingId } from './ids';
import { box, deck, painter, PIXEL, px } from './pptxDeck';
import { called, every, expectSound, linesIn, only, opened, slideOf } from './pptxFile';

describe('shapes', () => {
  test('stand where they are, turned as they are', async () => {
    const slide = await slideOf(deck((layer) => [box(thingId('a'), layer, { rotation: 30 })]));
    const place = only(called(slide, 'a'), 'a:xfrm');
    expect(place.attrs['rot']).toBe(String(30 * 60_000));
    const [off, ext] = [only(place, 'a:off').attrs, only(place, 'a:ext').attrs];
    expect([off['x'], off['y'], ext['cx'], ext['cy']].map(px)).toEqual([100, 50, 200, 100]);
  });
  test.each([
    ['rectangle', 'rect'],
    ['ellipse', 'ellipse'],
    ['rhombus', 'diamond'],
  ])('%s is one that PowerPoint knows', async (shape, preset) => {
    const slide = await slideOf(deck((layer) => [box(thingId('a'), layer, { shape })]));
    expect(only(called(slide, 'a'), 'a:prstGeom').attrs['prst']).toBe(preset);
  });
  test('a round corner is as round as it was', async () => {
    const slide = await slideOf(
      deck((layer) => {
        const shape = box(thingId('a'), layer, { params: { arcSize: 20 } });
        return [{ ...shape, look: { ...shape.look, rounded: true } }];
      }),
    );
    expect(only(slide, 'a:gd').attrs['fmla']).toBe('val 20000');
  });
  test('any other form is a path that can be bent, with the text in it', async () => {
    const slide = await slideOf(
      deck((layer) => [box(thingId('a'), layer, { shape: 'hexagon', text: [{ text: 'Six' }] })]),
    );
    const shape = called(slide, 'a');
    expect(shape.name).toBe('p:sp');
    expect(every(shape, 'a:lnTo').length).toBeGreaterThan(4);
    expect(linesIn(shape)).toEqual(['Six']);
  });
  test('one of several parts is a group with its text on top', async () => {
    const slide = await slideOf(
      deck((layer) => [box(thingId('a'), layer, { shape: 'cylinder', text: [{ text: 'Stock' }] })]),
    );
    const group = only(slide, 'p:grpSp');
    const parts = every(group, 'p:sp');
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.map((part) => linesIn(part).join('')).at(-1)).toBe('Stock');
  });
  test('a text that is too wide for an ellipse is not broken by its form', async () => {
    const forms = await Promise.all(
      ['Hi', 'Rather a long text for that shape'].map(async (text) => {
        const slide = await slideOf(
          deck((layer) => [box(thingId('a'), layer, { shape: 'ellipse', text: [{ text }] })]),
        );
        return every(slide, 'a:prstGeom').length;
      }),
    );
    expect(forms).toEqual([1, 0]);
  });
  test('colors, gradients, dashes, shadows and what is seen through', async () => {
    const slide = await slideOf(
      deck((layer) => {
        const shape = box(thingId('a'), layer);
        const look = {
          ...shape.look,
          fill: '#ff000080',
          gradient: '#0f0',
          gradientTo: 'east',
          stroke: sure(Color, 'rgb(1, 2, 3)'),
          strokeWidth: 2,
          dash: [3, 1],
          opacity: 0.5,
          shadow: true,
        } as const;
        return [{ ...shape, look }];
      }),
    );
    const shape = called(slide, 'a');
    const stops = every(only(shape, 'a:gradFill'), 'a:srgbClr').map(({ attrs }) => attrs['val']);
    expect(stops).toEqual(['FF0000', '00FF00']);
    expect(every(only(shape, 'a:gradFill'), 'a:alpha')[0]?.attrs['val']).toBe('25098');
    const pen = only(shape, 'a:ln');
    expect(pen.attrs['w']).toBe('19050');
    expect(only(pen, 'a:srgbClr').attrs['val']).toBe('010203');
    expect(only(pen, 'a:ds').attrs).toEqual({ d: '300000', sp: '100000' });
    expect(every(shape, 'a:outerShdw')).toHaveLength(1);
  });
  test('an empty shape without a look is left out, and a hidden one too', async () => {
    const slide = await slideOf(
      deck((layer) => [
        {
          ...newShape('text', thingId(layer), { x: 0, y: 0, width: 50, height: 20 }),
          id: thingId('empty'),
        },
        box(thingId('hidden'), layer, { hidden: true }),
      ]),
    );
    expect(every(slide, 'p:sp')).toEqual([]);
  });
  test('a group stays one', async () => {
    const slide = await slideOf(
      deck((layer) => [
        box(thingId('g'), layer, { shape: 'group' }),
        box(thingId('a'), 'g', { box: { x: 0, y: 0, width: 50, height: 50 } }),
        box(thingId('b'), 'g', { box: { x: 60, y: 0, width: 50, height: 50 } }),
      ]),
    );
    const group = called(slide, 'g');
    expect(every(group, 'p:sp')).toHaveLength(2);
    // What lies in it is counted from the slide, as the group is
    expect(px(every(called(slide, 'b'), 'a:off')[0]?.attrs['x'])).toBe(160);
    expect(only(group, 'a:chOff').attrs).toEqual(every(group, 'a:off')[0]?.attrs ?? {});
  });
});

describe('texts', () => {
  const written = async (more: Partial<Shape>) =>
    called(await slideOf(deck((layer) => [box(thingId('a'), layer, more)])), 'a');
  test('pieces keep their looks', async () => {
    const shape = await written({
      text: [
        { text: 'plain ' },
        { text: 'bold', bold: true, color: '#aa0000', size: 32 },
        { text: '2', level: 'sup' },
        { text: '\nnext', underline: true, back: '#ffff00' },
      ],
    });
    expect(linesIn(shape)).toEqual(['plain bold2', 'next']);
    const looks = every(shape, 'a:rPr');
    expect(looks[1]?.attrs).toMatchObject({ sz: '2400', b: '1' });
    expect(looks[2]?.attrs['baseline']).toBe('30000');
    expect(looks[3]?.attrs['u']).toBe('sng');
    expect(only(only(shape, 'a:highlight'), 'a:srgbClr').attrs['val']).toBe('FFFF00');
  });
  test('lists are lists', async () => {
    const shape = await written({
      text: [
        { text: 'Tea\n', list: 'dot' },
        { text: 'green\n', list: 'number', depth: 1 },
        { text: 'end' },
      ],
    });
    const lines = every(shape, 'a:pPr');
    expect(only(lines[0] ?? shape, 'a:buChar').attrs['char']).toBe('•');
    expect(only(lines[1] ?? shape, 'a:buAutoNum').attrs['type']).toBe('alphaLcPeriod');
    expect(lines[1]?.attrs['lvl']).toBe('1');
    expect(every(lines[2] ?? shape, 'a:buNone')).toHaveLength(1);
    expect(Number(lines[1]?.attrs['marL'])).toBeGreaterThan(Number(lines[0]?.attrs['marL']));
  });
  test('the free room and the sides are kept', async () => {
    const { textLook } = box(thingId('a'), '');
    const shape = await written({
      text: [{ text: 'Hi' }],
      textLook: {
        ...textLook,
        align: 'right',
        valign: 'bottom',
        inset: { top: 1, right: 2, bottom: 3, left: 4 },
      },
    });
    const body = only(shape, 'a:bodyPr').attrs;
    expect(['tIns', 'rIns', 'bIns', 'lIns'].map((name) => px(body[name]))).toEqual([1, 2, 3, 4]);
    expect(body['anchor']).toBe('b');
    expect(only(shape, 'a:pPr').attrs['algn']).toBe('r');
  });
  test('one that is made smaller to have room is so there too', async () => {
    const { textLook } = box(thingId('a'), '');
    const text = [{ text: 'word '.repeat(100) }];
    const shape = await written({ text, textLook: { ...textLook, size: 40, long: 'shrink' } });
    expect(Number(only(shape, 'a:normAutofit').attrs['fontScale'])).toBeLessThan(60_000);
    const cut = await written({ text, textLook: { ...textLook, size: 40, long: 'cut' } });
    expect(only(cut, 'a:bodyPr').attrs['vertOverflow']).toBe('ellipsis');
    // All of the text is there, also what is not seen
    expect(linesIn(cut)).toEqual(['word '.repeat(100)]);
  });
  test('a line that only just has room gets some more', async () => {
    const { textLook } = box(thingId('a'), '');
    const text = [{ text: 'mmmmmmmmmm' }];
    const inset = { top: 0, right: 20, bottom: 0, left: 20 };
    const wide = 10 * 0.833 * 20;
    const shape = await written({
      text,
      box: { x: 0, y: 0, width: wide + 41, height: 40 },
      textLook: { ...textLook, size: 20, inset },
    });
    const { lIns, rIns } = only(shape, 'a:bodyPr').attrs;
    expect(px(lIns)).toBeLessThan(20);
    expect(lIns).toBe(rIns ?? '');
  });
});

describe('pictures', () => {
  const pictured = (more: Partial<Shape>): Diagram =>
    deck((layer) => {
      const shape = box(thingId('a'), layer, {
        shape: 'image',
        image: PIXEL(100, 100),
        ...more,
      });
      return [{ ...shape, look: { ...shape.look, fill: undefined, stroke: undefined } }];
    });
  const place = async (diagram: Diagram) => {
    const own = called(await slideOf(diagram), 'a');
    const { x, y } = only(own, 'a:off').attrs;
    const { cx, cy } = only(own, 'a:ext').attrs;
    return { at: [x, y, cx, cy].map(px), cut: every(own, 'a:srcRect')[0]?.attrs };
  };
  test('one that fits into its shape stands in the middle of it', async () => {
    expect(await place(pictured({}))).toEqual({ at: [150, 50, 100, 100], cut: undefined });
  });
  test('one that covers it is cut, and all of it is in the file', async () => {
    const { at, cut } = await place(pictured({ fit: 'cover' }));
    expect(at).toEqual([100, 50, 200, 100]);
    expect(cut).toEqual({ l: '0', t: '25000', r: '0', b: '25000' });
  });
  test('one that is cut by hand is cut there too', async () => {
    const crop = { top: 0, right: 0.5, bottom: 0, left: 0 };
    const { at, cut } = await place(pictured({ fit: 'stretch', crop }));
    expect(at).toEqual([100, 50, 200, 100]);
    expect(cut).toEqual({ l: '0', t: '0', r: '50000', b: '0' });
  });
  test('the same picture is in the file once', async () => {
    const image = PIXEL(10, 10);
    const file = await opened(
      deck((layer) => ['a', 'b'].map((id) => box(thingId(id), layer, { shape: 'image', image }))),
    );
    expect(await file.zip.read('ppt/media/image1.png')).toBeDefined();
    expect(await file.zip.read('ppt/media/image2.png')).toBeUndefined();
    await expectSound(file);
  });
  test('what PowerPoint cannot show is drawn, without the text of the shape', async () => {
    const { drawn, paint } = painter();
    const svg = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 1"/>')}`;
    const slide = await slideOf(pictured({ image: svg, text: [{ text: 'Hill' }] }), 1, {
      painter: paint,
    });
    expect(drawn).toHaveLength(1);
    expect(drawn[0]).not.toContain('Hill');
    expect(linesIn(slide)).toEqual(['Hill']);
  });
});
