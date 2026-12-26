import { describe, expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { newDiagram, type Shape } from '../src/model';
import { emu, preset, shapeAt, slideWith, solid, sp, words } from './deckSamples';

const BOX = [0, 0, 200, 100] as const;
const formOf = async (form: string, text?: string): Promise<Shape> =>
  shapeAt(
    await slideWith(
      sp(2, { box: BOX, form, look: solid('FF0000'), ...(text === undefined ? {} : { text }) }),
    ),
    's2',
  );
/** The corners of a shape whose points can be moved, from 0 to 1, as they are laid in its box. */
const cornersOf = ({ way }: Shape) =>
  way?.knots.map(({ at }) => [at.x, at.y].map((part) => Math.round(part * 1000) / 1000));

test('forms that this editor has too are those', async () => {
  const pairs = {
    rect: 'rectangle',
    ellipse: 'ellipse',
    diamond: 'rhombus',
    can: 'cylinder',
    cloud: 'cloud',
    flowChartDecision: 'rhombus',
    flowChartDocument: 'document',
  };
  const found = await Promise.all(Object.keys(pairs).map((name) => formOf(preset(name))));
  expect(found.map(({ shape }) => shape)).toEqual(Object.values(pairs));
});
test('round corners are as round as the file says', async () => {
  expect(await formOf(preset('roundRect'))).toMatchObject({
    shape: 'rectangle',
    look: { rounded: true },
    params: { arcSize: 16.667 },
  });
  expect(await formOf(preset('roundRect', { adj: 50_000 }))).toMatchObject({
    params: { arcSize: 50 },
  });
  expect(await formOf(preset('roundRect', { adj: 0 }))).toMatchObject({ look: { rounded: false } });
});

describe('forms with corners', () => {
  test('have those corners, which can be moved', async () => {
    expect(cornersOf(await formOf(preset('triangle')))).toEqual([
      [0.5, 0],
      [1, 1],
      [0, 1],
    ]);
    expect(cornersOf(await formOf(preset('rtTriangle')))).toEqual([
      [0, 0],
      [1, 1],
      [0, 1],
    ]);
  });
  test('bend by what was pulled at their handles', async () => {
    const [top] = cornersOf(await formOf(preset('triangle', { adj: 25_000 }))) ?? [];
    expect(top).toEqual([0.25, 0]);
    // Half of the shorter side, of 100, is a quarter of the width
    const arrow = cornersOf(await formOf(preset('rightArrow', { adj1: 50_000, adj2: 50_000 })));
    expect(arrow).toHaveLength(7);
    expect(arrow).toContainEqual([1, 0.5]);
    expect(arrow).toContainEqual([0.75, 0]);
    expect(arrow).toContainEqual([0, 0.25]);
  });
  test('have as many as their names say', async () => {
    const counts = {
      pentagon: 5,
      hexagon: 6,
      heptagon: 7,
      octagon: 8,
      decagon: 10,
      dodecagon: 12,
      star4: 8,
      star5: 10,
      star8: 16,
      star12: 24,
    };
    const found = await Promise.all(Object.keys(counts).map((name) => formOf(preset(name))));
    expect(found.map((shape) => cornersOf(shape)?.length)).toEqual(Object.values(counts));
  });
});

/** All names that the format has for forms that people draw with. */
const NAMES =
  'accentCallout1 actionButtonHome arc bentArrow bentUpArrow bevel blockArc borderCallout1 bracePair bracketPair callout1 can chartPlus chevron chord circularArrow cloud cloudCallout corner cornerTabs cube curvedDownArrow curvedRightArrow decagon diagStripe diamond dodecagon donut doubleWave downArrow downArrowCallout ellipse ellipseRibbon flowChartAlternateProcess flowChartCollate flowChartConnector flowChartDecision flowChartDelay flowChartDisplay flowChartDocument flowChartExtract flowChartInputOutput flowChartInternalStorage flowChartMagneticDisk flowChartManualInput flowChartManualOperation flowChartMerge flowChartMultidocument flowChartOffpageConnector flowChartOnlineStorage flowChartOr flowChartPreparation flowChartProcess flowChartPunchedCard flowChartPunchedTape flowChartSort flowChartSummingJunction flowChartTerminator foldedCorner frame funnel gear6 halfFrame heart heptagon hexagon homePlate horizontalScroll irregularSeal1 leftArrow leftBrace leftBracket leftRightArrow lightningBolt mathDivide mathEqual mathMinus mathMultiply mathNotEqual mathPlus moon noSmoking notchedRightArrow octagon parallelogram pentagon pie plaque plus quadArrow rect ribbon rightArrow rightBrace rightBracket round1Rect round2DiagRect round2SameRect roundRect rtTriangle smileyFace snip1Rect snip2DiagRect snipRoundRect star10 star12 star16 star24 star32 star4 star5 star6 star7 star8 stripedRightArrow sun swooshArrow teardrop trapezoid triangle upArrow upDownArrow uturnArrow verticalScroll wave wedgeEllipseCallout wedgeRectCallout wedgeRoundRectCallout nobodyKnowsThis'.split(
    ' ',
  );
test('every form is drawn, with sound numbers, whatever was pulled at it and however thin it is', async () => {
  const bends = [{}, { adj: 0, adj1: 0, adj2: 0 }, { adj: 90_000, adj1: -90_000, adj2: 900_000 }];
  const sizes = [BOX, [0, 0, 0, 80], [0, 0, 0.5, 300]] as const;
  const cases = sizes.flatMap((box) => bends.map((bend) => ({ box, bend })));
  const drawn = await Promise.all(
    cases.map(async ({ box, bend }) => {
      const things = NAMES.map((name, i) =>
        sp(i + 2, { box, form: preset(name, bend), look: solid('FF0000'), text: words('x') }),
      ).join('');
      const page = await slideWith(things);
      return { count: page.things.length, svg: drawSvg({ ...newDiagram(), pages: [page] }) };
    }),
  );
  drawn.forEach(({ count, svg }) => {
    expect(count).toBe(NAMES.length + 1);
    expect(svg).not.toMatch(/NaN|Infinity|undefined/u);
  });
});

describe('forms that were drawn by hand', () => {
  const point = (x: number | string, y: number | string): string =>
    `<a:pt x="${String(x)}" y="${String(y)}"/>`;
  const own = (path: string, guides = '', more = ''): string =>
    `<a:custGeom><a:avLst/><a:gdLst>${guides}</a:gdLst>${more}<a:pathLst>${path}</a:pathLst></a:custGeom>`;
  test('are pulled from their grid to the size of the shape', async () => {
    const shape = await formOf(
      own(
        `<a:path w="10" h="10"><a:moveTo>${point(0, 0)}</a:moveTo><a:lnTo>${point(10, 5)}</a:lnTo><a:lnTo>${point(0, 10)}</a:lnTo><a:close/></a:path>`,
      ),
    );
    expect(cornersOf(shape)).toEqual([
      [0, 0],
      [1, 0.5],
      [0, 1],
    ]);
  });
  test('may work out their points', async () => {
    const guides =
      '<a:gd name="a" fmla="*/ w 1 4"/><a:gd name="b" fmla="+- r 0 ss"/><a:gd name="c" fmla="?: 0 a b"/>';
    const shape = await formOf(
      own(
        `<a:path><a:moveTo>${point('a', 't')}</a:moveTo><a:lnTo>${point('c', 't')}</a:lnTo><a:lnTo>${point('r', 'b')}</a:lnTo><a:lnTo>${point('l', 'b')}</a:lnTo><a:close/></a:path>`,
        guides,
      ),
    );
    expect(cornersOf(shape)).toEqual([
      [0.25, 0],
      [0.5, 0],
      [1, 1],
      [0, 1],
    ]);
  });
  test('may have arcs: a whole one is an ellipse', async () => {
    const [w, h] = [emu(100), emu(50)];
    const shape = await formOf(
      own(
        `<a:path><a:moveTo>${point('l', 'vc')}</a:moveTo><a:arcTo wR="${w}" hR="${h}" stAng="10800000" swAng="21600000"/><a:close/></a:path>`,
      ),
    );
    expect(shape.shape).toBe('ellipse');
  });
  test('may be a line only', async () => {
    const shape = await formOf(
      own(
        `<a:path w="4" h="4" fill="none"><a:moveTo>${point(0, 0)}</a:moveTo><a:cubicBezTo>${point(1, 4)}${point(3, 4)}${point(4, 0)}</a:cubicBezTo></a:path>`,
      ),
    );
    expect(shape.look.fill).toBeUndefined();
  });
  test('without a path are boxes', async () => {
    expect(await formOf(own(''))).toMatchObject({ shape: 'rectangle' });
  });
  test('say where their text goes', async () => {
    const { textLook } = shapeAt(
      await slideWith(
        sp(2, {
          box: BOX,
          form: own(
            `<a:path w="1" h="1"><a:moveTo>${point(0, 0)}</a:moveTo><a:lnTo>${point(1, 0)}</a:lnTo><a:lnTo>${point(0, 1)}</a:lnTo><a:close/></a:path>`,
            '<a:gd name="m" fmla="*/ w 1 2"/>',
            '<a:rect l="m" t="t" r="r" b="b"/>',
          ),
          text: words('x'),
          body: '<a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0"/>',
        }),
      ),
      's2',
    );
    expect(textLook.inset).toEqual({ left: 100, top: 0, right: 0, bottom: 0 });
  });
});
