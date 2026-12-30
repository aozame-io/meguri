/** Pictures as paints over the fill of a shape: how they are drawn, and how files keep them. */
import { expect, test } from 'bun:test';

import type { Mark } from '../src/canvas/marks';
import { paintMarks } from '../src/draw/paintMarks';
import { drawSvg } from '../src/draw/svg';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, newPage, type Diagram } from '../src/model';
import { soundPaints, type Paint } from '../src/paint';
import { writeThing } from '../src/painter/flat';
import type { Stamped } from '../src/painter/stamped';
import { shapeBy } from '../src/shapes/larger';
import { thingId } from './ids';

const IMAGE = 'data:image/png;base64,iVBORw0K+/8=';
const STOP = { at: 0, color: '#123456' } as const;
const PICTURE: Paint = { as: 'picture', stops: [STOP], image: IMAGE, wide: 40, high: 20 };
const TILE: Paint = { ...PICTURE, fit: 'tile' };
const page = newPage('One');
const shape = (paints: readonly Paint[]) => {
  const made = newShape('rectangle', thingId(page.things[0]?.id ?? ''), {
    x: 0,
    y: 0,
    width: 100,
    height: 50,
  });
  return { ...made, id: thingId('a'), look: { ...made.look, paints } };
};
const holding = (...paints: Paint[]): Diagram => ({
  ...newDiagram(),
  pages: [{ ...page, things: [...page.things, shape(paints)] }],
});
const SIZE = { width: 100, height: 50 };
const D = 'M0 0H100V50H0Z';
const flatten = (of: Mark | string): Mark[] =>
  typeof of === 'string' ? [] : [of, ...of.children.flatMap(flatten)];
const inside = (paint: Paint, name: string, size = SIZE): Mark[] =>
  paintMarks([paint], size, D)
    .flatMap(flatten)
    .filter(({ tag }) => tag === name);

test.each([
  [undefined, 'xMidYMid slice'],
  ['whole', 'xMidYMid meet'],
  ['stretch', 'none'],
] as const)('one that lies as %s is as large as the shape', (fit, preserveAspectRatio) => {
  expect(inside({ ...PICTURE, fit }, 'image').map(({ attrs }) => attrs)).toEqual([
    { x: 0, y: 0, width: 100, height: 50, href: IMAGE, preserveAspectRatio },
  ]);
});
test('turned to its side, it covers the shape still', () => {
  const [image] = inside({ ...PICTURE, angle: 90 }, 'image');
  expect(image?.attrs).toMatchObject({ x: 25, y: -25, width: 50, height: 100 });
});
test('side by side, there are as many as the shape has room for, and the picture is there once', () => {
  expect(inside(TILE, 'image')).toHaveLength(1);
  expect(inside(TILE, 'use').map(({ attrs }) => attrs['transform'])).toEqual(
    [0, 20, 40].flatMap((y) => [0, 40, 80].map((x) => `translate(${String(x)} ${String(y)})`)),
  );
  expect(inside({ ...TILE, scale: 2.5 }, 'use')).toHaveLength(1);
});
test('very small ones become larger, so that there are not too many', () => {
  const count = inside({ ...TILE, scale: 0.01 }, 'use', { width: 4000, height: 3000 }).length;
  expect(count).toBeGreaterThan(500);
  expect(count).toBeLessThan(1200);
});
test('without a picture there is nothing to see', () => {
  expect(inside({ as: 'picture', stops: [STOP] }, 'image')).toEqual([]);
});

test('the graphics card gets one mark for all that lie side by side', () => {
  const [of] = paintMarks([TILE], SIZE, D);
  const stamped = new Set<Mark>();
  const stamps: Stamped[] = [];
  const to = { numbers: [], texts: [] };
  writeThing(to, 1, of ?? { tag: 'g', attrs: {}, children: [] }, {
    isDark: false,
    stamp: (mark, one) => {
      stamped.add(mark);
      return stamps.push(one);
    },
  });
  expect(stamps).toHaveLength(9);
  expect(stamped.size).toBe(1);
  expect(stamps[0]).toMatchObject({ kind: 'image', box: [0, 0, 40, 20] });
});

test('both kinds of files keep them, and our own has the picture once', async () => {
  const paints = [TILE, { ...PICTURE, fit: 'whole', angle: 90, scale: 0.5 }] as const;
  const [json, drawio] = [
    writeDiagram(holding(...paints), 'json'),
    writeDiagram(holding(...paints), 'drawio'),
  ];
  expect(json.split(IMAGE)).toHaveLength(2);
  await Promise.all(
    [json, drawio].map(async (text) => {
      const { pages } = await readDiagram(text);
      const found = pages[0]?.things.find((thing) => thing.kind === 'shape');
      expect(found?.look.paints).toEqual(paints);
    }),
  );
});
test('one from elsewhere is not taken from a file', async () => {
  const there = holding({ ...PICTURE, image: 'https://example.com/a.png' });
  const { pages } = await readDiagram(writeDiagram(there, 'drawio'));
  const found = pages[0]?.things.find((thing) => thing.kind === 'shape');
  expect(found?.look.paints?.[0]).toMatchObject({ as: 'picture' });
  expect(found?.look.paints?.[0]).not.toHaveProperty('image');
  await expect(readDiagram(writeDiagram(there, 'json'))).rejects.toThrow();
  expect(drawSvg({ ...there, pages })).not.toContain('example.com');
});

test('made larger with its shape, each of them grows, and one that fills it stays as it is', () => {
  expect(shapeBy(shape([TILE]), 2).look.paints?.[0]?.scale).toBe(2);
  expect(shapeBy(shape([PICTURE]), 2).look.paints?.[0]).toEqual(PICTURE);
});
test('a scale is kept within what can be drawn', () => {
  expect(soundPaints([{ ...TILE, scale: 0 }])?.[0]?.scale).toBe(0.01);
  expect(soundPaints([{ ...TILE, scale: 1 }])?.[0]).not.toHaveProperty('scale');
});
