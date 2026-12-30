/** The ways of lines with slants, the room at their ends, and what they are made of. */
import { describe, expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { patched, withLine } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { bendsOf } from '../src/lines/bends';
import { ARROW_KEYS, arrowOf, keyOfArrow } from '../src/looks';
import { NO_ARROW, type Diagram, type Line, type Page } from '../src/model';
import { thingId } from './ids';
import { cells, fileOf, vertex } from './samples';

const size = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="100" height="40"`;
/** A line of this style from a shape at the corner to one further down and to the right. */
const read = (style: string, to = size(300, 200), at = ''): Promise<Diagram> =>
  readDrawio(
    fileOf(
      cells(
        `${
          vertex('a', '', at, size(0, 0)) + vertex('b', '', at, to)
        }<mxCell id="l" style="${style}" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>`,
      ),
    ),
  );
const pageOf = ({ pages }: Diagram): Page => {
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
const lineOf = (diagram: Diagram): Line => {
  const line = pageOf(diagram).things.find(({ id }) => id === 'l');
  if (line?.kind !== 'line') throw new Error('no line');
  return line;
};
const wayOf = (diagram: Diagram): [number, number][] =>
  (
    sceneOf(pageOf(diagram), { measure: guessed, live: false }).lines.get(thingId('l'))?.points ??
    []
  ).map(({ x, y }) => [Math.round(x), Math.round(y)]);

describe('ways', () => {
  test('between tables it goes out to the sides first', async () => {
    const style = 'edgeStyle=entityRelationEdgeStyle;';
    expect(wayOf(await read(style))).toEqual([
      [100, 20],
      [130, 20],
      [270, 220],
      [300, 220],
    ]);
    // One above the other: both on the same side
    expect(wayOf(await read(style, size(0, 200)))).toEqual([
      [100, 20],
      [130, 20],
      [130, 220],
      [100, 220],
    ]);
    expect(wayOf(await read(`${style}exitX=0;exitY=0.5;`))[1]).toEqual([-30, 20]);
  });
  test('isometric lines have the two slopes, one after the other', async () => {
    const slopes = async (elbow: string): Promise<number[]> => {
      const way = wayOf(await read(`edgeStyle=isometricEdgeStyle;elbow=${elbow};`, size(300, 0)));
      return way.slice(1).map(([x, y], i) => {
        const [fromX, fromY] = way[i] ?? [0, 0];
        return Math.round((Math.atan2(y - fromY, x - fromX) * 180) / Math.PI);
      });
    };
    expect(await slopes('horizontal')).toEqual([30, -30]);
    expect(await slopes('vertical')).toEqual([-30, 30]);
  });
  test('taken by hand, one with slants goes through the point', async () => {
    const diagram = await read('edgeStyle=entityRelationEdgeStyle;');
    const line = lineOf(diagram);
    expect(bendsOf(line, [])).toEqual([]);
    const page = withLine(pageOf(diagram), ['l'], { via: [{ x: 200, y: 20 }] });
    expect(wayOf({ ...diagram, pages: [page] })).toContainEqual([200, 20]);
  });
  test('a line meets the edges squarely where the shapes lie across from each other', async () => {
    const style = 'orthogonal=1;edgeStyle=none;';
    expect(wayOf(await read(style, size(60, 200)))).toEqual([
      [80, 40],
      [80, 200],
    ]);
    // There is no such place
    expect(wayOf(await read(style)).at(0)).not.toEqual(wayOf(await read(style)).at(-1));
  });
});

/** Shapes all around the first one: beside it, above, below, askew, and over it. */
const PLACES = [-300, -90, 0, 60, 300].flatMap((x) =>
  [-200, -30, 0, 30, 200].map((y) => [x, y] as const),
);
describe.each([
  'edgeStyle=entityRelationEdgeStyle;',
  'edgeStyle=isometricEdgeStyle;elbow=horizontal;',
  'edgeStyle=isometricEdgeStyle;elbow=vertical;',
  'orthogonal=1;',
  'edgeStyle=orthogonalEdgeStyle;sourcePerimeterSpacing=15;targetPerimeterSpacing=15;',
])('%s wherever the shapes lie', (style) => {
  test.each(PLACES)('%d, %d', async (x, y) => {
    const diagram = await read(style, size(x, y));
    const way = wayOf(diagram);
    expect(way.length).toBeGreaterThanOrEqual(2);
    expect(way.flat().every(Number.isFinite)).toBe(true);
    // Both ends near their shapes, wherever these are
    const [first, last] = [way.at(0) ?? [], way.at(-1) ?? []];
    const isNear = (
      [atX = Number.NaN, atY = Number.NaN]: number[],
      left: number,
      top: number,
    ): boolean => atX >= left - 16 && atX <= left + 116 && atY >= top - 16 && atY <= top + 56;
    expect(isNear(first, 0, 0)).toBe(true);
    expect(isNear(last, x, y)).toBe(true);
    const svg = drawSvg(diagram);
    expect(svg).not.toContain('NaN');
  });
});

test('room at the ends, that of the line and that of the shapes', async () => {
  const style = 'sourcePerimeterSpacing=10;targetPerimeterSpacing=5;';
  const to = size(300, 0);
  expect(wayOf(await read(style, to))).toEqual([
    [110, 20],
    [295, 20],
  ]);
  expect(wayOf(await read(style, to, 'perimeterSpacing=20;'))).toEqual([
    [130, 20],
    [275, 20],
  ]);
  // However much is asked for, some of the line is left
  const [from, end] = wayOf(
    await read('sourcePerimeterSpacing=900;targetPerimeterSpacing=900;', to),
  );
  expect(from?.[0]).toBeLessThan(end?.[0] ?? 0);
});

test.each([
  'edgeStyle=entityRelationEdgeStyle;',
  'edgeStyle=isometricEdgeStyle;elbow=vertical;',
  'orthogonal=1;sourcePerimeterSpacing=3;',
  'shape=pipe;width=8;fillColor=#dae8fc;',
  'shape=wire;fillColor=#ffcc00;',
  'shape=filledEdge;fillColor=#97d077;',
])('%s is the same after both forms of files', async (style) => {
  const before = await read(style);
  const own = await readDiagram(writeDiagram({ ...before, format: 'json' }));
  const again = await readDrawio(writeDrawio(own));
  [own, again].forEach((diagram) => {
    expect({ ...lineOf(diagram), kept: undefined }).toEqual({ ...lineOf(before), kept: undefined });
  });
  // Without what was kept of the cell, all is written anew
  const page = patched(pageOf(own), ['l'], (thing) => ({ ...thing, kept: undefined }));
  const anew = await readDrawio(writeDrawio({ ...own, pages: [page] }));
  expect(wayOf(anew)).toEqual(wayOf(before));
  expect(lineOf(anew).body).toEqual(lineOf(before).body);
});

test('pipes, wires and lines with a color inside are drawn with that color', async () => {
  const drawn = async (style: string): Promise<string> => drawSvg(await read(style));
  expect(await drawn('shape=pipe;fillColor=#123456;')).toContain('fill="#123456"');
  expect(await drawn('shape=wire;fillColor=#123456;')).toContain('stroke="#123456"');
  expect(await drawn('shape=filledEdge;fillColor=#123456;strokeWidth=6;')).toContain(
    'stroke="#123456" stroke-width="4"',
  );
});

test('each sign that is offered keeps its name', () => {
  ARROW_KEYS.filter((key) => key !== 'none').forEach((key) => {
    expect(keyOfArrow(arrowOf(key, NO_ARROW))).toBe(key);
  });
});
