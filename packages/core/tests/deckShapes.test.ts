import { describe, expect, test } from 'bun:test';

import {
  frame,
  group,
  pic,
  preset,
  shapeAt,
  slideWith,
  solid,
  sp,
  words,
  type ShapeParts,
} from './deckSamples';
import { thingIds } from './ids';
import { PIXEL } from './pptxDeck';

const BOX = [10, 20, 200, 100] as const;
const PNG = PIXEL(40, 20);
const FILES = {
  leads: {
    p: ['image', '../media/a.png'],
    e: ['image', '../media/b.emf'],
  },
  files: {
    'ppt/media/a.png': Uint8Array.fromBase64(PNG.slice(PNG.indexOf(',') + 1)),
    'ppt/media/b.emf': new Uint8Array([1, 0, 0, 0]),
  },
} as const;
const shapeOf = async (parts: ShapeParts) =>
  shapeAt(await slideWith(sp(2, { box: BOX, form: preset('rect'), ...parts }), FILES), 's2');
const fillOf = async (fill: string) => {
  const { look } = await shapeOf({ look: fill });
  return look.fill;
};

describe('colors', () => {
  test('are said in many ways', async () => {
    const colorOf = (color: string) => fillOf(`<a:solidFill>${color}</a:solidFill>`);
    expect(await colorOf('<a:srgbClr val="12AB9f"/>')).toBe('#12ab9f');
    expect(await colorOf('<a:schemeClr val="accent3"/>')).toBe('#0000bb');
    expect(await colorOf('<a:schemeClr val="tx1"/>')).toBe('#111111');
    expect(await colorOf('<a:schemeClr val="dk2"/>')).toBe('#222244');
    expect(await colorOf('<a:sysClr val="windowText" lastClr="010203"/>')).toBe('#010203');
    expect(await colorOf('<a:sysClr val="window"/>')).toBe('#ffffff');
    expect(await colorOf('<a:prstClr val="red"/>')).toBe('#ff0000');
    expect(await colorOf('<a:scrgbClr r="100000" g="0" b="100000"/>')).toBe('#ff00ff');
    expect(await colorOf('<a:hslClr hue="7200000" sat="100000" lum="50000"/>')).toBe('#00ff00');
  });
  test('can be changed: lighter, darker, and seen through', async () => {
    expect(await fillOf(solid('accent1', '<a:lumMod val="50000"/>'))).toBe('#660000');
    expect(await fillOf(solid('000000', '<a:lumMod val="50000"/><a:lumOff val="50000"/>'))).toBe(
      '#808080',
    );
    expect(await fillOf(solid('808080', '<a:shade val="100000"/>'))).toBe('#808080');
    expect(await fillOf(solid('000000', '<a:tint val="0"/>'))).toBe('#ffffff');
    expect(await fillOf(solid('FF0000', '<a:gray/>'))).toBe('#808080');
    const shape = await shapeOf({ look: solid('FF0000', '<a:alpha val="40000"/>') });
    expect(shape.look).toMatchObject({ fill: '#ff0000', fade: { fill: 0.4 } });
  });
  test('of the theme are styles, as long as nothing was done to them', async () => {
    expect(await shapeOf({ look: solid('accent1') })).toMatchObject({
      styled: { fill: 'theme-accent1' },
    });
    const dark = await shapeOf({ look: solid('accent1', '<a:lumMod val="50000"/>') });
    expect(dark.styled).toBeUndefined();
  });
  test('that nobody knows are left out', async () => {
    expect(await fillOf('<a:solidFill><a:srgbClr val="nonsense"/></a:solidFill>')).toBeUndefined();
    expect(await fillOf('<a:solidFill><a:schemeClr val="accent9"/></a:solidFill>')).toBeUndefined();
  });
});

