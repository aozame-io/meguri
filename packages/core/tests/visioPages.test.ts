/** Files of Visio: groups, lines, and what belongs to a whole page or file. */
import { describe, expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { DiagramError } from '../src/file/error';
import { formatOf, readDiagram, writeDiagram } from '../src/file/open';
import { plain } from '../src/model';
import { thingId, thingIds } from './ids';
import {
  BOX,
  cell,
  cellsOf,
  CORNERS,
  geometry,
  pick,
  pickLine,
  shapeAt,
  text,
  thingsIn,
  visioOf,
  zipOf,
  type RowOf,
} from './visioSamples';

describe('groups', () => {
  const inner = shapeAt(2, [0.5, 0.5, 1, 1], BOX);
  const group = (more: string, inside: string): string =>
    shapeAt(1, [5, 5, 4, 2], `${more}<Shapes>${inside}</Shapes>`);

  test('hold their shapes, and have their own form behind and their text in front', async () => {
    const things = await thingsIn({ shapes: group(`${BOX}${text('Team')}`, inner) });
    expect(things.map(({ id }) => id)).toEqual(thingIds('layer', 'v1', 'v1-form', 'v2', 'v1-text'));
    expect(pick(things, 'v1').shape).toBe('group');
    expect(pick(things, 'v2')).toMatchObject({
      parent: 'v1',
      box: { x: 0, y: 100, width: 100, height: 100 },
    });
    expect(plain(pick(things, 'v1-text').text)).toBe('Team');
  });

  test('mirror what lies in them', async () => {
    const things = await thingsIn({
      shapes: group(cell('FlipX', 1), `${inner}${shapeAt(3, [2, 1, 1, 1], BOX)}`),
    });
    expect(pick(things, 'v2')).toMatchObject({ box: { x: 300, y: 100 }, flipX: true });
  });

  test('around nothing but their form are that form', async () => {
    const whole = shapeAt(2, [2, 1, 4, 2], `${cell('FillForegnd', 5)}${BOX}`);
    const things = await thingsIn({ shapes: group(text('Start'), whole) });
    expect(things).toHaveLength(2);
    expect(pick(things, 'v1')).toMatchObject({
      shape: 'rectangle',
      look: { fill: '#ffff00' },
      text: [{ text: 'Start' }],
    });
  });

  test('have what is in their master, without what was taken away', async () => {
    const master = shapeAt(
      1,
      [2, 1, 4, 2],
      `<Shapes>${inner}${shapeAt(3, [2, 1, 1, 1], BOX)}</Shapes>`,
    );
    const at = cellsOf({ PinX: 5, PinY: 5 });
    const whole = `<Shape ID='10' Master='1'>${at}</Shape>`;
    const part = `<Shape ID='20' Master='1'>${at}<Shapes><Shape ID='21' MasterShape='3'/><Shape Del='1' ID='9' MasterShape='2'/></Shapes></Shape>`;
    const things = await thingsIn({ masters: { 1: master }, shapes: `${whole}${part}` });
    expect(things.map(({ id }) => id)).toEqual(
      thingIds('layer', 'v10', 'v10.2', 'v10.3', 'v20', 'v21'),
    );
  });
});

describe('lines', () => {
  const boxes = `${shapeAt(1, [2, 8, 2, 1], BOX)}${shapeAt(2, [7, 5, 2, 1], BOX)}`;
  /** From one place on the page to another, through the points in between. */
  const connector = (points: readonly (readonly [number, number])[], more = ''): string => {
    const [[x1, y1], [x2, y2]] = [points[0] ?? [0, 0], points.at(-1) ?? [0, 0]];
    const place = cellsOf({
      PinX: (x1 + x2) / 2,
      PinY: (y1 + y2) / 2,
      Width: x2 - x1,
      Height: y2 - y1,
      LocPinX: (x2 - x1) / 2,
      LocPinY: (y2 - y1) / 2,
      BeginX: x1,
      BeginY: y1,
      EndX: x2,
      EndY: y2,
    });
    const rows = points.map(([x, y], i): RowOf => [
      i === 0 ? 'MoveTo' : 'LineTo',
      { X: x - x1, Y: y - y1 },
    ]);
    return `<Shape ID='9' Type='Shape'>${place}${more}${geometry(rows, cell('NoFill', 1))}</Shape>`;
  };
  const joined = (to = 'Connections.X1'): string =>
    `<Connect FromSheet='9' FromCell='BeginX' ToSheet='1' ToCell='${to}'/><Connect FromSheet='9' FromCell='EndX' ToSheet='2' ToCell='${to}'/>`;

  test('stay fastened to their shapes, with right angles where they had them', async () => {
    const shapes = `${boxes}${connector(
      [
        [3, 8],
        [7, 8],
        [7, 5.5],
      ],
      cellsOf({ EndArrow: 13, EndArrowSize: 3 }),
    )}`;
    const line = pickLine(await thingsIn({ shapes, connects: joined() }), 'v9');
    expect(line).toMatchObject({
      from: { thing: 'v1', at: { x: 1, y: 0.5 } },
      to: { thing: 'v2', at: { x: 0.5, y: 0 } },
      route: 'orthogonal',
      via: [{ x: 700, y: 200 }],
      start: { head: 'none' },
      end: { head: 'block', filled: true, size: 8 },
    });
  });

  test('to a whole shape end at the side that suits', async () => {
    const shapes = `${boxes}${connector([
      [3, 7.7],
      [6, 5.3],
    ])}`;
    const line = pickLine(await thingsIn({ shapes, connects: joined('PinX') }), 'v9');
    expect(line).toMatchObject({
      route: 'straight',
      via: [],
      from: { thing: 'v1' },
      to: { thing: 'v2' },
    });
    expect(line.from.at).toBeUndefined();
  });

  test('that would go another way here are drawn from point to point', async () => {
    const shapes = `${boxes}${connector([
      [3, 8],
      [0.5, 8],
      [0.5, 5],
      [6, 5],
    ])}`;
    const line = pickLine(await thingsIn({ shapes, connects: joined() }), 'v9');
    expect(line.route).toBe('straight');
    expect(line.via).toHaveLength(2);
  });

  test('to nothing keep their place, also within a group', async () => {
    const group = shapeAt(
      1,
      [5, 5, 4, 4],
      `<Shapes>${connector([
        [0, 4],
        [4, 0],
      ])}${shapeAt(2, [1, 1, 1, 1], BOX)}</Shapes>`,
    );
    const line = pickLine(await thingsIn({ shapes: group }), 'v9');
    expect(line).toMatchObject({
      parent: 'v1',
      from: { point: { x: 0, y: 0 } },
      to: { point: { x: 400, y: 400 } },
    });
  });
});

const color = (name: string, value: string): string =>
  `<a:${name}><a:srgbClr val="${value}"/></a:${name}>`;
const THEME = `<a:theme xmlns:a="a" xmlns:vt="v"><a:themeElements><a:clrScheme name="x">${color('dk1', '000000')}${color('lt1', 'FFFFFF')}${color('accent1', '4080C0')}
  <a:extLst><vt:variationClrSchemeLst><vt:variationClrScheme><vt:varColor1><a:srgbClr val="FF0000"/></vt:varColor1></vt:variationClrScheme>
  <vt:variationClrScheme><vt:varColor1><a:srgbClr val="00FF00"/></vt:varColor1></vt:variationClrScheme></vt:variationClrSchemeLst></a:extLst></a:clrScheme>
  <a:fmtScheme><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"><a:tint val="50000"/></a:schemeClr></a:solidFill>
  <a:gradFill><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"/></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="50000"/></a:schemeClr></a:gs></a:gsLst></a:gradFill></a:fillStyleLst>
  <a:lnStyleLst><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"><a:shade val="50000"/></a:schemeClr></a:solidFill></a:ln></a:lnStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

test('what is themed has the colors of the theme, in the variant of the page', async () => {
  const themed = cellsOf({ FillForegnd: 'Themed', LineColor: 'Themed', LineWeight: 'Themed' });
  const quick = (fill: number, way: number): string =>
    cellsOf({
      QuickStyleFillColor: fill,
      QuickStyleLineColor: fill,
      QuickStyleFillMatrix: way,
      QuickStyleLineMatrix: 1,
    });
  const shapes = `${shapeAt(1, [2, 5, 2, 1], `${themed}${quick(2, 1)}${BOX}`)}${shapeAt(2, [6, 5, 2, 1], `${themed}${quick(100, 2)}${BOX}`)}`;
  const things = await thingsIn({ theme: THEME, shapes, sheet: cell('VariationColorIndex', 1) });
  expect(pick(things, 'v1').look).toMatchObject({ fill: '#a0c0e0', stroke: '#204060' });
  expect(pick(things, 'v1').look.strokeWidth).toBeCloseTo(1.39, 2);
  expect(pick(things, 'v2').look).toMatchObject({ fill: '#00ff00', gradient: '#008000' });
});

test('a background lies behind each page that has it, and is no page itself', async () => {
  const diagram = await readDiagram(
    visioOf({
      attrs: `BackPage='1'`,
      shapes: shapeAt(1, [5, 5, 1, 1], BOX),
      more: [[`Name='Back' Background='1'`, shapeAt(1, [5, 9, 8, 1], BOX)]],
    }),
  );
  expect(diagram.pages.map(({ name }) => name)).toEqual(['First']);
  expect(diagram.pages[0]?.things.map(({ id, locked }) => [id, locked])).toEqual([
    [thingId('back-1'), true],
    [thingId('back-1-1'), false],
    [thingId('layer'), false],
    [thingId('v1'), false],
  ]);
});

test('pictures come along, and for one that no browser shows there is a frame', async () => {
  const picture = (id: number, rel: string): string =>
    shapeAt(
      id,
      [id * 3, 5, 2, 1],
      `<ForeignData ForeignType='Bitmap'><Rel r:id='${rel}'/></ForeignData>`,
      `Type='Foreign'`,
    );
  const things = await thingsIn({
    packed: false,
    shapes: `${picture(1, 'a')}${picture(2, 'b')}`,
    files: {
      'visio/pages/_rels/page1.xml.rels': `<Relationships><Relationship Id='a' Type='x/image' Target='../media/image1.png'/><Relationship Id='b' Type='x/image' Target='/visio/media/image2.emf'/></Relationships>`,
      'visio/media/image1.png': Uint8Array.of(1, 2, 3),
      'visio/media/image2.emf': Uint8Array.of(1),
    },
  });
  expect(pick(things, 'v1')).toMatchObject({ shape: 'image', image: 'data:image/png;base64,AQID' });
  expect(pick(things, 'v2')).toMatchObject({
    shape: 'rectangle',
    image: undefined,
    look: { dash: [3, 3] },
  });
});

test('the drawing is one of our own form, and is the same after it was saved', async () => {
  const diagram = await readDiagram(
    visioOf({ shapes: shapeAt(1, [5, 5, 2, 1], `${geometry(CORNERS.slice(0, 3))}${text('A')}`) }),
  );
  expect(formatOf(diagram)).toBe('json');
  const again = await readDiagram(writeDiagram(diagram));
  expect(drawSvg(again, { page: 0 })).toBe(drawSvg(diagram, { page: 0 }));
});

describe('a file that is none', () => {
  const whole = zipOf({ 'a.txt': 'a'.repeat(100) });
  test.each([
    ['another archive', whole],
    ['a cut one', whole.slice(0, 60)],
    ['one that points out of itself', whole.with(whole.length - 3, 0xff)],
  ])('is refused: %s', async (_, bytes) => {
    const refused: unknown = await readDiagram(new Blob([new Uint8Array(bytes)])).catch(
      (error: unknown) => error,
    );
    expect(refused).toBeInstanceOf(DiagramError);
  });

  test('so is one whose parts are damaged', async () => {
    const refused: unknown = await readDiagram(visioOf({ shapes: '<Shape' })).catch(
      (error: unknown) => error,
    );
    expect(refused).toBeInstanceOf(DiagramError);
  });
});
