/** Forms that a file brings along. */
import { expect, test } from 'bun:test';
import { deflateRawSync } from 'node:zlib';

import { drawSvg } from '../src/draw/svg';
import { inflate, stored } from '../src/file/inflate';
import { readDiagram, writeDiagram } from '../src/file/open';
import { el } from '../src/file/xml';
import { formOf, isBare } from '../src/shapes/forms';
import { flattened, pathText } from '../src/shapes/path';
import { stencilOf } from '../src/shapes/stencil';
import { cells, vertex } from './samples';

/** As diagrams.net keeps a shape that somebody made there. */
const packed = (xml: string): string =>
  `stencil(${deflateRawSync(encodeURIComponent(xml)).toString('base64')})`;
const HOUSE = packed(`<shape w="100" h="100" aspect="variable" strokewidth="inherit">
  <background><path><move x="0" y="40"/><line x="50" y="0"/><line x="100" y="40"/>
    <line x="100" y="100"/><line x="0" y="100"/><close/></path></background>
  <foreground><fillstroke/><fillcolor color="#885500"/><rect x="40" y="60" w="20" h="40"/><fillstroke/>
    <strokewidth width="4"/><path><move x="0" y="0"/><arc rx="10" ry="10" x-axis-rotation="0" large-arc-flag="0" sweep-flag="1" x="20" y="0"/></path><stroke/>
  </foreground></shape>`);

const drawingWith = (shape: string): string =>
  cells(vertex('s', 'Home', `shape=${shape};fillColor=#ffeecc;`, 'width="200" height="100"'));

test('a shape that somebody made is drawn in the size of its box', async () => {
  const diagram = await readDiagram(drawingWith(HOUSE));
  const svg = drawSvg(diagram, { page: 0 });
  expect(svg).toContain('d="M0 40L100 0L200 40L200 100L0 100Z" fill="#ffeecc"');
  expect(svg).toContain('d="M80 60L120 60L120 100L80 100Z" fill="#885500"');
  expect(isBare(HOUSE)).toBe(true);
  // The pen of a form grows with it, as far as its narrower side does
  expect(formOf(HOUSE).on?.(200, 100, {}).at(-1)?.pen).toEqual({ exact: 4 });
});

test('lines end at its edge, not at its box', () => {
  const edge = formOf(HOUSE).edge?.(100, 100, {}) ?? [];
  expect(flattened(edge)).toContainEqual({ x: 50, y: 0 });
});

test('an arc goes to its end on the side it says', () => {
  const last = formOf(HOUSE).on?.(100, 100, {}).at(-1);
  const points = flattened(last?.path ?? []);
  expect(points.at(-1)?.x).toBeCloseTo(20);
  expect(Math.min(...points.map(({ y }) => y))).toBeCloseTo(-10, 1);
});

test.each(['drawio', 'json'] as const)(
  'it is the same after it was saved as %s',
  async (format) => {
    const diagram = await readDiagram(drawingWith(HOUSE));
    const again = await readDiagram(writeDiagram(diagram, format));
    expect(drawSvg(again, { page: 0 })).toBe(drawSvg(diagram, { page: 0 }));
  },
);

test.each(['stencil(x)', 'stencil(AAAA)', 'stencil()', packed('<shape')])(
  'one that is damaged is drawn as a rectangle, and is kept: %s',
  async (broken) => {
    const diagram = await readDiagram(drawingWith(broken));
    expect(drawSvg(diagram, { page: 0 })).toContain('d="M0 0L200 0L200 100L0 100Z"');
    expect(writeDiagram(diagram)).toContain(broken);
  },
);

test('a form of ours is written so that it is read back', () => {
  const shape = el('shape', { w: '10', h: '10' }, [
    el('foreground', {}, [el('ellipse', { x: '0', y: '0', w: '10', h: '10' }), el('stroke', {})]),
  ]);
  const [ring] = formOf(stencilOf(shape)).on?.(10, 10, {}) ?? [];
  expect(ring?.as).toBe('ink');
  expect(pathText(ring?.path ?? [])).toStartWith('M5 0C');
});

test('what is packed in any way is unpacked, and nothing that is too long', () => {
  const texts = [
    '',
    'a',
    '<shape>'.repeat(9000),
    Array.from({ length: 9000 }, (_, i) => (i * 7919) % 10_007).join(''),
  ];
  texts.forEach((text) => {
    const bytes = new TextEncoder().encode(text);
    [0, 1, 9].forEach((level) => {
      [0, 4].forEach((strategy) => {
        expect(inflate(deflateRawSync(bytes, { level, strategy }), 1e6)).toEqual(bytes);
      });
    });
    expect(inflate(stored(bytes), 1e6)).toEqual(bytes);
  });
  expect(() => inflate(deflateRawSync(new Uint8Array(5000)), 1000)).toThrow(RangeError);
  expect(() => inflate(Uint8Array.of(7), 1000)).toThrow(RangeError);
});