describe('fills', () => {
  const stop = (at: number, color: string, more = ''): string =>
    `<a:gs pos="${String(at * 1000)}"><a:srgbClr val="${color}">${more}</a:srgbClr></a:gs>`;
  const gradient = (stops: string, way: string): string =>
    `<a:gradFill><a:gsLst>${stops}</a:gsLst>${way}</a:gradFill>`;
  test('from one color to another', async () => {
    const two = stop(0, 'FF0000') + stop(100, '00FF00');
    const { look } = await shapeOf({ look: gradient(two, '<a:lin ang="0"/>') });
    expect(look).toMatchObject({ fill: '#ff0000', gradient: '#00ff00', gradientTo: 'east' });
    const round = await shapeOf({ look: gradient(two, '<a:path path="circle"/>') });
    expect(round.look.gradientTo).toBe('radial');
  });
  test('over more colors, at any angle', async () => {
    const three =
      stop(100, '0000FF') + stop(0, 'FF0000') + stop(30, '00FF00', '<a:alpha val="50000"/>');
    const { look } = await shapeOf({ look: gradient(three, '<a:lin ang="2700000"/>') });
    expect(look.paints).toEqual([
      {
        as: 'linear',
        angle: 135,
        stops: [
          { at: 0, color: '#ff0000' },
          { at: 0.3, color: '#00ff00', opacity: 0.5 },
          { at: 1, color: '#0000ff' },
        ],
      },
    ]);
  });
  test('with a pattern are the color behind it', async () => {
    const color = (name: string, value: string): string =>
      `<a:${name}><a:srgbClr val="${value}"/></a:${name}>`;
    expect(
      await fillOf(
        `<a:pattFill prst="pct5">${color('fgClr', '000000')}${color('bgClr', 'ABCDEF')}</a:pattFill>`,
      ),
    ).toBe('#abcdef');
  });
  test('with a picture', async () => {
    const blip = '<a:blipFill><a:blip r:embed="p"/><a:stretch/></a:blipFill>';
    expect(await shapeOf({ look: blip })).toMatchObject({ shape: 'image', image: PNG });
    const round = await shapeOf({ form: preset('ellipse'), look: blip });
    expect(round).toMatchObject({ shape: 'ellipse', image: PNG });
  });
  test('may be none, over that of the theme', async () => {
    const style =
      '<p:style><a:lnRef idx="2"><a:schemeClr val="accent2"/></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="0"/><a:fontRef idx="minor"/></p:style>';
    expect(await shapeOf({ style })).toMatchObject({
      look: { fill: '#cc0000', stroke: '#00aa00', strokeWidth: 3 },
    });
    const none = await shapeOf({ style, look: '<a:noFill/><a:ln><a:noFill/></a:ln>' });
    expect([none.look.fill, none.look.stroke]).toEqual([undefined, undefined]);
    // The second fill of the theme does something to the color that it is given
    const second = await shapeOf({ style: style.replace('fillRef idx="1"', 'fillRef idx="2"') });
    expect(second.look.fill).toBe('#660000');
  });
  test('may be that of the group', async () => {
    const inner = sp(3, { box: [0, 0, 10, 10], form: preset('rect'), look: '<a:grpFill/>' });
    const page = await slideWith(group(2, BOX, BOX, inner, solid('123456')));
    expect(shapeAt(page, 's3').look.fill).toBe('#123456');
  });
});

test('lines of shapes: their color, width and dashes', async () => {
  const { look } = await shapeOf({
    look: `<a:noFill/><a:ln w="38100">${solid('FF0000', '<a:alpha val="25000"/>')}<a:prstDash val="dash"/></a:ln>`,
  });
  expect(look).toMatchObject({
    fill: undefined,
    stroke: '#ff0000',
    strokeWidth: 4,
    dash: [4, 3],
    fade: { stroke: 0.25 },
  });
  const own = await shapeOf({
    look: `<a:ln w="9525">${solid('FF0000')}<a:custDash><a:ds d="500000" sp="200000"/></a:custDash></a:ln>`,
  });
  expect(own.look.dash).toEqual([5, 2]);
});
test('a shadow falls as far and to the side that the file says', async () => {
  const { look } = await shapeOf({
    look: `${solid('FFFFFF')}<a:effectLst><a:outerShdw blurRad="38100" dist="95250" dir="5400000"><a:srgbClr val="000000"><a:alpha val="40000"/></a:srgbClr></a:outerShdw></a:effectLst>`,
  });
  expect(look.shadow).toBe(true);
  expect(look.shade).toEqual({ color: '#000000', opacity: 0.4, x: 0, y: 10, blur: 4 });
});

describe('where a shape stands', () => {
  test('turned and mirrored', async () => {
    expect(await shapeOf({ turn: 'rot="2700000" flipH="1"' })).toMatchObject({
      box: { x: 10, y: 20, width: 200, height: 100 },
      rotation: 45,
      flipX: true,
      flipY: false,
    });
    expect(await shapeOf({ turn: 'rot="-5400000"' })).toMatchObject({ rotation: 270 });
  });
  test('in a group with a grid of its own', async () => {
    const inner = sp(3, { box: [150, 100, 50, 50], form: preset('rect') });
    const page = await slideWith(group(2, [10, 20, 200, 50], [100, 100, 100, 100], inner));
    expect(shapeAt(page, 's2').box).toEqual({ x: 10, y: 20, width: 200, height: 50 });
    expect(shapeAt(page, 's3')).toMatchObject({
      parent: 's2',
      box: { x: 100, y: 0, width: 100, height: 25 },
    });
  });
  test('on its side in a group that is wider than its grid', async () => {
    const inner = sp(3, { box: [0, 25, 100, 50], form: preset('rect'), turn: 'rot="5400000"' });
    const page = await slideWith(group(2, [0, 0, 200, 100], [0, 0, 100, 100], inner));
    // As it is seen it is 50 wide and 100 high, and the group makes it twice as wide
    expect(shapeAt(page, 's3')).toMatchObject({
      rotation: 90,
      box: { x: 50, y: 0, width: 100, height: 100 },
    });
  });
  test('in a group that is mirrored', async () => {
    const inner = sp(3, {
      box: [0, 0, 20, 100],
      form: preset('rtTriangle'),
      turn: 'rot="1800000"',
    });
    const page = await slideWith(
      group(2, [0, 0, 100, 100], [0, 0, 100, 100], inner, '', 'flipH="1"'),
    );
    expect(shapeAt(page, 's3')).toMatchObject({
      box: { x: 80, y: 0, width: 20, height: 100 },
      flipX: true,
      rotation: 330,
    });
  });
  test('in groups within groups', async () => {
    const inner = group(
      3,
      [0, 0, 50, 50],
      [0, 0, 10, 10],
      sp(4, { box: [5, 5, 5, 5], form: preset('rect') }),
    );
    const page = await slideWith(group(2, [100, 100, 100, 100], [0, 0, 50, 50], inner));
    expect(shapeAt(page, 's3')).toMatchObject({ parent: 's2', box: { width: 100, height: 100 } });
    expect(shapeAt(page, 's4').box).toEqual({ x: 50, y: 50, width: 50, height: 50 });
  });
});

