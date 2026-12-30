/** The line around a shape and its corners, where they are not the usual ones. */
import { describe, expect, test } from 'bun:test';

import { NO_THING } from '../src/brands';
import { drawSvg } from '../src/draw/svg';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, newPage, type Diagram, type Shape } from '../src/model';
import type { Paint } from '../src/paint';
import { radiiOf, radiusRule, withRadii, withRadius } from '../src/shapes/corners';
import { CORNER_RADII, CORNER_SMOOTH } from '../src/shapes/form';
import { thingId } from './ids';

const holding = (change: Partial<Shape>): Diagram => {
  const page = newPage('One');
  const box = { x: 0, y: 0, width: 200, height: 100 };
  const made = newShape('rectangle', thingId(page.things[0]?.id ?? ''), box);
  const shape = {
    ...made,
    id: thingId('a'),
    ...change,
    look: { ...made.look, ...change.look },
  };
  return { ...newDiagram(), pages: [{ ...page, things: [...page.things, shape] }] };
};
const LOOK = newShape('rectangle', NO_THING, { x: 0, y: 0, width: 1, height: 1 }).look;
const shapeIn = ({ pages: [page] }: Diagram): Shape => {
  const found = page?.things.find((thing) => thing.kind === 'shape');
  if (found === undefined) throw new Error('no shape');
  return found;
};

describe('the line', () => {
  test('lies on one side of the edge: twice as wide, and half of it cut off', () => {
    const within = drawSvg(
      holding({ look: { ...LOOK, strokeWidth: 3, border: { place: 'inside' } } }),
    );
    expect(within).toContain('stroke-width="6"');
    expect(within).not.toContain('clip-rule');
    const outside = drawSvg(
      holding({ look: { ...LOOK, strokeWidth: 30, border: { place: 'outside' } } }),
    );
    expect(outside).toContain('clip-rule="evenodd"');
    // The picture has room for it
    const [, width = 0] = /viewBox="\S+ \S+ (?<width>\S+)/u.exec(outside) ?? [];
    expect(Number(width)).toBeGreaterThanOrEqual(260);
  });
  test('has a width for each side of a rectangle', () => {
    const sides = { top: 0, right: 0, bottom: 4, left: 0 };
    const svg = drawSvg(holding({ look: { ...LOOK, border: { place: 'inside', sides } } }));
    expect(svg).toContain('fill-rule="evenodd"');
    // Nothing but that side, without a second edge on the others
    expect(svg).toContain('d="M200 96L200 100');
    const dashed = drawSvg(holding({ look: { ...LOOK, dash: [3, 3], border: { sides } } }));
    expect(dashed.match(/stroke-dasharray/gu)).toHaveLength(1);
  });
  test('has other ends and corners', () => {
    const svg = drawSvg(
      holding({ look: { ...LOOK, dash: [1, 4], border: { cap: 'round', join: 'miter' } } }),
    );
    expect(svg).toContain('stroke-linecap="round"');
    expect(svg).toContain('stroke-linejoin="miter"');
  });
});

describe('paints over the line', () => {
  const paints: Paint[] = [
    {
      as: 'linear',
      stops: [
        { at: 0, color: '#ff0000' },
        { at: 1, color: '#0000ff' },
      ],
    },
  ];
  const look = { ...LOOK, strokeWidth: 10, border: { paints, tip: 40, join: 'miter' as const } };
  test('are cut to the form of the line, over its color', () => {
    const svg = drawSvg(holding({ look }));
    expect(svg).toContain('linearGradient');
    expect(svg).toContain('translate(-5 -5)');
    expect(svg).toContain('stroke-width="10"');
    const inside = drawSvg(holding({ look: { ...look, border: { paints, place: 'inside' } } }));
    expect(inside).toContain('translate(0 0)');
    expect(drawSvg(holding({ look: { ...look, strokeWidth: 0 } }))).not.toContain('linearGradient');
  });
  test('both kinds of files keep them, and the sharpest corner', async () => {
    await Promise.all(
      (['json', 'drawio'] as const).map(async (format) => {
        const read = await readDiagram(writeDiagram(holding({ look }), format));
        expect(shapeIn(read).look.border).toEqual(look.border);
      }),
    );
  });
});

describe('corners', () => {
  const rounded = shapeIn(holding({ look: { ...LOOK, rounded: true } }));
  const page = { ...newPage('One'), things: [rounded] };
  const own = withRadii(page, ['a'], [30, 0, 10, 0]).things[0] as Shape;
  test('have a radius each, seen from the other side when the shape is flipped', () => {
    expect(radiiOf(own)).toEqual([30, 0, 10, 0]);
    expect(radiiOf({ ...own, flipX: true })).toEqual([0, 30, 0, 10]);
    expect(radiusRule(own)).toBe('30px 0 10px 0');
  });
  test('go back to one for all', () => {
    const { things } = withRadius({ ...page, things: [own] }, ['a'], 8);
    expect(radiiOf(things[0] as Shape)).toEqual([8, 8, 8, 8]);
  });
  test('may take more than half of a side where the next one takes less', () => {
    const [wide] = withRadii(page, ['a'], [90, 0, 0, 0]).things;
    expect(drawSvg({ ...newDiagram(), pages: [{ ...page, things: [wide as Shape] }] })).toContain(
      'M0 90',
    );
  });
});

test('both kinds of files keep them, and say nothing of the usual ones', async () => {
  const border = {
    place: 'outside',
    cap: 'square',
    join: 'bevel',
    sides: { top: 1, right: 0, bottom: 2.5, left: 0 },
  } as const;
  const params = { [CORNER_RADII[1]]: 12, [CORNER_SMOOTH]: 0.6 };
  const formats = ['json', 'drawio'] as const;
  const read = await Promise.all(
    formats.map((format) =>
      readDiagram(writeDiagram(holding({ params, look: { ...LOOK, border } }), format)),
    ),
  );
  read.map(shapeIn).forEach((shape) => {
    expect(shape.look.border).toEqual(border);
    expect(shape.params).toMatchObject(params);
  });
  formats.forEach((format) => {
    expect(writeDiagram(holding({}), format)).not.toMatch(/meguri(?:Line|Radius|Corner)|border/u);
  });
});
