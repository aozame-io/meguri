/** Paints over the fill of a shape: how they are drawn, and what files and CSS say of them. */
import { describe, expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { sceneOf } from '../src/draw/scene';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { cssOfShape } from '../src/editor/css';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { swapped, turnedOff } from '../src/layered';
import { newDiagram, newPage, type Diagram, type Look } from '../src/model';
import { canPaint, MOST_PAINTS, soundPaints, type Paint } from '../src/paint';
import { NO_STYLES } from '../src/style';
import { thingId } from './ids';

const RED = { at: 0, color: '#ff0000' } as const;
const BLUE = { at: 1, color: '#0000ff', opacity: 0.5 } as const;

/** A drawing with one shape of 200 to 100. */
function holding(look: Partial<Look>, form = 'rectangle'): Diagram {
  const page = newPage('One');
  const box = { x: 0, y: 0, width: 200, height: 100 };
  const made = newShape(form, thingId(page.things[0]?.id ?? ''), box);
  const shape = { ...made, id: thingId('a'), look: { ...made.look, ...look } };
  return { ...newDiagram(), pages: [{ ...page, things: [...page.things, shape] }] };
}
const drawn = (...paints: Paint[]): string => drawSvg(holding({ paints }));

describe('drawing', () => {
  test('a gradient has its colors in order, and goes from corner to corner', () => {
    const svg = drawn({ as: 'linear', angle: 90, stops: [BLUE, RED] });
    expect(svg.indexOf('stop offset="0"')).toBeLessThan(svg.indexOf('stop offset="1"'));
    expect(svg).toContain('rotate(-90 100 50)');
    // As long as the shape is wide, in a box that is turned
    expect(svg).toContain('v200h');
  });
  test('all lie within the form, and the edge over them', () => {
    const svg = drawn({ as: 'checks', stops: [RED] }, { as: 'conic', stops: [RED, BLUE] });
    expect(svg.match(/clip-path="/gu)).toHaveLength(2);
    expect(svg.lastIndexOf('stroke="#')).toBeGreaterThan(svg.lastIndexOf('clip-path="'));
  });
  test('a pattern with a tiny gap has no more signs than can be drawn', () => {
    const svg = drawn({ as: 'dots', gap: 1, size: 1, stops: [RED] });
    expect(svg.match(/a[\d.]+ [\d.]+ 0 1 0/gu)?.length).toBeLessThan(10_000);
  });
  test('a table and a line have none', () => {
    const { pages } = holding({}, 'table');
    const shape = pages[0]?.things.find((thing) => thing.kind === 'shape');
    expect(shape && canPaint(shape)).toBe(false);
  });
});

test('only what can be drawn is kept', () => {
  expect(soundPaints([{ as: 'color', stops: [] }])).toBeUndefined();
  expect(
    soundPaints(Array.from({ length: 20 }, () => ({ as: 'color', stops: [RED] }))),
  ).toHaveLength(MOST_PAINTS);
  expect(
    soundPaints([{ as: 'linear', angle: -90, gap: 0, stops: [{ ...RED, at: 3, opacity: 1 }] }]),
  ).toEqual([{ as: 'linear', angle: 270, gap: 1, stops: [{ at: 1, color: '#ff0000' }] }]);
});

test('both kinds of files keep them, and say nothing where there are none', async () => {
  const paints: Paint[] = [
    {
      as: 'linear',
      angle: 45,
      opacity: 0.8,
      stops: [RED, { at: 0.25, color: sure(Color, 'rgb(1 2 3)') }, BLUE],
    },
    { as: 'dots', off: true, gap: 9, size: 2.5, opacity: 0.5, stops: [RED] },
  ];
  const formats = ['json', 'drawio'] as const;
  const read = await Promise.all(
    formats.map((format) => readDiagram(writeDiagram(holding({ paints }), format))),
  );
  read.forEach(({ pages: [page] }) => {
    const shape = page?.things.find((thing) => thing.kind === 'shape');
    expect(shape?.look.paints).toEqual(paints);
  });
  formats.forEach((format) => {
    expect(writeDiagram(holding({}), format)).not.toMatch(/paints/iu);
  });
});

test('the CSS has the last paint first, and the fill at the end', () => {
  const [page] = holding({
    fill: '#ffffff',
    paints: [
      { as: 'linear', angle: 45, stops: [RED, BLUE] },
      { as: 'lines', gap: 8, size: 2, stops: [RED] },
    ],
  }).pages;
  const scene = page && sceneOf(page, { measure: guessed, live: false });
  const placed = scene?.placed.get(thingId('a'));
  if (scene === undefined || placed === undefined) throw new Error('not drawn');
  expect(cssOfShape(placed, { family: scene.family, styles: NO_STYLES })).toContain(
    'background: repeating-linear-gradient(180deg, #ff0000 0 2px, transparent 0 8px), linear-gradient(45deg, #ff0000 0%, color-mix(in srgb, #0000ff 50%, transparent) 100%), #ffffff;',
  );
});

test('one that is hidden stays where it is, and is not drawn', () => {
  const lower: Paint = { as: 'color', stops: [{ at: 0, color: '#123456' }] };
  const paints: Paint[] = [lower, { as: 'color', off: true, stops: [{ at: 0, color: '#654321' }] }];
  expect(soundPaints(paints)).toEqual(paints);
  expect(drawn(...paints)).toContain('#123456');
  expect(drawn(...paints)).not.toContain('#654321');
  const [first, second] = paints.map(turnedOff);
  expect(soundPaints([first, second].filter((one) => one !== undefined))).toEqual([
    { as: 'color', off: true, stops: [{ at: 0, color: '#123456' }] },
    { as: 'color', stops: [{ at: 0, color: '#654321' }] },
  ]);
  // With none that is shown, it is as if there were none
  expect(drawn({ ...lower, off: true })).toBe(drawSvg(holding({})));
});

test('one goes over the next, and the ends stay', () => {
  expect(swapped(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  expect(swapped(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
  expect(swapped(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
  expect(swapped(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
});