describe('pictures', () => {
  test('with the part of them that is seen', async () => {
    const page = await slideWith(
      pic(
        2,
        BOX,
        '<a:blip r:embed="p"><a:alphaModFix amt="50000"/></a:blip><a:srcRect l="10000" b="25000"/>',
      ),
      FILES,
    );
    expect(shapeAt(page, 's2')).toMatchObject({
      shape: 'image',
      image: PNG,
      fit: 'stretch',
      crop: { left: 0.1, top: 0, right: 0, bottom: 0.25 },
      look: { opacity: 0.5 },
    });
  });
  test('that a browser does not show leave a frame', async () => {
    const page = await slideWith(pic(2, BOX, '<a:blip r:embed="e"/>'), FILES);
    const { shape, look, image } = shapeAt(page, 's2');
    expect([shape, image]).toEqual(['rectangle', undefined]);
    expect(look.stroke).toBeDefined();
    expect(look.dash.length).toBeGreaterThan(0);
  });
  test('of embedded files stand for them', async () => {
    const data = `<p:oleObj>${pic(9, BOX, '<a:blip r:embed="p"/>')}</p:oleObj>`;
    const page = await slideWith(frame(2, BOX, data), FILES);
    expect(shapeAt(page, 's2').image).toBe(PNG);
  });
});
test('what is of an unknown kind leaves a frame, so that nothing is lost without a sign', async () => {
  const page = await slideWith(frame(2, BOX, '<x:model3d xmlns:x="x"/>'));
  expect(shapeAt(page, 's2').look.stroke).toBeDefined();
});
test('of two ways to say a thing the one that everybody knows is taken', async () => {
  const page = await slideWith(
    `<mc:AlternateContent><mc:Choice Requires="p99">${sp(2, { box: BOX, text: words('new') })}</mc:Choice><mc:Fallback>${sp(3, { box: BOX, text: words('old') })}</mc:Fallback></mc:AlternateContent>`,
  );
  expect(page.things.filter(({ kind }) => kind === 'shape').map(({ id }) => id)).toEqual(
    thingIds('s3'),
  );
});
test('a list that PowerPoint drew as shapes comes as those shapes', async () => {
  const drawing = `<dsp:drawing xmlns:dsp="d" xmlns:a="a"><dsp:spTree><dsp:sp><dsp:nvSpPr><dsp:cNvPr id="0" name=""/></dsp:nvSpPr><dsp:spPr><a:xfrm><a:off x="95250" y="0"/><a:ext cx="952500" cy="476250"/></a:xfrm>${preset(
    'roundRect',
  )}${solid('ABCDEF')}</dsp:spPr><dsp:txBody><a:bodyPr/>${words('Step')}</dsp:txBody></dsp:sp></dsp:spTree></dsp:drawing>`;
  const page = await slideWith(
    frame(2, BOX, '<dgm:relIds xmlns:dgm="d" r:dm="d" r:lo="x" r:qs="x" r:cs="x"/>'),
    {
      leads: {
        d: ['diagramData', '../diagrams/data1.xml'],
        w: ['diagramDrawing', '../diagrams/drawing1.xml'],
      },
      files: {
        'ppt/diagrams/data1.xml':
          '<dgm:dataModel xmlns:dgm="d"><dgm:extLst><a:ext xmlns:a="a"><dsp:dataModelExt xmlns:dsp="d" relId="w"/></a:ext></dgm:extLst></dgm:dataModel>',
        'ppt/diagrams/drawing1.xml': drawing,
      },
    },
  );
  const step = page.things.at(-1);
  expect(shapeAt(page, 's2')).toMatchObject({ shape: 'group' });
  expect(step).toMatchObject({
    parent: 's2',
    box: { x: 10, y: 0, width: 100, height: 50 },
    look: { fill: '#abcdef', rounded: true },
    text: [{ text: 'Step' }],
  });
});
