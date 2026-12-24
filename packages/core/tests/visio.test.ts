/** Files of Visio: what becomes of their shapes. */
import { describe, expect, test } from 'bun:test';

import { formOf } from '../src/shapes/forms';
import { flattened } from '../src/shapes/path';
import {
  BOX,
  cell,
  cellsOf,
  geometry,
  pick,
  shapeAt,
  text,
  thingsIn,
  type RowOf,
} from './visioSamples';

describe('shapes', () => {
  test('stand where they stood, with their text and colors', async () => {
    const look = cellsOf({
      FillForegnd: '#FF8800',
      LineColor: 4,
      LineWeight: 0.02,
      LinePattern: 2,
    });
    const things = await thingsIn({
      shapes: shapeAt(1, [2, 7, 2, 1], `${look}${BOX}${text('One &amp; two')}`),
    });
    expect(pick(things, 'v1')).toMatchObject({
      shape: 'rectangle',
      box: { x: 100, y: 250, width: 200, height: 100 },
      look: { fill: '#ff8800', stroke: '#0000ff', strokeWidth: 2, dash: [6, 3] },
      text: [{ text: 'One & two' }],
    });
  });

  test('are turned the other way around, as Visio counts upwards', async () => {
    const things = await thingsIn({
      shapes: shapeAt(1, [5, 5, 2, 1], `${cell('Angle', Math.PI / 6)}${cell('FlipX', 1)}${BOX}`),
    });
    expect(pick(things, 'v1')).toMatchObject({ rotation: 330, flipX: true, flipY: false });
  });

  test('of a drawing with a scale have the size that they have on the paper', async () => {
    const things = await thingsIn({
      sheet: cellsOf({ PageScale: 1, DrawingScale: 10, PageWidth: 100, PageHeight: 100 }),
      shapes: shapeAt(1, [20, 80, 20, 10], BOX),
    });
    expect(pick(things, 'v1').box).toEqual({ x: 100, y: 150, width: 200, height: 100 });
  });

  const ELLIPSE: RowOf = ['Ellipse', { X: 1, Y: 0.5, A: 2, B: 0.5, C: 1, D: 1 }];
  const DIAMOND: readonly RowOf[] = [
    ['MoveTo', { X: 0, Y: 0.5 }],
    ['LineTo', { X: 1, Y: 1 }],
    ['LineTo', { X: 2, Y: 0.5 }],
    ['LineTo', { X: 1, Y: 0 }],
    ['LineTo', { X: 0, Y: 0.5 }],
  ];
  const r = 0.25;
  const bow = r * (1 - Math.SQRT1_2);
  const SOFT: readonly RowOf[] = [
    ['MoveTo', { X: r, Y: 0 }],
    ['LineTo', { X: 2 - r, Y: 0 }],
    ['ArcTo', { X: 2, Y: r, A: bow }],
    ['LineTo', { X: 2, Y: 1 - r }],
    ['ArcTo', { X: 2 - r, Y: 1, A: bow }],
    ['LineTo', { X: r, Y: 1 }],
    ['ArcTo', { X: 0, Y: 1 - r, A: bow }],
    ['LineTo', { X: 0, Y: r }],
    ['ArcTo', { X: r, Y: 0, A: bow }],
  ];
  test.each([
    ['ellipse', [ELLIPSE], {}],
    ['rhombus', DIAMOND, {}],
    ['rectangle', SOFT, { arcSize: 25 }],
  ] as const)('that we have too become ours: %s', async (shape, rows, params) => {
    const things = await thingsIn({ shapes: shapeAt(1, [5, 5, 2, 1], geometry(rows)) });
    expect(pick(things, 'v1')).toMatchObject({ shape, params });
  });

  test('of another form are drawn as they are, with their holes open', async () => {
    const ring = (from: number, to: number): RowOf[] => [
      ['RelMoveTo', { X: from, Y: from }],
      ['RelLineTo', { X: to, Y: from }],
      ['RelLineTo', { X: to, Y: to }],
      ['RelLineTo', { X: from, Y: to }],
      ['RelLineTo', { X: from, Y: from }],
    ];
    const things = await thingsIn({
      shapes: shapeAt(1, [5, 5, 1, 1], geometry([...ring(0, 1), ...ring(0.25, 0.75)])),
    });
    const { shape } = pick(things, 'v1');
    expect(shape).toStartWith('stencil(');
    const [part] = formOf(shape).on?.(100, 100, {}) ?? [];
    expect(part?.as).toBe('paper');
    const points = flattened(part?.path ?? []);
    const turn = (ringPoints: typeof points): number =>
      ringPoints.reduce((sum, a, i) => {
        const b = ringPoints[(i + 1) % ringPoints.length] ?? a;
        return sum + a.x * b.y - b.x * a.y;
      }, 0);
    expect(Math.sign(turn(points.slice(0, 5)))).toBe(-Math.sign(turn(points.slice(5))));
  });

  const pathOf = async (rows: readonly RowOf[]): Promise<{ x: number; y: number }[]> => {
    const inside = geometry(rows, cell('NoFill', 1));
    const { shape } = pick(await thingsIn({ shapes: shapeAt(1, [5, 5, 1, 1], inside) }), 'v1');
    const [part] = formOf(shape).on?.(100, 100, {}) ?? [];
    return flattened(part?.path ?? []);
  };
  test('are bent as the file says, in each of its ways', async () => {
    const start: RowOf = ['MoveTo', { X: 0, Y: 0 }];
    const [arc, elliptic, spline, poly] = await Promise.all([
      pathOf([start, ['ArcTo', { X: 1, Y: 0, A: 0.5 }]]),
      pathOf([start, ['EllipticalArcTo', { X: 1, Y: 0, A: 0.5, B: 1, C: 0, D: 0.5 }]]),
      pathOf([
        start,
        [
          'NURBSTo',
          { X: 1, Y: 0, A: 0, B: 1, C: 0, D: 1, E: 'NURBS(1, 3, 0, 0, 0,1,0,1, 1,1,0,1)' },
        ],
      ]),
      pathOf([start, ['PolylineTo', { X: 1, Y: 0, A: 'POLYLINE(0, 1, 0.5,1)' }]]),
    ]);
    const ys = (points: typeof arc): number[] => points.map(({ y }) => y);
    // Bent to the right of its way, which is down
    expect(Math.max(...ys(arc))).toBeCloseTo(150, 0);
    expect(Math.min(...ys(elliptic))).toBeCloseTo(0, 0);
    // The highest place of this curve is at three quarters of its handles
    expect(Math.min(...ys(spline))).toBeCloseTo(25, 0);
    expect(poly).toEqual([
      { x: 0, y: 100 },
      { x: 50, y: 0 },
      { x: 100, y: 100 },
    ]);
  });

  test('have what they do not say from their master, and that from its styles', async () => {
    const document = `<StyleSheets><StyleSheet ID='0'>${cell('LineWeight', 0.05)}${cell('FillForegnd', '#112233')}</StyleSheet>
      <StyleSheet ID='1' LineStyle='0' FillStyle='0' TextStyle='0'>${cell('LineColor', 2)}</StyleSheet></StyleSheets>`;
    const master = shapeAt(
      7,
      [0, 0, 2, 1],
      `${BOX}${text('Usual')}`,
      `LineStyle='1' FillStyle='0'`,
    );
    const [copy, other] = [
      `<Shape ID='1' Master='4'>${cellsOf({ PinX: 5, PinY: 5 })}</Shape>`,
      `<Shape ID='2' Master='4'>${cellsOf({ PinX: 5, PinY: 2, FillForegnd: 3 })}${text('Own')}</Shape>`,
    ];
    const things = await thingsIn({ document, masters: { 4: master }, shapes: `${copy}${other}` });
    expect(pick(things, 'v1')).toMatchObject({
      box: { width: 200, height: 100 },
      look: { fill: '#112233', stroke: '#ff0000', strokeWidth: 5 },
      text: [{ text: 'Usual' }],
    });
    expect(pick(things, 'v2')).toMatchObject({
      look: { fill: '#00ff00' },
      text: [{ text: 'Own' }],
    });
  });

  test('say in pieces what has several looks, and beside them what stands beside them', async () => {
    const letters = `<Section N='Character'><Row IX='0'>${cellsOf({ Size: 0.1, Color: 0, Font: 'Arial' })}</Row>
      <Row IX='1'>${cellsOf({ Style: 1, Color: 2, Size: 0.1 })}</Row></Section>
      <Section N='Paragraph'><Row IX='0'>${cell('HorzAlign', 0)}</Row></Section>`;
    const below = cellsOf({
      TxtPinX: 1,
      TxtPinY: -0.25,
      TxtWidth: 4,
      TxtHeight: 0.5,
      VerticalAlign: 0,
    });
    const words = `<Text><cp IX='0'/>Plain <cp IX='1'/>bold<fld IX='0'>7</fld>\n</Text>`;
    const things = await thingsIn({
      shapes: shapeAt(1, [5, 5, 2, 1], `${below}${letters}${BOX}${words}`),
    });
    expect(pick(things, 'v1')).toMatchObject({
      text: [
        { text: 'Plain ' },
        { text: 'bold', bold: true, color: '#ff0000' },
        { text: '7', bold: true, color: '#ff0000' },
      ],
      textLook: {
        family: 'Arial',
        size: 10,
        align: 'left',
        valign: 'top',
        inset: { left: -100, right: -100, top: 100, bottom: -50 },
      },
    });
  });

  test('carry their data, their link and their note along', async () => {
    const more = `${cell('Comment', 'Ask Mika')}<Section N='Property'>
      <Row N='Cost'>${cellsOf({ Label: 'Cost per year', Value: 120 })}</Row>
      <Row N='Hidden'>${cellsOf({ Value: 1, Invisible: 1 })}</Row><Row N='Empty'>${cell('Value', '')}</Row></Section>
      <Section N='Hyperlink'><Row N='Row_1'>${cell('SubAddress', 'Second')}</Row></Section>`;
    const things = await thingsIn({
      shapes: shapeAt(1, [5, 5, 2, 1], `${more}${BOX}`),
      more: [[`Name='Second'`, '']],
    });
    expect(pick(things, 'v1')).toMatchObject({
      tooltip: 'Ask Mika',
      data: [{ name: 'Cost_per_year', value: '120' }],
      link: 'data:page/id,page-1',
    });
  });

  test('on a hidden layer are hidden, and on a locked one locked', async () => {
    const sheet = `<Section N='Layer'><Row IX='0'>${cellsOf({ Name: 'A', Visible: 0 })}</Row>
      <Row IX='1'>${cellsOf({ Name: 'B', Visible: 1, Lock: 1 })}</Row></Section>`;
    const on = (id: number, member: string): string =>
      shapeAt(id, [5, 5, 2, 1], `${cell('LayerMember', member)}${BOX}`);
    const things = await thingsIn({ sheet, shapes: `${on(1, '0')}${on(2, '0;1')}` });
    expect(pick(things, 'v1')).toMatchObject({ hidden: true, locked: false });
    expect(pick(things, 'v2')).toMatchObject({ hidden: false, locked: true });
  });
});
