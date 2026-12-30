/** Forms put together, cut out of each other, and left where they overlap. */
import { describe, expect, test } from 'bun:test';

import type { Point } from '../src/canvas/geometry';
import { guessed } from '../src/draw/text';
import { combineCommands } from '../src/editor/combining';
import { createEditor } from '../src/editor/editor';
import { readDrawio } from '../src/file/read';
import { combined, piecesIn } from '../src/shapes/combine';
import { isInside, outlineOf } from '../src/shapes/inside';
import { boundsOfWay, type Combine, COMBINES, pathOfWay, type Way } from '../src/shapes/knots';
import { CLOSE, closed, curve, ellipse, jump, type Path } from '../src/shapes/path';
import { thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

const box = (x: number, y: number, width: number, height: number): Path =>
  closed([x, y], [x + width, y], [x + width, y + height], [x, y + height]);
const inside = (path: Path): ((point: Point) => boolean) => {
  const outline = outlineOf(piecesIn(path));
  return (point) => isInside(outline, point);
};
const RULES: Readonly<Record<Combine, (all: readonly boolean[]) => boolean>> = {
  unite: (all) => all.some(Boolean),
  subtract: ([first = false, ...others]) => first && !others.some(Boolean),
  intersect: (all) => all.every(Boolean),
  exclude: (all) => all.filter(Boolean).length % 2 === 1,
};
/** The places of a grid where the result is not what the rule says, away from every edge. */
function wrongPlaces(paths: readonly Path[], how: Combine, way: Way | undefined): Point[] {
  const made = inside(way === undefined ? [] : pathOfWay(way));
  const forms = paths.map(inside);
  const wrong: Point[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
  for (let x = -20.37; x < 220; x += 7.13)
    // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
    for (let y = -20.71; y < 220; y += 7.39) {
      const says = (dx: number, dy: number): boolean =>
        RULES[how](forms.map((form) => form({ x: x + dx, y: y + dy })));
      const expected = says(0, 0);
      const isClear = [
        [0.4, 0],
        [-0.4, 0],
        [0, 0.4],
        [0, -0.4],
      ].every(([dx = 0, dy = 0]) => says(dx, dy) === expected);
      if (isClear && made({ x, y }) !== expected) wrong.push({ x, y });
    }
  return wrong;
}
const ringsIn = (way: Way | undefined): number =>
  way === undefined ? 0 : 1 + (way.starts?.length ?? 0);

describe('two forms', () => {
  test('two boxes side by side are one box with four corners', () => {
    const way = combined([box(0, 0, 50, 40), box(50, 0, 50, 40)], 'unite');
    expect(way?.knots).toHaveLength(4);
    expect(way && boundsOfWay(way)).toEqual({ x: 0, y: 0, width: 100, height: 40 });
  });
  test('a smaller one in the middle makes a hole, and one at the edge a bay', () => {
    const hole = combined([box(0, 0, 100, 100), ellipse(25, 25, 50, 50)], 'subtract');
    expect(ringsIn(hole)).toBe(2);
    expect(hole).toMatchObject({ starts: [4], closed: true });
    expect(hole?.knots).toHaveLength(8);
    const bay = combined([box(0, 0, 100, 100), box(80, 20, 40, 40)], 'subtract');
    expect(ringsIn(bay)).toBe(1);
    expect(bay?.knots).toHaveLength(8);
  });
  test('the same form twice stays, and nothing is left of it without itself', () => {
    const round = ellipse(10, 10, 90, 60);
    (['unite', 'intersect'] as const).forEach((how) => {
      expect(combined([round, round], how)?.knots).toHaveLength(4);
    });
    (['subtract', 'exclude'] as const).forEach((how) => {
      expect(combined([round, round], how)).toBeUndefined();
    });
    expect(combined([box(0, 0, 10, 10), box(50, 0, 10, 10)], 'intersect')).toBeUndefined();
  });
  test('what lies apart is one form of two parts', () => {
    const way = combined([box(0, 0, 10, 10), box(50, 0, 20, 10)], 'unite');
    expect(ringsIn(way)).toBe(2);
  });
  test('a curve that crosses itself, and one that comes back to its beginning', () => {
    const loop: Path = [jump(100, 180), curve(-60, 0, 260, 0, 100, 180), CLOSE];
    const eight: Path = [jump(20, 20), curve(200, 200, 0, 200, 180, 20), CLOSE];
    COMBINES.forEach((how) => {
      [loop, eight].forEach((form) => {
        const paths = [form, box(60, 60, 100, 60)];
        expect(wrongPlaces(paths, how, combined(paths, how))).toEqual([]);
      });
    });
  });
});

test('lines of the other shapes go to the one that is left', async () => {
  const line = (id: string, from: string, to: string): string =>
    `<mxCell id="${id}" value="" style="html=1;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
  const place = (x: number): string => `x="${String(x)}" y="0" width="100" height="80"`;
  const editor = createEditor(
    await readDrawio(
      fileOf(
        cells(
          [
            vertex('back', '', 'html=1;rotation=30;', place(0)),
            vertex('front', '', 'ellipse;html=1;', place(60)),
            vertex('far', '', 'html=1;', place(400)),
            line('out', 'front', 'far'),
            line('in', 'back', 'front'),
          ].join(''),
        ),
      ),
    ),
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = combineCommands(editor);
  editor.select(thingIds('back', 'front', 'out'));
  expect(commands.canCombine()).toBe(false);
  editor.select(thingIds('front', 'back'));
  expect(commands.combine('unite')).toBe(true);
  const things = editor.page().things.filter(({ kind }) => kind !== 'layer');
  expect(things.map(({ id }) => id).toSorted()).toEqual(thingIds('back', 'far', 'out'));
  expect(things.find(({ id }) => id === 'out')).toMatchObject({
    from: { thing: 'back' },
    to: { thing: 'far' },
  });
  expect(editor.selection()).toEqual(thingIds('back'));
  // It stays turned, and reaches from the turned box to the right end of the ellipse
  const { width = 0, x = 0 } = editor.bounds(thingIds('back')) ?? {};
  expect(things.find(({ id }) => id === 'back')).toMatchObject({ rotation: 30 });
  expect(x + width).toBeGreaterThan(159.9);
});
