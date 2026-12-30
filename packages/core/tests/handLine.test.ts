/** Lines as from a hand. */
import { describe, expect, test } from 'bun:test';

import { borderReach, BRUSHES, soundBorder, type Border } from '../src/border';
import { NO_THING, sure, ThingId } from '../src/brands';
import { boxAround, type Box, type Point } from '../src/canvas/geometry';
import { handLine } from '../src/draw/handLine';
import { drawSvg } from '../src/draw/svg';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Look } from '../src/look';
import { newDiagram, newPage, type Diagram } from '../src/model';
import { closed, ellipse, flattened, open, pathText, type Path } from '../src/shapes/path';

const LOOK = newShape('rectangle', NO_THING, { x: 0, y: 0, width: 1, height: 1 }).look;
const look = (border: Border, more: Partial<Look> = {}): Look => ({
  ...LOOK,
  strokeWidth: 10,
  border,
  ...more,
});
const LINE = open([0, 0], [200, 0]);
const boxOf = (path: Path): Box =>
  boxAround(flattened(path)) ?? { x: 0, y: 0, width: 0, height: 0 };
/** How high the form is near a place along the line. */
const highAt = (path: Path, x: number): number => {
  const near = flattened(path).filter((point: Point) => Math.abs(point.x - x) < 4);
  return Math.max(...near.map(({ y }) => y)) - Math.min(...near.map(({ y }) => y));
};
const forms = (path: Path): number => path.filter(({ by }) => by === 'jump').length;

describe('a width for each place', () => {
  const both = handLine(
    LINE,
    look({
      widths: [
        [0, 0],
        [0.5, 1],
        [1, 0],
      ],
    }),
  );
  test('goes from one to the next', () => {
    expect(highAt(both, 100)).toBeCloseTo(10, 0);
    expect(highAt(both, 3)).toBeLessThan(2);
    expect(Math.round(highAt(both, 48))).toBe(5);
  });
  test('stays the same before the first and after the last', () => {
    const path = handLine(
      LINE,
      look({
        widths: [
          [0.4, 0.5],
          [0.6, 2],
        ],
      }),
    );
    expect(highAt(path, 10)).toBeCloseTo(5, 1);
    expect(highAt(path, 190)).toBeCloseTo(20, 1);
  });
  test('leaves a ring closed, where it ends as wide as it begins', () => {
    const ring = ellipse(0, 0, 100, 100);
    expect(
      forms(
        handLine(
          ring,
          look({
            widths: [
              [0, 0.5],
              [0.5, 1],
              [1, 0.5],
            ],
          }),
        ),
      ),
    ).toBe(2);
    expect(
      forms(
        handLine(
          ring,
          look({
            widths: [
              [0, 0],
              [1, 1],
            ],
          }),
        ),
      ),
    ).toBe(1);
  });
});

test('a wavering line stays near its way, and meets itself again', () => {
  const square = closed([0, 0], [100, 0], [100, 100], [0, 100]);
  const path = handLine(square, look({ waver: { far: 5, often: 20 } }, { strokeWidth: 2 }));
  const { x, y, width, height } = boxOf(path);
  expect(Math.min(x, y)).toBeGreaterThanOrEqual(-8);
  expect(Math.max(width, height)).toBeLessThanOrEqual(116);
  expect(forms(path)).toBe(2);
  expect(pathText(path)).not.toBe(
    pathText(handLine(square, look({ widths: [[0, 0.99]] }, { strokeWidth: 2 }))),
  );
});
test('dashes are parts of it', () => {
  const dashed = look({ waver: { far: 1, often: 20 } }, { dash: [30, 20], dashStays: true });
  expect(forms(handLine(LINE, dashed))).toBe(4);
});

describe.each([...BRUSHES])('with %s', (brush) => {
  test('it is the same each time, and stays where there is room for it', () => {
    const one = handLine(LINE, look({ brush }));
    expect(pathText(one)).toBe(pathText(handLine(LINE, look({ brush }))));
    expect(one.length).toBeGreaterThan(10);
    expect(pathText(one)).not.toMatch(/NaN|Infinity/u);
    const more = 5 + borderReach({ border: { brush }, stroke: '#000000', strokeWidth: 10 });
    const { y, height } = boxOf(one);
    expect(-y).toBeLessThanOrEqual(more + 0.5);
    expect(y + height).toBeLessThanOrEqual(more + 0.5);
  });
  test('it has an end also for a very long and wide line', () => {
    const long = handLine(open([0, 0], [100_000, 0]), look({ brush }, { strokeWidth: 200 }));
    expect(long.length).toBeLessThan(60_000);
    expect(handLine(open([5, 5], [5, 5]), look({ brush }))).toEqual([]);
  });
});

test('what comes from outside is kept within limits', () => {
  expect(
    soundBorder({
      widths: [
        [0, 1],
        [1, 1],
      ],
      waver: { far: 0, often: 9 },
    }),
  ).toBeUndefined();
  expect(
    soundBorder({
      widths: [
        [2, 9],
        [-1, -1],
      ],
      waver: { far: 1e9, often: 0 },
    }),
  ).toEqual({
    widths: [
      [0, 0],
      [1, 2],
    ],
    waver: { far: 100, often: 2 },
  });
});

const holding = (border: Border): Diagram => {
  const page = newPage('One');
  const parent = page.things[0]?.id ?? NO_THING;
  const made = newShape('ellipse', parent, { x: 0, y: 0, width: 200, height: 100 });
  const shape = { ...made, id: sure(ThingId, 'a'), look: look(border) };
  return { ...newDiagram(), pages: [{ ...page, things: [...page.things, shape] }] };
};
const FULL: Border = {
  widths: [
    [0, 0.25],
    [0.5, 1.5],
    [1, 0],
  ],
  brush: 'dry',
  waver: { far: 2.5, often: 30 },
};
test.each(['drawio', 'json'] as const)('a .%s file keeps it', async (kind) => {
  const read = await readDiagram(writeDiagram(holding(FULL), kind));
  const shape = read.pages[0]?.things.find((thing) => thing.kind === 'shape');
  expect(shape?.look.border).toEqual(FULL);
});
test('the picture has it as a form with the color of the line, also on one side of the edge', () => {
  const svg = drawSvg(holding({ brush: 'ink' }));
  expect(svg).toMatch(/<path d="M[^"]+" fill="#000000"/u);
  expect(svg).not.toContain('stroke-width="10"');
  expect(drawSvg(holding({ brush: 'ink', place: 'inside' }))).toContain('clip-path');
});
